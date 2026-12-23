'use strict';
// A single path from source to computer, or two ribbons when the battery
// is charging or supplementing a power adapter. The wider path carries
// more power. Leave enough room to read the smaller value at any ratio.
const signedAmps = a => a==null ? '— A' : (a>0?'+':a<0?'−':'')+(Math.abs(a)/1000).toFixed(2)+' A';
const unitV = v => (v==null?'—':v.toFixed(2))+' V';
const unitW = (w,estimate=false) => (w==null?'—':(estimate?'≈':'')+Math.abs(w).toFixed(2))+' W';
function channelType(b) {
  if (!b.present) return 'empty';
  if (!b.plugged) return 'battery';
  if (b.watts < -0.05 && b.input>0) return 'merge';
  if (b.watts < -0.05 && !b.charging) return 'battery';
  if (b.watts > 0.05 || (b.watts==null && b.charging)) return 'split';
  return 'adapter';
}
function flowIcon(kind,x,y,size=21) {
  const glyph={
    cable:'<path d="M7 2a1.35 1.35 0 1 1 2.7 0v5h4.6V2A1.35 1.35 0 1 1 17 2v5h1.2c.6 0 1 .45 1 1v2.2c0 3.2-2.15 5.85-5.34 6.55V22c0 .65-.4 1-1 1h-1.72c-.6 0-1-.35-1-1v-5.25a6.77 6.77 0 0 1-5.34-6.55V8c0-.55.4-1 1-1H7Z" fill="currentColor"/>',
    cell:'<rect x="1.4" y="7" width="19.4" height="10" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.45"/><rect x="3.25" y="8.85" width="15.7" height="6.3" rx="1.25" fill="currentColor"/><path d="M22 10q3 2 0 4Z" fill="currentColor"/>',
    mac:'<path d="M4 17V6.6C4 5.5 4.5 5 5.6 5H18.4Q20 5 20 6.6V17Z" fill="currentColor" opacity=".24"/><path d="M3.8 17V6.7Q3.8 5 5.5 5h13q1.7 0 1.7 1.7V17" fill="none" stroke="currentColor" stroke-width="1.45"/><rect x=".5" y="16.6" width="23" height="2.1" rx="1" fill="currentColor"/>'
  };
  return `<g transform="translate(${x-size/2} ${y-size/2}) scale(${size/24})" class="glyph ${kind}">${glyph[kind]}</g>`;
}
function diagram(b,mini,dashboard=false) {
  const mode=channelType(b), split=mode==='split', merge=mode==='merge', two=split||merge;
  const w=dashboard?272:mini?370:634, rail=dashboard?51:mini?50:98, gap=dashboard?4:mini?5:7, left=rail+gap, right=w-left;
  const h=dashboard?(two?118:75):mini?(two?150:75):(two?162:118);
  const def=t('system'), bat=t('battery'), ac=t('adapter');
  const srcName={mac:'Mac',cell:bat,cable:ac};
  const cellW=unitW(b.watts), loadW=unitW(b.load,b.estimatedLoad);
  const label=`${bat} ${unitV(b.voltage)}  ${signedAmps(b.current)}  ${b.watts>0?t('chargeDirection'):b.watts<0?t('dischargeDirection'):''} ${cellW}  ${def} ${loadW}  ${ac} ${unitV(b.inputVoltage)}  ${unitW(b.input)}`;
  if (mode==='empty') return `<div class="flowNoData">${icon('battery',26)}${batteryNotice()}</div>`;
  const number=v=>Math.round(v*10)/10;
  const text=(x,y,value,cls)=>`<text x="${x}" y="${number(y)}" class="${cls}" text-anchor="middle" dominant-baseline="central">${value}</text>`;
  function endpoint(side,top,bottom,kind,sub,extra='') {
    const x=side==='left'?0:w-rail, mid=x+rail/2, height=bottom-top, y=(top+bottom)/2;
    const r=Math.min(height/2,dashboard?18:mini?19:20), r1=side==='left'?r:5, r2=side==='left'?5:r;
    const shape=`M${x+r1} ${top} H${x+rail-r2}q${r2} 0 ${r2} ${r2} V${bottom-r2}q0 ${r2} ${-r2} ${r2} H${x+r1}q${-r1} 0 ${-r1} ${-r1}V${top+r1}q0 ${-r1} ${r1} ${-r1}Z`;
    const foot=height >= (dashboard?40:mini?48:55) ? sub : '';
    const large=!mini && height>=85;
    const title=large?srcName[kind]:'';
    const dy=foot?(large?15:8):title?9:0;
    return `<g class="terminal ${kind} ${extra}"><path d="${shape}" class="socket" fill="url(#socket)"/>${flowIcon(kind,mid,y-dy,mini?(kind==='cable'?16:20):(large?26:20))}
      ${title?text(mid,y+(foot?5:12),title,'sourceTitle'):''}${foot?text(mid,y+(large?22:9),foot,foot.length>=8?'terminalValue long':'terminalValue'):''}</g>`;
  }
  function ribbon(a,b,c,d,kind,value,sub='') {
    const r=5, A=left,B=right,L=number(A+(B-A)*.37),R=w-L;
    const y=(a+b+c+d)/4, enough=(b-a+d-c)/2>=49, second=enough&&sub;
    const path=`M${A} ${a+r} Q${A} ${a} ${A+r} ${a} C${L} ${a} ${R} ${c} ${B-r} ${c} Q${B} ${c} ${B} ${c+r}V${d-r}Q${B} ${d} ${B-r} ${d} C${R} ${d} ${L} ${b} ${A+r} ${b}Q${A} ${b} ${A} ${b-r}Z`;
    const beam = `<clipPath id="clip-${kind}"><path d="${path}"/></clipPath>
      <g clip-path="url(#clip-${kind})"><rect class="beam" x="0" y="0" width="${.37*w}" height="${h}" fill="url(#wave-${kind})"/></g>`;
    return `<g class="ribbon ${kind}"><path d="${path}" fill="url(#tint-${kind})"/>${value.includes('—')||value==='0.00 W'?'':beam}${text(w/2,y-(second?9:0),value,'flowValue')}${second?text(w/2,y+11,second,'flowNote'):''}</g>`;
  }
  let paths='';
  if (two) {
    const primary=split?b.load:b.input;
    const share=primary>0 && b.watts!=null ? primary/(primary+Math.abs(b.watts)) : .55;
    const ratio=Math.min(.74,Math.max(.26,share));
    const gutter=dashboard?16:mini?24:20, pad=dashboard?11:mini?14:11;
    const fork=Math.round((h-gutter)*ratio), join=Math.round(pad+(h-2*pad)*ratio);
    const tip1=split?loadW:unitW(b.input), tip2=cellW;
    const rightMain=split?'mac':'cable';
    paths+=endpoint(split?'left':'right',pad,h-pad,split?'cable':'mac',split?unitW(b.input):loadW,'hub');
    paths+=endpoint(split?'right':'left',0,fork,rightMain,split?'':unitV(b.inputVoltage));
    paths+=endpoint(split?'right':'left',fork+gutter,h,'cell',mini?unitV(b.voltage):'');
    const a=[0,fork],b2=[fork+gutter,h],c=[pad,join-1],d=[join+1,h-pad];
    paths+=ribbon(...(split?[...c,...a]:[...a,...c]),'system',tip1,mini?'':split?def:t('adapterIn'));
    paths+=ribbon(...(split?[...d,...b2]:[...b2,...d]),split?'in':'out',tip2,
      mini?'':split?t('intoBattery'):t('fromBattery'));
  } else {
    const cell=mode==='battery';
    paths+=endpoint('left',0,h,cell?'cell':'cable',mini?'':unitV(cell?b.voltage:b.inputVoltage));
    paths+=endpoint('right',0,h,'mac','');
    const fromCell=cell && b.load==null && b.watts<0;
    const fromPlug=!cell && b.load==null && b.input>0;
    const actual=fromCell?cellW:fromPlug?unitW(b.input):loadW;
    const note=fromCell?t('fromBattery'):fromPlug?t('adapterIn'):
      mini?unitV(b.voltage)+'   '+signedAmps(b.current):def;
    paths+=ribbon(0,h,0,h,cell?'out':'system',actual,note);
  }
  const terminal=`<linearGradient id="socket" x2="0" y2="1">
    <stop stop-color="var(--terminal-top)"/><stop offset="1" stop-color="var(--terminal-base)"/>
  </linearGradient>`;
  const gradient=(key)=>`<linearGradient id="tint-${key}"><stop class="start"/><stop offset="1" class="finish ${key}"/></linearGradient>
    <linearGradient id="wave-${key}" class="wave ${key}"><stop stop-opacity="0"/><stop offset=".66" stop-opacity=".19"/><stop offset=".8" stop-opacity=".23"/><stop offset="1" stop-opacity="0"/></linearGradient>`;
  return `<svg class="flowArt ${mode}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${html(label)}">
    <title>${html(label)}</title><defs>${terminal}${gradient('system')}${gradient('in')}${gradient('out')}</defs>${paths}</svg>`;
}
function flowBox(mini=false,openWindow=panel) {
  return `<button type="button" class="flow ${mini?'miniFlow':''}" ${attr(openWindow?'window':'go','power')} title="${t('openPower')}" aria-label="${t('openPower')}">${diagram(state.b,mini,view==='overview'&&!panel)}</button>`;
}
function meterMark(b) {
  if(!b.ready) return '';
  const plus=b.charging||channelType(b)==='merge';
  const sign=b.plugged?(plus?'M15 4v10M10 9h10':'M12 5v8M17 5v8'):'M5 9h10';
  return `<svg width="${b.plugged?25:16}" height="19" viewBox="0 0 ${b.plugged?25:16} 19" aria-hidden="true">${b.plugged?flowIcon('cable',5.3,9.5,15):''}<path d="${sign}" transform="translate(${b.plugged?3:-2} .5)" stroke="currentColor" stroke-width="${plus?1.7:2.6}" stroke-linecap="round"/></svg>`;
}
function reading(b,key){
  if(key==='current')return signedAmps(b.current);
  if(key==='inputCurrent')return b.inputCurrent==null?'— A':(b.inputCurrent/1000).toFixed(2)+' A';
  if(key==='temperature')return val(b.temperature,' °C',1);
  if(key==='voltage'||key==='inputVoltage')return unitV(b[key]);
  return key==='watts'?b.labels.power:unitW(b[key],key==='load'&&b.estimatedLoad);
}
function liveValue(key,kind='') {
  return `<span class="reading ${kind}" data-live="${key}">${reading(state.b,key)}</span>`;
}
function toolbarValue() {
  const {b,prefs:p}=state;
  const pct=val(b.percent,'%');
  if(['icon','both','percent'].includes(p.statusStyle))
    return (p.statusStyle==='percent'?'':icon('battery',18))+(p.statusStyle==='icon'?'':pct);
  const title=VTStrings.meterLabel(locale,b.labels,p.statusStyle);
  return (p.showLevel?pct+'  ':'')+title;
}

