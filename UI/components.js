'use strict';
let state, locale = 'zh', dark = false, view = 'overview', metric = 'voltage', range = 24;
let waiting = false, resizing = false, busyControl = null;
const $ = selector => document.querySelector(selector);
const t = (key,...args) => VTStrings.text(locale,key,...args);
const panel = location.hash === '#menu' || window.voltidePanel === true;
const pages = {overview:'page.overview',control:'page.control',health:'page.health',
  tasks:'page.tasks',calibrate:'page.calibrate',power:'page.power',sleep:'page.sleep',shortcuts:'page.shortcuts',
  popover:'page.popover',menubar:'page.menubar',settings:'page.settings'};
const html = x => String(x ?? '').replace(/[&<>"']/g, ch =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const icon = (name, size=18, cls='') => `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
const attr = (act,val) => `data-act="${act}"${val == null ? '' : ` data-val="${html(val)}"`}`;
const button = (act,label,ico,cls='',v=null,disabled=false) => `<button type="button" class="btn ${cls}" ${attr(act,v)} ${disabled?'disabled':''}>${ico?icon(ico,16):''}${label}</button>`;
const tool = (act,label,ico,value,cls='') => `<button type="button" class="tool ${cls}" ${attr(act,value)} aria-label="${html(label)}" title="${html(label)}">${icon(ico,18)}</button>`;
const toggle = (act,label,on,disabled=false) => `<button type="button" class="switch" role="switch" aria-label="${html(label)}" aria-checked="${!!on}" ${attr(act,!on)} ${disabled?'disabled':''}><span></span></button>`;
const seg = (act,value,choices,label='') => `<div class="segment" role="group" aria-label="${html(label)}">${choices.map(([v,l]) =>
  `<button type="button" ${attr(act,v)} aria-pressed="${value===v}">${['liveMetric','range'].includes(act)?'<i class="tabPill"></i>':''}${l}</button>`).join('')}</div>`;
const select = (act,value,options,label,disabled=false) => `<label class="select"><select data-select="${act}" aria-label="${html(label)}" ${disabled?'disabled':''}>${options.map(([v,l])=>`<option value="${html(v)}" ${v===value?'selected':''}>${html(l)}</option>`).join('')}</select>${icon('chevron-down',14)}</label>`;
const caption = (title, ico, end = '') => `<div class="caption"><h2>${title}</h2>${end}</div>`;
const row = (ico,title,sub,end,cls='') => `<div class="row ${cls}"><div class="rowText"><h3>${title}</h3>${sub?`<p>${sub}</p>`:''}</div><div class="end">${end}</div></div>`;
const dash = '—';
const pad = n => String(n).padStart(2,'0');
const clock = ms => {const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes());};
const shortDate = ms => {const d=new Date(ms);return (d.getMonth()+1)+'/'+d.getDate();};
const showNum = (n,unit='',dec=0,sign=false) => n==null?dash:`${sign&&n>0?'+':''}${Number(n).toFixed(dec)}<small>${unit}</small>`;
const val = (n,unit='',dec=0) => n==null?dash:Number(n).toFixed(dec)+unit;
const weekdays = () => locale==='ja' ? ['日','月','火','水','木','金','土'] : locale==='zh' ? ['日','一','二','三','四','五','六'] : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const minutes = n => {
  if(!n) return dash;
  const h=Math.floor(n/60), m=Math.floor(n%60);
  return [h?h+t('hours'):'', m?m+t('minutes'):''].filter(Boolean).join(locale==='ja'?'':' ');
};
function why(reason) {
  const key='error.'+reason;
  return t(VTStrings.has(key)?key:'error.connection');
}
function describe(e) {
  const key='event.'+e.code;
  return VTStrings.has(key)?t(key,html(e.value)):why(e.value);
}
function batteryNotice(short=false) {
  const b=state.b;
  if(b.checking) return t('batteryChecking');
  if(b.present) return t('levelUnavailable');
  return short?t('noBatteryShort'):why('noBattery');
}
function status() {
  const {b,c,drain,hold}=state;
  if(!b.ready) return ['battery-warning',batteryNotice(true),'dim'];
  if(c?.calibrating) return ['scan-heart',t('calibrating'),''];
  if(hold&&c) return ['thermometer',t('cooling'),'amber'];
  if(drain&&c) return ['arrow-down',t('discharging'),'amber'];
  if(b.full || (b.percent===100 && b.plugged)) return ['battery-full',t('full'),''];
  if(b.charging) return ['zap',t('charging'),''];
  if(b.plugged && b.watts < -0.05 && b.input>0) return ['plug-zap',t('hybrid'),''];
  if(b.plugged) return ['plug-zap',t('onAdapter'),''];
  return ['battery',t('onBattery'),b.percent<=state.prefs.low?'amber':''];
}
function summary() {
  const {b,c,hold,drain}=state;
  if(!b.ready) return batteryNotice();
  if((hold||drain)&&!c) return t('disconnected');
  if(hold) return t('resumeAt',state.prefs.threshold-3,hold.prior);
  if(drain) return t('stopAt',drain.target,clock(drain.until));
  if(c?.calibrating) return phaseName(c.calibration.phase);
  if(c?.once) return t('topUpSummary',c.once);
  if(c?.systemTopUp) return t('macTopUp');
  if(c?.pending) return t('awaitingLimit',c.limit);
  if(c?.adapterUntil) return t('pausedAdapter',clock(c.adapterUntil));
  if(c?.disabledUntil) return t('pausedLimit',clock(c.disabledUntil));
  if(!b.plugged && !b.charging) return b.minutes?t('remaining',minutes(b.minutes)):t('usingBattery');
  if(b.full) return t('usingACFull');
  if(c && c.limit<100 && b.percent>=c.limit && !b.charging) return t('atLimit',c.limit);
  if(b.charging && c && c.limit<100 && b.percent<c.limit) {
    const estimate = b.current>100 && b.capacity ? Math.round((c.limit-b.percent)*.6*b.capacity/b.current) : 0;
    if(estimate>0 && estimate<300) return t('timeToLimit',minutes(estimate),c.limit);
    return t('connectedLimit',c.limit);
  }
  if(b.charging && b.minutes) return t('timeToFull',minutes(b.minutes));
  return t('connected');
}
function phaseName(key) {
  const name='phase.'+key;
  return t(VTStrings.has(name)?name:'phase.Error');
}
