'use strict';
const root=$('#app'), sheet=$('#sheet'), notice=$('#toast');
const screenViews={overview,control:charging,health,tasks,calibrate:calibration,settings};
const media=matchMedia('(prefers-color-scheme: dark)');
let toastTimer, requestNumber=0, pending=0, ruleEdit=null, confirmRun=null;
function post(type,value,key) {
  if(waiting && !['window','quit','batterySettings','repo'].includes(type)) return;
  const host=window.webkit?.messageHandlers?.voltide;
  if(!host) {toast(why('preview'),true);return;}
  const id = ++requestNumber;
  if(!['ready','window','quit','repo','batterySettings','export'].includes(type)) {
    pending=id; waiting=true;root.setAttribute('aria-busy','true');
    root.classList.add('waiting');
    if(type==='install'||type==='uninstall') {
      clearTimeout(toastTimer);
      notice.textContent = type==='install'?t('等待授权并安装充电服务…','Waiting for approval and installing the service…'):t('等待授权并移除充电服务…','Waiting for approval and removing the service…');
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
function paint(restore=true) {
  if(!state||resizing) return;
  const focus=document.activeElement, keep=restore && focus && root.contains(focus) && focus!==root;
  const prev=keep?[...root.querySelectorAll('button,input,select,[tabindex]')].indexOf(focus):-1;
  const scroll=restore?$('.content')?.scrollTop||0:0;
  const p=state.prefs;
  zh=p.language==='zh'||(p.language==='auto'&&state.host.zh);
  dark=p.appearance==='dark'||(p.appearance==='auto'&&media.matches);
  document.documentElement.lang=zh?'zh-Hans':'en';
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.body.classList.toggle('compact',panel);
  document.documentElement.classList.toggle('isPanel',panel);
  document.documentElement.classList.toggle('onMac',!!window.voltideNative);
  root.innerHTML=panel?menu():`<main>${header()}<div class="content" id="content"><div class="page ${view}">${screenViews[view]()}</div></div></main>`;
  if(!panel) $('.content').scrollTop=scroll;
  else syncHeight();
  if(prev!==-1) {
    const next=root.querySelectorAll('button,input,select,[tabindex]')[prev];
    if(next&&next.tagName===focus.tagName&&next.dataset.act===focus.dataset.act) next.focus({preventScroll:true});
  }
}
function go(page) {
  if(!Object.hasOwn(pages,page)) return;
  if(sheet.open) sheet.close();
  view=page; paint(false);
}
function receive(s,ack={}) {
  if(s) state=s;
  if(ack.id===pending||ack.fatal) {
    notice.hidden=true;waiting=false;pending=0;root.removeAttribute('aria-busy');root.classList.remove('waiting');
  }
  if(!state){toast(t('无法载入电池信息，请重新启动。','Unable to load power data. Restart Voltide.'),true);return;}
  if(ack.page&&Object.hasOwn(pages,ack.page)) go(ack.page);
  else if(!busyControl || ack.id || !document.contains(busyControl)) paint();
  if(ack.error||s?.error) toast(why(ack.error||s.error),true);
  else if(ack.note) toast(t(ack.note[0],ack.note[1]));
  else if(ack.type==='refresh') toast(t('已更新电池数据','Battery updated'));
  else if(ack.type==='limit'&&s.c?.pending) toast(t('已保存，等待 macOS 生效','Saved, waiting for macOS'));
  else if(ack.type==='limit'&&s.c) toast(t('上限已设为 ','Charge limit set to ')+s.c.limit+'%');
  else if(ack.type==='once') toast(s.c?.once?t('本次将充至 ','Charging once to ')+s.c.once+'%':t('已取消临时充电','One-time charge cancelled'));
  else if(ack.type==='erase') toast(t('本地记录已清除','Local records cleared'));
  else if(ack.type==='install'&&!s.c) toast(why(s.connection),true);
  else if(ack.type==='install') toast(t('充电服务已安装','Service installed'));
  else if(ack.type==='uninstall') toast(t('充电服务已移除','Service removed'));
}
let lastHeight=0;
function syncHeight(){
  if(!panel||!state)return;
  const needsSpace=sheet.open && (sheet.querySelector('#drainRange')||sheet.scrollHeight>180);
  const height=needsSpace?324:['split','merge'].includes(channelType(state.b))?280:204;
  if(height===lastHeight) return;
  lastHeight=height;
  window.webkit?.messageHandlers?.voltide?.postMessage({type:'panelHeight',id:0,value:height});
}
sheet.addEventListener('close',syncHeight);
window.VoltideUI={receive,go,live};
function openDialog(title,body,footer='',ok=null) {
  confirmRun=ok;
  sheet.innerHTML=`<div class="dialogHead"><h2 id="dialog-title">${title}</h2>${tool('close',t('关闭','Close'),'x')}</div>${body}${footer?`<div class="dialogFoot">${button('close',t('取消','Cancel'),null,'outline')}${footer}</div>`:''}`;
  sheet.showModal();
  syncHeight();
}
function confirmAction(title,body,cta,ok,danger=false,extra=''){
  openDialog(title,`<p class="dialogText">${body}</p>${extra}`,
    button('confirm',cta,null,danger?'destructive':'primary'),ok);
}
function pickLimit() {
  if (!free()) return;
  const values=targets();
  const common=[60,70,80,90,100].filter(n=>values.includes(n));
  const choices=values.length<=5?values:common.length>=4?common:Array.from({length:5},(_,i)=>values[Math.round(i*(values.length-1)/4)]);
  openDialog(t('充电上限','Charge limit'),`<div class="presets pickTargets">${choices.map(n=>`<button ${attr('pickLimit',n)} aria-pressed="${n===state.c.limit}">${n}%</button>`).join('')}</div>
    <div class="pickDetails">${t('可拖动电量条上的竖线微调。','Drag the marker to fine-tune.')}${button(panel?'window':'go',t('充电设置','Charging'),null,'quiet','control')}</div>`);
}
function nearest(n) {
  return targets().reduce((v,next)=>Math.abs(next-n)<Math.abs(v-n)?next:v);
}
function previewTarget(n) {
  const meter=$('#meterLimit');
  if (!meter) return;
  meter.value=String(n);
  meter.setAttribute('aria-valuetext',n+'%');
  $('.levelMeter').style.setProperty('--limit',n+'%');
  $('.limitValue').textContent=n+'%';
}
function chooseLimit(n) {
  if(!free() || !targets().includes(n)) { paint();return; }
  if(n===state.c.limit && !state.c.once && !state.c.disabledUntil) {paint();return;}
  if(state.c.once||state.c.disabledUntil){
    paint();
    confirmAction(t('更改充电上限','Change the charge limit'),t('调整上限将取消正在进行的临时充电或定时恢复。','Changing the limit ends any one-time charge or temporary override.'),t('更改上限','Set limit'),()=>post('limit',n));
  } else post('limit',n);
}
function editSchedule(id){
  const existing=state.prefs.schedules.find(r=>r.id===id);
  const rule=existing||{minute:7*60+30,days:62,limit:'full',enabled:true,id:Math.floor(Math.random()*999999999)+1};
  ruleEdit=rule;
  const options=[['full',t('充满一次','Top up once')],...targets().map(n=>[n,t('上限 ','Limit ')+n+'%'])];
  openDialog(existing?t('编辑计划','Edit schedule'):t('新建计划','New schedule'),
  `<form id="ruleForm"><label>${t('开始时间','Start time')}<input type="time" required id="when" value="${atTime(rule.minute)}"></label>
    <div class="days" role="group" aria-label="${t('每周重复','Repeat weekly')}">${[1,2,3,4,5,6,0].map(i=>`<button type="button" ${attr('day',i)} aria-pressed="${!!(rule.days&(1<<i))}">${weekdays()[i]}</button>`).join('')}</div>
    <div class="ruleAction">${t('执行操作','Action')}${select('ruleLimit',rule.limit,options,t('执行操作','Action'))}</div>
    <p role="alert" class="formError"></p></form>`,
  button('confirm',t('保存计划','Save'),null,'primary'),()=>{
    let days=0;
    for(const el of sheet.querySelectorAll('.days [aria-pressed="true"]')) days|=1<<+el.dataset.val;
    const when=$('#when').value, limit=$('[data-select="ruleLimit"]').value;
    if(!when||!days){$('.formError').textContent=t('请选择时间和至少一天。','Select a time and at least one day.');return false;}
    const [h,m]=when.split(':').map(Number);
    const updated={...ruleEdit,days,minute:h*60+m,limit:limit==='full'?'full':Number(limit)};
    const others=state.prefs.schedules.filter(r=>r.id!==ruleEdit.id);
    if(others.some(r=>r.minute===updated.minute&&(r.days&days))) {
      $('.formError').textContent=t('此时已有计划，请调整时间。','Another schedule uses this time.');return false;
    }
    post('pref',[...others,updated],'schedules');
  });
}
function showLog(){
  const items=state.log.map(e=>`<li><span>${describe(e)}</span><time>${shortDate(e.time)} ${clock(e.time)}</time></li>`).join('');
  openDialog(t('活动记录','Activity log'),items?`<ul class="log">${items}</ul>`:
    `<p class="dialogText">${t('还没有活动。连接电源或修改上限后会在这里显示。','Power changes and limit adjustments appear here.')}</p>`);
}
function startDrain(){
  const high=state.b.percent-1, aim=Math.max(20,Math.min(high,state.c.limit<high?state.c.limit:state.b.percent-10));
  confirmAction(t('主动放电','Discharge on battery'),
    t('适配器会暂停供电。达到目标或 '+state.b.drainMinutes+' 分钟后恢复，以较早者为准。请保持开盖，并让 Voltide 运行。','Wall power will stop until your target or '+state.b.drainMinutes+' minutes, whichever comes first. Keep the lid open and Voltide running.'),
    t('开始放电','Start discharge'),()=>post('drain',Number($('#drainRange').value)),false,
    `<label class="drainChoice">${t('目标电量','Target')}<output for="drainRange">${aim}%</output>
      <input type="range" id="drainRange" min="20" max="${high}" value="${aim}" style="--fill:${(aim-20)*100/Math.max(1,high-20)}%"></label>`);
}
function calibrationAction(which) {
  if(which==='start') return confirmAction(t('开始电池校准','Start battery calibration'),
    t('将执行一次放电、充满和回落，可能持续数小时。请保持开盖和接电。开始后可在这里暂停或取消，退出应用不会停止后台校准。','This discharge, recharge and return cycle takes several hours. Keep the lid open and power connected. You can pause or cancel here. Quitting Voltide does not stop calibration.'),
    t('开始校准','Start'),()=>post('calibration','start'));
  post('calibration',which);
}
const handlers = {
  go, pick:pickLimit,pickLimit:v=>{sheet.close();chooseLimit(+v);}, alerts:()=>{go('settings');$('#alerts')?.scrollIntoView({block:'center'});}, log:showLog, close:()=>sheet.close(), confirm:()=>{if(confirmRun?.()!==false)sheet.close();},
  window:v=>post('window',v), batterySettings:()=>post('batterySettings'), repo:()=>post('repo'),
  quit:()=>post('quit'), refresh:()=>post('refresh'), theme:()=>post('pref',dark?'light':'dark','appearance'),
  meterInterval:v=>post('pref',Number(v),'meterInterval'),
  appearance:v=>post('pref',v,'appearance'), range:v=>{range=Number(v);paint();},
  metric:v=>{metric=v;paint();}, limit:v=>chooseLimit(Number(v)),once:v=>post('once',v),
  askDrain:startDrain,stopDrain:()=>post('drain','stop'), cal:calibrationAction,
  sailing:v=>post('delta',v==='true'?5:1),login:v=>post('login',v==='true'),
  install:()=>post('install'),uninstall:()=>post('uninstall'),
  export:()=>post('export'),
  erase:()=>confirmAction(t('清除本地记录','Clear local records'),t('将删除本机的趋势数据和活动记录，保留充电计划和设置。','Deletes battery history and the event log from this Mac. Schedules and settings are kept.'),t('清除记录','Clear records'),()=>post('erase'),true),
  editRule:v=>editSchedule(Number(v)),
  flipRule:v=>post('pref',state.prefs.schedules.map(r=>r.id===Number(v)?{...r,enabled:!r.enabled}:r),'schedules'),
  deleteRule:v=>confirmAction(t('删除计划','Delete schedule'),t('此计划不会再执行。当前上限不变。','This schedule will stop. Your current limit stays in effect.'),t('删除','Delete'),()=>post('pref',state.prefs.schedules.filter(r=>r.id!==Number(v)),'schedules'),true),
  day:(v,el)=>el.setAttribute('aria-pressed',el.getAttribute('aria-pressed')!=='true')
};
for(const key of ['heat','notifications','record','showLevel']) handlers[key]=v=>post('pref',v==='true',key);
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
  if(k==='led'||k==='delta')post(k,k==='led'?el.value:Number(el.value));
  else post('pref',['low','threshold','reminder','meterInterval'].includes(k)?Number(el.value):el.value,k);
});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='ruleForm') handlers.confirm();});
sheet.addEventListener('click',e=>{if(e.target===sheet){
  const rect=sheet.getBoundingClientRect();
  if(e.clientX<rect.x||e.clientX>rect.right||e.clientY<rect.y||e.clientY>rect.bottom) sheet.close();
}});
document.addEventListener('keydown',e=>{
  if(e.target.id==='meterLimit'&&!waiting&&['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key)){
    e.preventDefault();
    const values=targets(),i=values.indexOf(state.c.limit);
    const j=e.key==='Home'?0:e.key==='End'?values.length-1:i+(['ArrowUp','ArrowRight'].includes(e.key)?1:-1);
    if(values[j]!=null){previewTarget(values[j]);chooseLimit(values[j]);}
    return;
  }
  if(!sheet.open && (e.metaKey||e.ctrlKey) && !e.shiftKey && !panel){
    if(/^[1-5]$/.test(e.key)){e.preventDefault();go(Object.keys(pages)[+e.key-1]);}
    if(e.key===','){e.preventDefault();go('settings');}
    if(e.key==='r'){e.preventDefault();post('refresh');}
  }
});
media.addEventListener('change',()=>paint());
post('ready');