// Interpolate numeric coordinates only when the path still has the same
// topology. Re-targeting starts at the drawn curve, not the old destination.
// One frame callback drives every moving path, matching clip and label.
// No frame callbacks run between measurements.
const tweens=new Map();
let flowFrame=0;
function drawFlow(now,finish=false){
  flowFrame=0;
  const final=finish||!canMove();
  for(const [node,job] of tweens){
    if(!node.isConnected){tweens.delete(node);continue;}
    const {key,target,start,parts,a,b,clip}=job;
    const u=final?1:Math.min(1,Math.max(0,(now-start)/370));
    let value=target;
    if(u===1)tweens.delete(node);
    else {
      const phase=1-(1-u)**4;
      value=parts[0];
      for(let i=0;i<a.length;i++)value+=Math.round((a[i]+(b[i]-a[i])*phase)*100)/100+parts[i+1];
    }
    node.setAttribute(key,value);
    if(clip)clip.setAttribute(key,value);
  }
  if(tweens.size)flowFrame=requestAnimationFrame(drawFlow);
}
function finishFlow(){
  if(flowFrame)cancelAnimationFrame(flowFrame);
  drawFlow(0,true);
}
function bend(path,key,d,started){
  if(key==='d'&&path.parentNode.localName==='clipPath')return;
  const prev=tweens.get(path);
  if(prev?.target===d)return;
  if(prev)tweens.delete(path);
  const old=path.getAttribute(key)||'',token=/-?(?:\d+\.?\d*|\.\d+)/g;
  if(old===d)return;
  const clip=key==='d'&&path.parentNode.matches('.ribbon')?path.parentNode.querySelector('clipPath path'):null;
  if(!old || !canMove() || old.replace(token,'#')!==d.replace(token,'#')){
    path.setAttribute(key,d);
    if(clip)clip.setAttribute(key,d);
    return;
  }
  const a=old.match(token).map(Number),b=d.match(token).map(Number);
  tweens.set(path,{target:d,key,clip,parts:d.split(token),start:started,a,b});
  if(!flowFrame)flowFrame=requestAnimationFrame(drawFlow);
}
// Retain the gradient bands and their animation clocks across samples.
function syncDiagram(flow,markup) {
  const temp=document.createElement('template');temp.innerHTML=markup;
  const next=temp.content.firstElementChild, old=flow.firstElementChild;
  const same=old?.matches('svg')&&next.matches('svg')&&old.getAttribute('class')===next.getAttribute('class');
  const started=performance.now();
  const sync=(current,target)=>{
    if(current.nodeType===3){
      if(current.nodeValue!==target.nodeValue)current.nodeValue=target.nodeValue;
      return;
    }
    for(const key of current.getAttributeNames())if(!target.hasAttribute(key))current.removeAttribute(key);
    for(const key of target.getAttributeNames()){
      const value=target.getAttribute(key);
      if((key==='d'||key==='y'||key==='transform')&&current.closest('.ribbon,.terminal'))bend(current,key,value,started);
      else if(current.getAttribute(key)!==value)current.setAttribute(key,value);
    }
    if(current.childNodes.length!==target.childNodes.length||
      [...current.childNodes].some((node,i)=>node.nodeName!==target.childNodes[i].nodeName)){
      current.replaceChildren(...target.childNodes);return;
    }
    for(let i=0;i<current.childNodes.length;i++)sync(current.childNodes[i],target.childNodes[i]);
  };
  if(same)sync(old,next);
  else{
    flow.replaceChildren(next);
    if(canMove()){
      // One route can become two as the source changes. Let the two
      // branches open from their shared center without duplicating SVG
      // IDs, or stretching the text to the height of the previous view.
      const two=next.matches('.split,.merge');
      const routes=next.querySelectorAll('.ribbon,.terminal:not(.hub)');
      const ease='cubic-bezier(.16,.8,.24,1)';
      glide(next,[{opacity:.38,transform:'translate3d(0,3px,0)'},{opacity:1,transform:'none'}],
        {duration:245,easing:ease});
      if(two)for(const route of routes){
        const bottom=route.matches('.cell,.in,.out');
        glide(route,[{transform:`translate3d(0,${bottom?-10:10}px,0) scaleY(.92)`,opacity:.35},
          {transform:'translate3d(0,0,0) scaleY(1)',opacity:1}],
          {duration:385,delay:bottom?35:0,fill:'backwards',easing:ease});
      }
    }
  }
  flow.title=flow.querySelector('title')?.textContent||batteryNotice();
}
function live(frame,point) {
  if(!state?.b.present || !frame?.labels) return;
  const changed=['watts','current','load','estimatedLoad','voltage','input','inputVoltage','inputCurrent','temperature']
    .some(k=>frame[k]!==state.b[k]);
  Object.assign(state.b,frame);
  if(point)VTSeries.append(state.recent??=[],point);
  if(point || changed)updatePlots(true);
  if(!changed)return;
  for(const el of root.querySelectorAll('[data-live]')) {
    const text=reading(state.b,el.dataset.live);
    if(el.textContent!==text)el.textContent=text;
  }
  const preview=$('.statusSample');
  if(preview)preview.innerHTML=toolbarValue();
  const flow=$('.flow');
  if(flow)syncDiagram(flow,diagram(state.b,flow.classList.contains('miniFlow'),!!flow.closest('.dashboardTools')));
  const meter=$('.levelMeter');
  if(meter&&state.b.ready&&state.b.plugged) {
    const charging=state.b.charging||channelType(state.b)==='merge';
    if(meter.classList.contains('charge')!==charging) {
      meter.classList.toggle('charge',charging);
      meter.classList.toggle('hold',!charging);
      const sign=meter.querySelector('.levelSymbol svg');
      if(sign)sign.outerHTML=meterMark(state.b);
    }
    const caption=$('.state');
    if(caption)caption.textContent=status()[1];
  }
  if(panel)syncHeight();
}
