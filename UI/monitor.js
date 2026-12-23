'use strict';
// Live and dashboard graphs share the time scale, cursor and units. Only
// visible graphs are updated. Navigation never starts a second sampling loop.
let liveMetric='watts', liveMinutes=5;
const liveKeys=['watts','voltage','current','load','input','inputVoltage','temperature'];
const viewUnits={voltage:'V',inputVoltage:'V',watts:'W',load:'W',input:'W',current:'A',temperature:'°C',level:'%',health:'%',cycles:''};
const viewTitles={voltage:'batteryVoltage',inputVoltage:'adapterVoltage',watts:'batteryPower',load:'systemLoad',
  input:'inputPower',current:'batteryCurrent',temperature:'temperature',level:'currentLevel',health:'maxCapacity',cycles:'cycles'};
const traces=new WeakMap();
const offstage=new WeakSet();
const observed=new Set();
const graphVisibility=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!observed.has(target))continue;
    if(isIntersecting){
      if(offstage.delete(target))updateTrace(target,graphData(target.dataset.key,+target.dataset.period));
    }else offstage.add(target);
  }
},{rootMargin:'32px 0px'});
function releasePlots(){
  for(const canvas of observed)if(!canvas.isConnected){
    graphVisibility.unobserve(canvas);observed.delete(canvas);
  }
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const canMove=()=>!reduced.matches && state?.prefs.motion!==false && !document.hidden && !document.documentElement.classList.contains('paused');
// CSS motion preferences don't stop Web Animations that are already
// running. Discard those effects promptly when the window or app hides.
const moving=new Set();
function glide(element,keyframes,options) {
  if(!element||!canMove())return;
  const effect=element.animate(keyframes,options);
  moving.add(effect);
  effect.onfinish=effect.oncancel=()=>moving.delete(effect);
  return effect;
}
function endMotion(){
  for(const effect of moving)effect.cancel();
  moving.clear();
  finishFlow();
}
reduced.addEventListener('change',()=>{if(reduced.matches)endMotion();});
const minuteChoices=()=>[1,5,30].map(n=>[n,t('periodM',n)]);
const traceEnd=()=>state.recent?.at(-1)?.[0]??state.now;
function traceText(key,n,estimate=false){
  if(n==null||!Number.isFinite(n))return dash;
  const places=['level','health','cycles'].includes(key)?0:key==='temperature'?1:2;
  const signed=['watts','current'].includes(key);
  const abs=Math.abs(n).toFixed(places);
  const sign=Number(abs)===0?'':n<0?'−':signed?'+':'';
  return (estimate?'≈':'')+sign+abs+(viewUnits[key]==='%'?'%':viewUnits[key]?' '+viewUnits[key]:'');
}
function currentText(key) {
  const b=state.b;
  const value=key==='current'&&b.current!=null?b.current/1000:b[key];
  return traceText(key,value,key==='load'&&b.estimatedLoad);
}
function elapsed(ms){
  if(!ms)return dash;
  const s=Math.round(ms/1000);
  return [s>=60?t('periodM',Math.floor(s/60)):'',s%60||s<60?t('secondsCount',s%60):''].filter(Boolean).join(locale==='ja'?'':' ');
}
function graphData(key,period) {
  return period?VTSeries.windowed(state.history,key,state.now,period*3600000,true)
    :VTSeries.windowed(state.recent||[],key,traceEnd(),liveMinutes*60000);
}
function graphBounds(data) {
  const {key,min,max}=data;
  if(key==='level')return [0,100];
  if(key==='health')return [Math.max(0,Math.min(min-3,94)),Math.min(100,max+3)];
  if(key==='cycles')return [Math.max(0,min-1),max+1];
  const floor=(key==='voltage'||key==='inputVoltage') ? .08:key==='temperature'?1:key==='current'? .2:2;
  const pad=Math.max((max-min)*.16,floor*.5);
  const step=10**Math.floor(Math.log10(Math.max(max-min,floor)))/2;
  const lo=Math.floor((min-pad)/step)*step,hi=Math.ceil((max+pad)/step)*step;
  return [lo,hi];
}
function traceFrame(key,period=0,large=false) {
  const label=t(viewTitles[key]);
  return `<div class="traceCanvas trace-${key} ${large?'detailed':''}" data-key="${key}" data-period="${period}"
    role="${large?'img':'button'}" tabindex="0" aria-label="${label}" aria-description="${t(large?'inspectChart':'chartHint')}">
    <div class="traceWindow">
    <div class="traceGrid" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="traceStage" aria-hidden="true">
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
        <defs><linearGradient id="wash-${key}" x2="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/></linearGradient></defs>
        <path class="areaTrace" fill="url(#wash-${key})"/><path class="lineTrace" fill="none"/>
      </svg><b class="guideLine" hidden></b><i class="liveDot" hidden></i>
    </div>
    <div class="scrubber" hidden><i></i><span><b></b><time></time></span></div>
    </div>
    <div class="traceTicks" aria-hidden="true"></div><div class="traceTimes" aria-hidden="true"></div>
    <span class="traceWait" hidden></span>
  </div>`;
}
const fixed2=v=>+(v.toFixed(2));
function updateTrace(canvas,data,sliding=false) {
  const {points,key,from,end}=data,large=canvas.classList.contains('detailed');
  const prior=traces.get(canvas), plot=canvas.querySelector('.traceStage');
  const select=s=>canvas.querySelector(s);
  const first=points[0],last=points.at(-1);
  const [low,high]=graphBounds(data);
  const x=p=>fixed2((p.time-from)*1000/(end-from));
  const y=v=>fixed2(90-80*(v-low)/(high-low));
  let line='',area='',base='',segment=0;
  for(const p of VTSeries.decimate(data,large?384:148)) {
    const px=x(p),py=y(p.v);
    if(!p.join){
      if(line)area+=line+base;
      segment=px;line=`M${px} ${py}l.01 0`;
    }else line+=`L${px} ${py}`;
    base=`V100H${segment}Z`;
  }
  area+=line+base;
  // Reuse the complete line without closing the fill to the baseline.
  const stroke=area.replace(/V100H[0-9.]+Z/g,'');
  const old=select('.lineTrace').getAttribute('d');
  if(old!==stroke){
    select('.areaTrace').setAttribute('d',area);
    select('.lineTrace').setAttribute('d',stroke);
  }
  const has=points.length>1;
  const wait=select('.traceWait');
  wait.hidden=has;
  if(!has) {
    const slow=+canvas.dataset.period>0;
    const field=key==='level'?'percent':key;
    const missing=!state.b.present?batteryNotice():slow&&!state.prefs.record?t('historyOff'):
      state.b[field]==null?t('noData'):null;
    const title=missing||(slow&&first?t('sampleAt',clock(first.time)):first?t('nextSample'):t('collecting'));
    const detail=missing?'':slow?t('fiveMinuteInterval'):t('sampleInterval',state.prefs.meterInterval);
    const body=`<b>${html(title)}</b>`+(detail?`<small>${html(detail)}</small>`:'');
    if(wait.dataset.text!==title+detail){
      wait.dataset.text=title+detail;wait.innerHTML=body;
    }
  }
  const marker=select('.guideLine');
  const guide=key==='level'?state.c?.limit:key==='watts'||large?data.average:null;
  marker.hidden=guide==null||!has||guide<low||guide>high;
  if(!marker.hidden)marker.style.top=y(guide)+'%';
  const dot=select('.liveDot');
  dot.hidden=!has;
  if(has){dot.style.left=x(last)/10+'%';dot.style.top=y(last.v)+'%';}
  const desc=[t(viewTitles[key]),last?traceText(key,last.v,last.estimate):t('noData')];
  if(!has)desc.push(wait.textContent);
  if(has)desc.push(t('trough')+' '+traceText(key,data.min),t('peak')+' '+traceText(key,data.max));
  canvas.setAttribute('aria-label',desc.join(' · '));
  const ticks=select('.traceTicks');
  ticks.hidden=!has;select('.traceTimes').hidden=!has;
  const scale=low+' '+high+' '+key;
  if(ticks.dataset.scale!==scale){
    ticks.dataset.scale=scale;
    const digits=key==='level'||key==='health'||key==='cycles'?0:high-low<.2?3:high-low<3?2:1;
    ticks.innerHTML=[.1,.5,.9].map(q=>`<span style="top:${100*q}%">${+((high-(q-.1)*(high-low)/.8).toFixed(digits))}${viewUnits[key]}</span>`).join('');
  }
  const times=select('.traceTimes'), period=+canvas.dataset.period;
  const clockText=time=>period>24?shortDate(time):period||liveMinutes===30?clock(time):clock(time)+':'+pad(new Date(time).getSeconds());
  const labels=(large?[0,.25,.5,.75,1]:[0,.5,1]).map(q=>q===1?t('now'):clockText(from+q*(end-from)));
  if(times.dataset.labels!==labels.join(',')){
    times.dataset.labels=labels.join(',');
    times.innerHTML=labels.map(str=>`<span>${str}</span>`).join('');
  }
  const info={data,x,y,low,high,clockText,slide:prior?.slide,hover:prior?.hover,stamp:prior?.stamp};
  traces.set(canvas,info);
  if(info.hover!=null||info.stamp!=null) {
    if(has)scrubTrace(canvas,info.stamp??from+info.hover*(end-from));
    else select('.scrubber').hidden=true;
  }
  // Start at the old horizontal origin. The browser composites a single
  // transform instead of rebuilding hundreds of path points on every frame.
  if(sliding && prior && has && old!==stroke && canMove() && !info.stamp && info.hover==null) {
    const delta=100*(end-prior.data.end)/(end-from);
    if(delta>0&&delta<10&&prior.data.points.length>1){
      const oldSpan=prior.high-prior.low;
      const ratio=(high-low)/oldSpan;
      // Map the new scale back to the old one before easing into place.
      // Bound sudden range changes so a spike doesn't stretch the entire chart.
      const rescale=ratio>=.55&&ratio<=1.85;
      const offset=rescale?90*(1-ratio)+80*(prior.low-low)/oldSpan:0;
      info.slide?.cancel();
      info.slide=glide(plot,[{transform:`translate3d(${delta}%,${offset}%,0) scaleY(${rescale?ratio:1})`},{transform:'translate3d(0,0,0) scaleY(1)'}],
        {duration:Math.min(440,(end-prior.data.end)*.48),easing:'cubic-bezier(.19,.85,.28,1)'});
    }
  }
}
function scrubTrace(canvas,time) {
  const info=traces.get(canvas);
  if(!info?.data.points.length||info.data.points.length<2)return;
  const {data,x,y}=info;
  const index=VTSeries.nearest(data.points,time),point=data.points[index];
  const cross=canvas.querySelector('.scrubber'),px=x(point)/10;
  cross.hidden=false;
  cross.style.left=px+'%';
  cross.querySelector('i').style.top=y(point.v)+'%';
  cross.classList.toggle('toLeft',px>51);
  const label=traceText(data.key,point.v,point.estimate);
  cross.querySelector('b').textContent=label;
  const stamp=(+canvas.dataset.period>24?shortDate(point.time)+' ':'')+clock(point.time)+
    (+canvas.dataset.period?'':':'+pad(new Date(point.time).getSeconds()));
  cross.querySelector('time').textContent=stamp;
  canvas.setAttribute('aria-label',t(viewTitles[data.key])+' '+label+' '+stamp);
  info.index=index;
}
function linkTrace(canvas){
  const k=canvas.dataset.key;
  if(+canvas.dataset.period){
    metric=['cycles','health'].includes(k)?k:k==='temperature'?'temp':k;
    range=+canvas.dataset.period;go('health');
  }else if(view!=='power'){liveMetric=k;go('power');}
}
document.addEventListener('pointermove',e=>{
  const canvas=e.target.closest('.traceCanvas'),info=traces.get(canvas);
  if(!info)return;
  if(info.hover==null&&info.slide?.playState==='running')info.slide.finish();
  // Use the same inset extent as the SVG and its cursor. In the outer
  // gutters a pointer still selects the first or last sample.
  const box=canvas.querySelector('.traceWindow').getBoundingClientRect();
  info.hover=Math.max(0,Math.min(1,(e.clientX-box.x)/box.width));
  info.stamp=null;
  scrubTrace(canvas,info.data.from+info.hover*(info.data.end-info.data.from));
});
function hideCursor(e) {
  const canvas=e.target.closest('.traceCanvas'),info=traces.get(canvas);
  if(!info||canvas.contains(e.relatedTarget))return;
  info.hover=info.stamp=null;
  canvas.querySelector('.scrubber').hidden=true;
}
document.addEventListener('pointerout',hideCursor);
document.addEventListener('focusout',hideCursor);
document.addEventListener('click',e=>{
  const canvas=e.target.closest('.traceCanvas');
  if(canvas)linkTrace(canvas);
});
document.addEventListener('focusin',e=>{
  const info=traces.get(e.target);
  if(!info?.data.points.length||info.data.points.length<2||info.hover!=null)return;
  info.stamp=info.data.points.at(-1).time;
  scrubTrace(e.target,info.stamp);
});
document.addEventListener('keydown',e=>{
  const info=traces.get(e.target);
  if(!info)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();linkTrace(e.target);return;}
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||!info.data.points.length)return;
  e.preventDefault();
  const last=info.data.points.length-1;
  const n=e.key==='Home'?0:e.key==='End'?last:Math.min(last,Math.max(0,(info.index??last)+(e.key==='ArrowRight'?1:-1)));
  info.hover=null;info.stamp=info.data.points[n].time;
  scrubTrace(e.target,info.stamp);
});
function powerMonitor(){
  const options=liveKeys.map(k=>[k,t('chart.'+k)]);
  return `<section class="pulseView">
    <div class="traceControls">${seg('liveMetric',liveMetric,options,t('metric'))}${select('minutes',liveMinutes,minuteChoices(),t('period'))}</div>
    <div class="nowReading">
      <div><span>${t(viewTitles[liveMetric])}</span><strong data-result="current"></strong></div>
      <div><span>${t('avg')}</span><strong data-result="average"></strong></div>
      <div><span>${t('trough')}</span><strong data-result="min"></strong></div>
      <div><span>${t('peak')}</span><strong data-result="max"></strong></div>
    </div>
    ${traceFrame(liveMetric,0,true)}
    <div class="chartFooter"><span>${t('sampleInterval',state.prefs.meterInterval)}</span>
      <span>${t('signHint')}</span></div>
    <div class="energySummary">
      <div><span>${t('incoming')}</span><strong data-result="incoming"></strong></div>
      <div><span>${t('outgoing')}</span><strong data-result="outgoing"></strong></div>
      <div><span>${t('covered')}</span><strong data-result="covered"></strong></div>
      ${button('exportTrace',t('rangeCSV'),'download','outline',liveMinutes,!state.recent?.length)}
    </div>
    <p class="note">${t('statHint')}</p>
  </section>`;
}
function updatePlots(sliding=false) {
  if(panel||!['overview','power','shortcuts'].includes(view))return;
  for(const canvas of root.querySelectorAll('.traceCanvas')){
    const period=Number(canvas.dataset.period);
    if(sliding&&(period||offstage.has(canvas)))continue;
    if(!observed.has(canvas)) {
      observed.add(canvas);graphVisibility.observe(canvas);
    }
    const data=graphData(canvas.dataset.key,period);
    updateTrace(canvas,data,sliding);
    if(view==='power') {
      const energy=liveMetric==='watts'?data:graphData('watts',0);
      const display=(key,s)=>{const output=root.querySelector('[data-result="'+key+'"]');if(output&&output.textContent!==s)output.textContent=s;};
      display('current',currentText(liveMetric));
      for(const k of ['average','min','max'])display(k,traceText(liveMetric,data[k],data.estimated));
      display('covered',elapsed(energy.duration));
      for(const k of ['incoming','outgoing'])display(k,energy[k]==null?dash:'≈'+energy[k].toFixed(3)+' Wh');
      $('[data-act=exportTrace]').disabled=!state.recent?.length;
    }
  }
}
function syncTrace(rows){
  if(!state||!Array.isArray(rows))return;
  state.recent=rows;updatePlots();
}
