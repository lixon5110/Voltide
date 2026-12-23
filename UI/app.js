'use strict';
const root=$('#app'), sheet=$('#sheet'), notice=$('#toast');
const screenViews={overview,control:charging,health,tasks,calibrate:calibration,settings,power:powerMonitor,sleep:sleepSettings,
  shortcuts,popover:popoverSettings,menubar:meterPreferences};
const media=matchMedia('(prefers-color-scheme: dark)');
const opaqueMedia=matchMedia('(prefers-reduced-transparency: reduce)');
const contrastMedia=matchMedia('(prefers-contrast: more)');
let hostDisplay=null;
function applyAppearance(mode) {
  const root=document.documentElement;
  const next=mode==='auto'?((hostDisplay?.dark??media.matches)?'dark':'light'):mode;
  if(root.dataset.theme!==next)root.dataset.theme=next;
}
function display(options) {
  const classes=document.documentElement.classList;
  if(options)hostDisplay=options;
  classes.toggle('solid',!!hostDisplay?.solid||opaqueMedia.matches);
  classes.toggle('highContrast',!!hostDisplay?.contrast||contrastMedia.matches);
  // AppKit sends the effective appearance even when this WKWebView is
  // parked behind a closed popover. Reopening it should not flash white.
  applyAppearance(hostDisplay?'auto':state?.prefs.appearance||'auto');
}
let toastTimer, requestNumber=0, pending=0, ruleEdit=null, confirmRun=null;
function post(type,value,key) {
  if(waiting && !['window','quit','batterySettings','repo','page'].includes(type)) return;
  const host=window.webkit?.messageHandlers?.voltide;
  if(!host) {toast(why('preview'),true);return;}
  const id = ++requestNumber;
  if(!['ready','window','quit','repo','batterySettings','export','exportTrace','activityMonitor','page'].includes(type)) {
    pending=id; waiting=true;root.setAttribute('aria-busy','true');
    root.classList.add('waiting');
    if(type==='install'||type==='uninstall') {
      clearTimeout(toastTimer);
      notice.textContent = type==='install'?t('installing'):t('uninstalling');
      notice.classList.remove('error');
      notice.hidden=false;
    }
  }
  host.postMessage({type,id,value:value??null,key:key??null});
}
function toast(msg,err=false) {
  clearTimeout(toastTimer);
  notice.innerHTML=icon(err?'circle-alert':'check',16)+html(msg);
  notice.classList.toggle('error',err);
  notice.hidden=false;
  toastTimer=setTimeout(()=>notice.hidden=true,err?5200:2300);
}
// A 15-second policy update must not tear down a running power animation,
// reset scroll, or steal focus from an open chart. Reuse stable subtrees.
function presentMarkup(markup,restore) {
  if(!root.querySelector('main')){root.innerHTML=markup;return;}
  const temp=document.createElement('template');temp.innerHTML=markup;
  function match(a,b) {
    if(a.nodeName!==b.nodeName){a.replaceWith(b);return;}
    if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return;}
    // Keep the native-style navigation rail in place, including keyboard
    // focus and scroll. Only the selected page changes during navigation.
    if(!restore&&a.matches('.page')){a.replaceWith(b);return;}
    if(a.matches('.flow')&&b.matches('.flow')){
      syncDiagram(a,b.innerHTML);a.setAttribute('aria-label',b.getAttribute('aria-label'));return;
    }
    if(a.matches('.traceCanvas')&&b.matches('.traceCanvas')&&a.dataset.key===b.dataset.key&&
       a.dataset.period===b.dataset.period&&a.getAttribute('aria-description')===b.getAttribute('aria-description'))return;
    if(a.matches('[data-result]')&&a.dataset.result===b.dataset.result)return;
    if(a.matches('select,input')){
      if(a.outerHTML!==b.outerHTML||a.value!==b.value)a.replaceWith(b);
      return;
    }
    for(const k of a.getAttributeNames())if(!b.hasAttribute(k))a.removeAttribute(k);
    for(const k of b.getAttributeNames())if(a.getAttribute(k)!==b.getAttribute(k))a.setAttribute(k,b.getAttribute(k));
    if(a.childNodes.length!==b.childNodes.length){a.replaceChildren(...b.childNodes);return;}
    for(let i=a.childNodes.length-1;i>=0;i--)match(a.childNodes[i],b.childNodes[i]);
  }
  match(root.firstElementChild,temp.content.firstElementChild);
}
function paint(restore=true) {
  if(!state||resizing) return;
  const inspected=restore&&view==='health'?currentInspection():null;
  const first=!root.querySelector('main');
  const focus=document.activeElement, keep=restore && focus && root.contains(focus) && focus!==root;
  const prev=keep?[...root.querySelectorAll('button,input,select,[tabindex]')].indexOf(focus):-1;
  const scroll=restore?$('.content')?.scrollTop||0:0;
  const rail=$('.sideglass nav')?.scrollTop||0;
  const p=state.prefs;
  locale=VTStrings.language(p.language,state.host.systemLanguage);
  document.documentElement.lang=locale==='zh'?'zh-Hans':locale;
  applyAppearance(p.appearance);
  document.documentElement.classList.toggle('still',p.motion===false);
  if(!canMove()&&(moving.size||tweens.size))endMotion();
  document.body.classList.toggle('compact',panel);
  document.documentElement.classList.toggle('isPanel',panel);
  document.documentElement.classList.toggle('onMac',!!window.voltideNative);
  presentMarkup(panel?menu():windowContents(),restore);
  if(!panel){
    $('.content').scrollTop=scroll;
    $('.sideglass nav').scrollTop=rail;
    releasePlots();updatePlots();
    restoreInspection(inspected);
  } else {
    syncHeight();
    if(first)revealPanel();
  }
  if(prev!==-1 && !document.contains(focus)) {
    const next=root.querySelectorAll('button,input,select,[tabindex]')[prev];
    if(next&&next.tagName===focus.tagName&&next.dataset.act===focus.dataset.act) next.focus({preventScroll:true});
  }
}
function go(page) {
  if(!Object.hasOwn(pages,page)) return;
  if(sheet.open) sheet.close();
  const prior=$('.navitem[aria-current] .liquidSelection')?.getBoundingClientRect();
  const changed=view!==page;
  view=page; paint(false);
  if(!panel){
    const active=$('.navitem[aria-current]');
    for(const el of root.querySelectorAll('.liquidSelection'))el.getAnimations().forEach(a=>a.cancel());
    active?.scrollIntoView({block:'nearest'});
    if(changed&&canMove()){
      const offset=prior&&active?prior.top-active.getBoundingClientRect().top:0;
      if(offset)glide(active.querySelector('.liquidSelection'),[{transform:`translate3d(0,${offset}px,0)`,opacity:.22},{transform:'translate3d(0,0,0)',opacity:1}],
        {duration:315,easing:'cubic-bezier(.18,.87,.25,1)'});
      const page=$('.page');
      glide(page,[{opacity:0,transform:'translate3d(0,7px,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],
        {duration:265,easing:'cubic-bezier(.2,.76,.28,1)'});
      for(const [i,plot] of [...page.querySelectorAll('.traceStage')].entries())
        glide(plot,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],
          {duration:480,delay:Math.min(i*25,110),fill:'backwards',easing:'cubic-bezier(.18,.71,.3,1)'});
      revealHistory();
    }
    post('page',view);
  }
}
function receive(s,ack={}) {
  const wasFree=state&&free();
  const wasPlugged=state?.b.plugged;
  if(s) state=s;
  if(ack.display)display(ack.display);
  if(ack.id===pending||ack.fatal) {
    notice.hidden=true;waiting=false;pending=0;root.removeAttribute('aria-busy');root.classList.remove('waiting');
  }
  if(!state){toast(t('startupError'),true);return;}
  if(wasFree&&(!free()||(wasPlugged&&!state.b.plugged))){
    // A charge slider or pending confirmation can outlive its source
    // during unplug, sleep, or a controller disconnect. Drop the gesture.
    resizing=false;busyControl=null;
    if(sheet.open&&sheet.hasAttribute('data-control')){
      confirmRun=null;sheet.close();
    }
  }
  if(ack.page&&Object.hasOwn(pages,ack.page)) go(ack.page);
  else if(!busyControl || ack.id || !document.contains(busyControl)) paint();
  if(sheet.open&&sheet.querySelector('.scoring')){
    const body=scoreInfo(state.b);
    if(sheet.querySelector('.scoring').outerHTML!==body)sheet.querySelector('.scoring').outerHTML=body;
    $('#dialog-title').textContent=t('scoreRules');
  }
  if(ack.error||s?.error) toast(why(ack.error||s.error),true);
  else if(ack.note) toast(t('exported'));
  else if(ack.type==='refresh') toast(t('refreshed'));
  else if(ack.type==='limit'&&s.c?.pending) toast(t('limitPending'));
  else if(ack.type==='limit'&&s.c) toast(t('limitSet',s.c.limit));
  else if(ack.type==='once') toast(s.c?.once?t('chargeOnce',s.c.once):t('cancelledTopUp'));
  else if(ack.type==='erase') toast(t('dataCleared'));
  else if(ack.type==='install'&&!s.c) toast(why(s.connection),true);
  else if(ack.type==='install') toast(t('installed'));
  else if(ack.type==='uninstall') toast(t('removed'));
}
let lastHeight=0;
function syncHeight(){
  if(!panel||!state)return;
  const needsSpace=sheet.open && (sheet.querySelector('#drainRange')||sheet.scrollHeight>180);
  const p=state.prefs;
  const base=!p.popoverFlow?168:(['split','merge'].includes(channelType(state.b))?280:204)+(p.popoverReadings?50:0);
  const height=needsSpace?Math.max(324,base):sheet.open?Math.max(204,base):base;
  if(height===lastHeight) return;
  lastHeight=height;
  window.webkit?.messageHandlers?.voltide?.postMessage({type:'panelHeight',id:0,value:height});
}
sheet.addEventListener('close',syncHeight);
function revealPanel(){
  if(!panel||!canMove())return;
  for(const [i,el] of [...root.querySelectorAll('.menuTop,.levelMeter,.flow,.readingBar')].entries())
    glide(el,[{opacity:.42,transform:'translate3d(0,-4px,0)'},{opacity:1,transform:'none'}],
      {duration:215,delay:Math.min(65,i*24),fill:'backwards',easing:'cubic-bezier(.2,.81,.21,1)'});
}
function active(shown) {
  const wasPaused=document.documentElement.classList.contains('paused');
  document.documentElement.classList.toggle('paused',!shown);
  if(!shown){endMotion();resizing=false;busyControl=null;}
  else if(wasPaused)revealPanel();
  if(!shown&&panel&&sheet.open)sheet.close();
}
document.addEventListener('visibilitychange',()=>active(!document.hidden));
window.VoltideUI={receive,go,live,syncTrace,activity,active,display};
function openDialog(title,body,footer='',ok=null,control=false) {
  confirmRun=ok;
  sheet.toggleAttribute('data-control',control);
  sheet.innerHTML=`<div class="dialogHead"><h2 id="dialog-title">${title}</h2>${tool('close',t('close'),'x')}</div>${body}${footer?`<div class="dialogFoot">${button('close',t('cancel'),null,'outline')}${footer}</div>`:''}`;
  sheet.showModal();
  syncHeight();
}
function confirmAction(title,body,cta,ok,danger=false,extra='',control=false){
  openDialog(title,`<p class="dialogText">${body}</p>${extra}`,
    button('confirm',cta,null,danger?'destructive':'primary'),ok,control);
}
function pickLimit() {
  if (!free()) return;
  const values=targets();
  const common=[60,70,80,90,100].filter(n=>values.includes(n));
  const choices=values.length<=5?values:common.length>=4?common:Array.from({length:5},(_,i)=>values[Math.round(i*(values.length-1)/4)]);
  openDialog(t('chargeLimit'),`<div class="presets pickTargets">${choices.map(n=>`<button ${attr('pickLimit',n)} aria-pressed="${n===state.c.limit}">${n}%</button>`).join('')}</div>
    <div class="pickDetails">${t('fineTune')}${button(panel?'window':'go',t('chargingSettings'),null,'quiet','control')}</div>`,'',null,true);
}
function nearest(n) {
  const options=targets();
  return options.length?options.reduce((v,next)=>Math.abs(next-n)<Math.abs(v-n)?next:v):null;
}
function previewTarget(n) {
  const meter=$('#meterLimit');
  if (!meter || !free() || n==null) return;
  meter.value=String(n);
  meter.setAttribute('aria-valuetext',n+'%');
  $('.levelMeter').style.setProperty('--limit',n+'%');
  $('.levelMeter').style.setProperty('--mid',meterCenter(state.b.percent,n)+'%');
  $('.limitValue').textContent=n+'%';
}
function chooseLimit(n) {
  if(!free() || !targets().includes(n)) { paint();return; }
  if(n===state.c.limit && !state.c.once && !state.c.disabledUntil) {paint();return;}
  if(state.c.once||state.c.disabledUntil){
    paint();
    confirmAction(t('changeLimit'),t('changeLimitInfo'),t('setLimit'),()=>post('limit',n),false,'',true);
  } else post('limit',n);
}
function editSchedule(id){
  const existing=state.prefs.schedules.find(r=>r.id===id);
  const rule=existing||{minute:7*60+30,days:62,limit:'full',enabled:true,id:Math.floor(Math.random()*999999999)+1};
  ruleEdit=rule;
  const options=[['full',t('topUpOnce')],...targets().map(n=>[n,t('limitLabel')+n+'%'])];
  openDialog(existing?t('editSchedule'):t('newSchedule'),
  `<form id="ruleForm"><label>${t('startTime')}<input type="time" required id="when" value="${atTime(rule.minute)}"></label>
    <div class="days" role="group" aria-label="${t('repeat')}">${[1,2,3,4,5,6,0].map(i=>`<button type="button" ${attr('day',i)} aria-pressed="${!!(rule.days&(1<<i))}">${weekdays()[i]}</button>`).join('')}</div>
    <div class="ruleAction">${t('action')}${select('ruleLimit',rule.limit,options,t('action'))}</div>
    <p role="alert" class="formError"></p></form>`,
  button('confirm',t('save'),null,'primary'),()=>{
    let days=0;
    for(const el of sheet.querySelectorAll('.days [aria-pressed="true"]')) days|=1<<+el.dataset.val;
    const when=$('#when').value, limit=$('[data-select="ruleLimit"]').value;
    if(!when||!days){$('.formError').textContent=t('missingDay');return false;}
    const [h,m]=when.split(':').map(Number);
    const updated={...ruleEdit,days,minute:h*60+m,limit:limit==='full'?'full':Number(limit)};
    const others=state.prefs.schedules.filter(r=>r.id!==ruleEdit.id);
    if(others.some(r=>r.minute===updated.minute&&(r.days&days))) {
      $('.formError').textContent=t('duplicateTime');return false;
    }
    post('pref',[...others,updated],'schedules');
  });
}
function showLog(){
  const items=state.log.map(e=>`<li><span>${describe(e)}</span><time>${shortDate(e.time)} ${clock(e.time)}</time></li>`).join('');
  openDialog(t('log'),items?`<ul class="log">${items}</ul>`:
    `<p class="dialogText">${t('noLog')}</p>`);
}
function startDrain(){
  if(!free()||!state.b.plugged)return;
  const high=state.b.percent-1, aim=Math.max(20,Math.min(high,state.c.limit<high?state.c.limit:state.b.percent-10));
  confirmAction(t('discharge'),
    t('drainHint',state.b.drainMinutes),
    t('startDischarge'),()=>post('drain',Number($('#drainRange').value)),false,
    `<label class="drainChoice">${t('target')}<output for="drainRange">${aim}%</output>
      <input type="range" id="drainRange" min="20" max="${high}" value="${aim}" style="--fill:${(aim-20)*100/Math.max(1,high-20)}%"></label>`,true);
}
function calibrationAction(which) {
  if(which==='start') return confirmAction(t('confirmCalibration'),
    t('calibrationInfo'),
    t('start'),()=>post('calibration','start'),false,'',true);
  post('calibration',which);
}
function switchSegment(group,change){
  const pill=()=>$(group+' [aria-pressed=true] .tabPill');
  const before=pill()?.getBoundingClientRect();
  change();paint();
  if(!canMove())return;
  const current=pill();
  if(before&&current){
    for(const el of root.querySelectorAll('.tabPill'))el.getAnimations().forEach(a=>a.cancel());
    const box=current.getBoundingClientRect();
    if(!box.width||!before.width)return;
    glide(current,[{transform:`translate3d(${before.left-box.left}px,${before.top-box.top}px,0) scaleX(${before.width/box.width})`},
       {transform:'translate3d(0,0,0) scaleX(1)'}],
       {duration:270,easing:'cubic-bezier(.21,.83,.22,1)'});
  }
}
function revealHistory(){
  const graph=$('.plot .graph');
  if(!graph||!canMove())return;
  const dot=$('.plot .endpoint');
  for(const el of [graph,dot])el.getAnimations().forEach(a=>a.cancel());
  glide(graph,[{clipPath:'inset(-5% 100% -5% -1%)',opacity:.5},{clipPath:'inset(-5% -1% -5% -1%)',opacity:1}],
    {duration:445,easing:'cubic-bezier(.22,.74,.27,1)'});
  glide(dot,[{opacity:0},{opacity:1}],{duration:170,delay:255,fill:'backwards'});
}
function chooseHistory(key,hours){
  if((metric===key&&range===hours)||!Object.hasOwn(series,key)||![6,24,168].includes(hours))return;
  if(hours!==range)switchSegment('.chart',()=>{range=hours;});
  else {metric=key;paint();}
  revealHistory();
}
function chooseLiveMetric(key){
  if(!liveKeys.includes(key)||liveMetric===key)return;
  switchSegment('.traceControls',()=>{liveMetric=key;});
  const graph=$('.traceCanvas.detailed');
  if(graph){
    graph.getAnimations().forEach(a=>a.cancel());
    glide(graph,[{opacity:.3,transform:'translate3d(0,3px,0)'},{opacity:1,transform:'none'}],
      {duration:230,easing:'ease-out'});
  }
}
const handlers = {
  scoreInfo:()=>openDialog(t('scoreRules'),scoreInfo(state.b)),
  go, pick:pickLimit,pickLimit:v=>{sheet.close();chooseLimit(+v);}, alerts:()=>{go('settings');$('#alerts')?.scrollIntoView({block:'center'});}, log:showLog, close:()=>sheet.close(), confirm:()=>{if(confirmRun?.()!==false)sheet.close();},
  window:v=>post('window',v), batterySettings:()=>post('batterySettings'), repo:()=>post('repo'),
  quit:()=>post('quit'), refresh:()=>post('refresh'),
  meterInterval:v=>post('pref',Number(v),'meterInterval'),
  appearance:v=>post('pref',v,'appearance'), range:v=>chooseHistory(metric,Number(v)),
  metric:v=>chooseHistory(v,range), limit:v=>chooseLimit(Number(v)),once:v=>post('once',v),
  askDrain:startDrain,stopDrain:()=>post('drain','stop'), cal:calibrationAction,
  sailing:v=>post('delta',v==='true'?5:1),login:v=>post('login',v==='true'),
  install:()=>post('install'),uninstall:()=>post('uninstall'),
  export:()=>post('export'),exportTrace:v=>post('exportTrace',Number(v)),
  activityMonitor:()=>post('activityMonitor'),
  liveMetric:chooseLiveMetric,
  erase:()=>confirmAction(t('clearTitle'),t('clearInfo'),t('clearRecords'),()=>post('erase'),true),
  editRule:v=>editSchedule(Number(v)),
  flipRule:v=>post('pref',state.prefs.schedules.map(r=>r.id===Number(v)?{...r,enabled:!r.enabled}:r),'schedules'),
  deleteRule:v=>confirmAction(t('deleteSchedule'),t('deleteScheduleHint'),t('delete'),()=>post('pref',state.prefs.schedules.filter(r=>r.id!==Number(v)),'schedules'),true),
  day:(v,el)=>el.setAttribute('aria-pressed',el.getAttribute('aria-pressed')!=='true')
};
for(const key of ['heat','notifications','record','showLevel','motion','showApps','popoverFlow','popoverReadings']) handlers[key]=v=>post('pref',v==='true',key);
for(const key of ['idle','beforeSleep']) handlers[key]=v=>post(key,v==='true');
document.addEventListener('click',e=>{
  const el=e.target.closest('button[data-act]');
  if(!el||el.disabled) return;
  if(Object.hasOwn(handlers,el.dataset.act)) handlers[el.dataset.act](el.dataset.val,el);
});
document.addEventListener('pointerdown',e=>{
  if(e.target.matches('input[type=range]')) resizing=true;
  if(e.target.matches('select')) {
    const select=e.target;
    busyControl=select;
    setTimeout(()=>{if(busyControl===select) busyControl=null;},30000);
  }
});
document.addEventListener('focusout',e=>{if(e.target===busyControl)busyControl=null;});
document.addEventListener('pointerup',()=>{resizing=false;});
document.addEventListener('pointercancel',()=>{resizing=false;paint();});
document.addEventListener('input',e=>{
  const el=e.target;
  if(!el.matches('input[type=range]'))return;
  if(el.id==='meterLimit'){previewTarget(nearest(+el.value));return;}
  const v=el.id==='limit'?targets()[+el.value]:Number(el.value);
  el.style.setProperty('--fill',(el.value-el.min)*100/Math.max(el.max-el.min,1)+'%');
  el.setAttribute('aria-valuetext',v+'%');
  if(el.id==='limit'){
    $('.limitValue').innerHTML=Number(v)+'<small>%</small>';
    document.querySelectorAll('.presets button').forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.val)===v));
  }else if(el.id==='drainRange') $('.drainChoice output').textContent=v+'%';
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='meterLimit'){resizing=false;chooseLimit(nearest(+el.value));return;}
  if(el.id==='limit'){resizing=false;chooseLimit(targets()[Number(el.value)]); return;}
  if(!el.matches('[data-select]'))return;
  busyControl=null;
  const k=el.dataset.select;
  if(k==='ruleLimit')return;
  if(k==='minutes'){liveMinutes=Number(el.value);paint();return;}
  if(k==='metric'){chooseHistory(el.value,range);return;}
  if(k==='delta')post(k,Number(el.value));
  else post('pref',['low','threshold','reminder','meterInterval','drawAlert'].includes(k)?Number(el.value):el.value,k);
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='ruleForm') handlers.confirm();});
sheet.addEventListener('click',e=>{if(e.target===sheet){
  const rect=sheet.getBoundingClientRect();
  if(e.clientX<rect.x||e.clientX>rect.right||e.clientY<rect.y||e.clientY>rect.bottom) sheet.close();
}});
document.addEventListener('keydown',e=>{
  if(e.target.id==='meterLimit'&&!waiting&&free()&&['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key)){
    e.preventDefault();
    const values=targets(),i=values.indexOf(state.c.limit);
    const j=e.key==='Home'?0:e.key==='End'?values.length-1:i+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1);
    if(values[j]!=null){previewTarget(values[j]);chooseLimit(values[j]);}
    return;
  }
  if(!sheet.open && (e.metaKey||e.ctrlKey) && !e.shiftKey && !panel){
    if(/^[1-9]$/.test(e.key)){e.preventDefault();go(Object.keys(pages)[+e.key-1]);}
    if(e.key===','){e.preventDefault();go('settings');}
    if(e.key==='r'){e.preventDefault();post('refresh');}
  }
});
// A system change is a palette change only. Preserve scroll, graph cursors,
// active controls and open sheets, including while dragging a charge limit.
for(const setting of [media,opaqueMedia,contrastMedia])setting.addEventListener('change',()=>display());
if(!window.voltideNative)display();
post('ready');
