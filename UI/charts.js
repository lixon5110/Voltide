'use strict';
const series = {
  level:[1,'%'], voltage:[7,'V'], load:[8,'W'], watts:[3,'W'], input:[9,'W'], temp:[2,'°C'],health:[5,'%'],cycles:[6,'']
};
const chartName = key => t('chart.'+key);
let plotted=[];
function chart(large=false) {
  const key=large?metric:'level', [field,unit]=series[key];
  const end=state.now, span=range*3600000, start=end-span;
  const rows=[],breaks=new Set();
  let gap=false;
  for(const row of state.history){
    if(row[0]<start||row[0]>end)continue;
    if(!Number.isFinite(row[field])){gap=true;continue;}
    if(gap)breaks.add(row[0]);
    rows.push(row);
    gap=false;
  }
  const last=rows[rows.length-1], b=state.b;
  const live=key==='level'?b.percent:key==='temp'?b.temperature:b[key];
  if (rows.length>=2 && state.prefs.record && b.ready && live!=null && last[0]<end) {
    if(gap)breaks.add(end);
    rows.push([end,b.percent,b.temperature,b.watts,+b.plugged,b.health,b.cycles,b.voltage,b.load,b.input,b.inputVoltage,b.current]);
  }
  const head = large?select('metric',key,Object.keys(series).map(v=>[v,chartName(v)]),t('metric')):
    `<h2>${icon('chart-spline')}${t('levelTrend')}</h2>`;
  let out = `<div class="chart card ${large?'large':''}"><div class="caption">${head}
    ${seg('range',range,[[6,t('range6h')],[24,t('range24h')],[168,t('range7d')]],t('period'))}</div>`;
  if(rows.length<2 || rows.at(-1)[0]-rows[0][0]<60000) {
    plotted=[];
    const recording=state.prefs.record && b.ready && live!=null;
    const note=!state.prefs.record?t('historyOff'):
      !b.ready?batteryNotice():live==null?t('readingAbsent'):
      last?t('firstSample'):t('waitingSample');
    const detail=recording?t('sampleNote'):null;
    return out+`<div class="emptyPlot"><div class="firstReading">
      <div class="tint">${icon(recording?'chart-spline':'activity',20)}</div><div><strong>${note}</strong>
        ${detail?`<span>${detail}</span>`:''}</div></div>
      ${recording&&last?`<div class="firstPoint" aria-label="${chartName(key)} ${last[field]}${unit}"><b></b>${last[field]}${unit}<time>${clock(last[0])}</time></div>`:''}
      </div></div>`;
  }
  const values=rows.map(row=>row[field]);
  const lo=key==='level'?0:['health','cycles'].includes(key)?Math.max(0,Math.min(...values)-2):key==='voltage'?Math.floor(4*(Math.min(...values)-.02))/4:key==='temp'?Math.floor((Math.min(...values)-2)/5)*5:Math.min(0,Math.floor(Math.min(...values)/10)*10);
  const hi=key==='level'?100:key==='health'?Math.min(100,Math.max(...values)+2):key==='cycles'?Math.max(...values)+2:key==='voltage'?Math.ceil(4*(Math.max(...values)+.02))/4:key==='temp'?Math.ceil((Math.max(...values)+2)/5)*5:Math.max(10,Math.ceil(Math.max(...values)/10)*10);
  const px=v=>Math.max(0,Math.min(1000,(v-start)*1000/span));
  const py=v=>100-100*(v-lo)/(hi-lo);
  const d = n=>Number(n.toFixed(2));
  plotted=rows.map(row=>({time:row[0],x:d(px(row[0])),y:d(py(row[field])),value:(key==='voltage'?row[field].toFixed(3):row[field])+unit,plug:row[4]}));
  let parts=[[]];
  for (const a of plotted) {
    const prev=parts.at(-1).at(-1);
    if (prev && (breaks.has(a.time)||a.time-prev.time>12*60000)) parts.push([]);
    const group=parts.at(-1);
    // Preserve local extrema while keeping long, flat stretches inexpensive.
    if(group.length>=2 && group.at(-2).y===a.y && group.at(-1).y===a.y) group.pop();
    group.push(a);
  }
  let paths='';
  for (const part of parts) {
    const first=part[0], last=part.at(-1);
    if (part.length===1) {
      paths+=`<path d="M${first.x} ${first.y}h0.5" class="curve"/>`;
      continue;
    }
    let curve=`M${first.x} ${first.y}`;
    for(let i=1;i<part.length;i++) {
      const a=part[i-1], b=part[i], mid=d((a.x+b.x)/2);
      curve+=` C${mid} ${a.y} ${mid} ${b.y} ${b.x} ${b.y}`;
    }
    paths+=`<path d="${curve}V100H${first.x}Z" fill="url(#area)"/><path d="${curve}" class="curve"/>`;
  }
  const steps=large&&key!=='voltage'?[0,.25,.5,.75,1]:[0,.5,1];
  const ticks=['health','cycles'].includes(key)?
    [...new Set(steps.map(q=>Math.round((hi-lo)*q)/(hi-lo)))]:steps;
  const grid=ticks.map(q=>`<div class="gridline" style="top:${100*q}%"><span>${d(hi-(hi-lo)*q)}${unit}</span></div>`).join('');
  const divisions=range===168?7:6;
  const labels = Array.from({length:divisions+1},(_,i)=>{
    const at=start+span*i/divisions;
    return `<span style="left:${i*100/divisions}%">${i===divisions?t('now'):range===168?shortDate(at):clock(at)}</span>`;
  }).join('');
  const lastPt=plotted.at(-1);
  const text=chartName(key)+'  '+t('minimum')+Math.min(...values)+unit+'  '+t('maximum')+Math.max(...values)+unit;
  return out+`<div class="plot ${key}" data-field="${key}" data-hours="${range}" tabindex="0" aria-label="${text}" role="img">${grid}
    <svg class="graph" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".16"/><stop offset="1" stop-color="currentColor" stop-opacity=".015"/></linearGradient></defs>
      ${paths}
    </svg><div class="endpoint" style="left:${lastPt.x/10}%;top:${lastPt.y}%"></div>
    <div class="axis">${labels}</div><div class="cross" hidden><b></b><div></div></div>
  </div></div>`;
}
let cursor = 0;
function currentInspection() {
  const plot=$('.plot'), cross=plot?.querySelector('.cross:not([hidden])');
  if(cross && plot.dataset.field===metric && Number(plot.dataset.hours)===range)return plotted[cursor]?.time;
}
function restoreInspection(stamp) {
  if(stamp==null||!plotted.length)return;
  const plot=$('.plot');
  if(!plot||stamp<plotted[0].time||stamp>plotted.at(-1).time)return;
  const index=plotted.findIndex(p=>p.time>=stamp);
  if(index>=0)inspectPlot(plot,index);
}
function inspectPlot(plot,index) {
  cursor=Math.max(0,Math.min(plotted.length-1,index));
  const point=plotted[cursor], cross=plot.querySelector('.cross');
  if(!point||!cross) return;
  cross.hidden=false;
  cross.style.left=point.x/10+'%';
  cross.querySelector('b').style.top=point.y+'%';
  const box=cross.querySelector('div');
  box.classList.toggle('before',point.x>680);
  box.innerHTML=`<strong>${point.value}</strong> · ${range===168?shortDate(point.time)+' ':''}${clock(point.time)}<br>${point.plug?t('acConnected'):t('onBattery')}`;
}
document.addEventListener('pointermove',e=>{
  const plot=e.target.closest('.plot');
  if(!plot||!plotted.length) return;
  const rect=plot.getBoundingClientRect(), x=1000*(e.clientX-rect.left)/rect.width;
  let lo=0,hi=plotted.length-1;
  while(lo<hi){const i=(lo+hi)>>1;if(plotted[i].x<x)lo=i+1;else hi=i;}
  if(lo && Math.abs(plotted[lo-1].x-x)<Math.abs(plotted[lo].x-x)) lo--;
  inspectPlot(plot,lo);
});
document.addEventListener('pointerout',e=>{
  const plot=e.target.closest('.plot');
  if(plot&&!plot.contains(e.relatedTarget)) plot.querySelector('.cross').hidden=true;
});
document.addEventListener('keydown',e=>{
  if (!e.target.matches('.plot')) return;
  if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
    e.preventDefault();
    inspectPlot(e.target,e.key==='Home'?0:e.key==='End'?plotted.length-1:cursor+(e.key==='ArrowRight'?1:-1));
  }
});
document.addEventListener('focusin',e=>{if(e.target.matches('.plot')) inspectPlot(e.target,plotted.length-1);});
document.addEventListener('focusout',e=>{if(e.target.matches('.plot')) e.target.querySelector('.cross').hidden=true;});
