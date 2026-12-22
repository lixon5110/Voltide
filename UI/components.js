'use strict';
let state, zh = true, dark = false, view = 'overview', metric = 'voltage', range = 24;
let waiting = false, resizing = false, busyControl = null;
const $ = selector => document.querySelector(selector);
const t = (cn, en) => zh ? cn : en;
const panel = location.hash === '#menu' || window.voltidePanel === true;
const pages = {
  overview: ['battery','概览','Overview'],
  control:  ['sliders-horizontal','充电','Charging'],
  health:   ['chart-no-axes-combined','数据','Data'],
  tasks:    ['calendar-clock','计划','Schedule'],
  calibrate:['scan-heart','校准','Calibration'],
  settings: ['settings','设置','Settings']
};
const html = x => String(x ?? '').replace(/[&<>"']/g, ch =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const icon = (name, size=18, cls='') => `<svg class="icon ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
const attr = (act,val) => `data-act="${act}"${val == null ? '' : ` data-val="${html(val)}"`}`;
const button = (act,label,ico,cls='',v=null,disabled=false) => `<button type="button" class="btn ${cls}" ${attr(act,v)} ${disabled?'disabled':''}>${ico?icon(ico,16):''}${label}</button>`;
const tool = (act,label,ico,value,cls='') => `<button type="button" class="tool ${cls}" ${attr(act,value)} aria-label="${html(label)}" title="${html(label)}">${icon(ico,18)}</button>`;
const toggle = (act,label,on,disabled=false) => `<button type="button" class="switch" role="switch" aria-label="${html(label)}" aria-checked="${!!on}" ${attr(act,!on)} ${disabled?'disabled':''}><span></span></button>`;
const seg = (act,value,choices,label='') => `<div class="segment" role="group" aria-label="${html(label)}">${choices.map(([v,l]) =>
  `<button type="button" ${attr(act,v)} aria-pressed="${value===v}">${l}</button>`).join('')}</div>`;
const select = (act,value,options,label,disabled=false) => `<label class="select"><select data-select="${act}" aria-label="${html(label)}" ${disabled?'disabled':''}>${options.map(([v,l])=>`<option value="${html(v)}" ${v===value?'selected':''}>${html(l)}</option>`).join('')}</select>${icon('chevron-down',14)}</label>`;
const caption = (title, ico, end = '') => `<div class="caption"><h2>${title}</h2>${end}</div>`;
const row = (ico,title,sub,end,cls='') => `<div class="row ${cls}"><div class="rowText"><h3>${title}</h3>${sub?`<p>${sub}</p>`:''}</div><div class="end">${end}</div></div>`;
const dash = '—';
const pad = n => String(n).padStart(2,'0');
const clock = ms => {const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes());};
const shortDate = ms => {const d=new Date(ms);return (d.getMonth()+1)+'/'+d.getDate();};
const showNum = (n,unit='',dec=0,sign=false) => n==null?dash:`${sign&&n>0?'+':''}${Number(n).toFixed(dec)}<small>${unit}</small>`;
const val = (n,unit='',dec=0) => n==null?dash:Number(n).toFixed(dec)+unit;
const weekdays = () => zh ? ['日','一','二','三','四','五','六'] : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const minutes = n => {
  if(!n) return dash;
  const h=Math.floor(n/60), m=Math.floor(n%60);
  return [h?h+t(' 小时','h'):'', m?m+t(' 分钟','m'):''].filter(Boolean).join(' ');
};
function why(reason) {
  const notes = {
    missing: ['尚未安装充电服务。安装后即可设置充电上限。','Install the charging service to set a limit.'],
    intel: ['Intel Mac 支持电池监测、趋势和提醒。充电需要 Apple 芯片。','Monitoring and alerts work on Intel. Charge control requires Apple silicon.'],
    denied: ['当前账户没有服务访问权限，请使用安装服务的管理员账户。','This account cannot reach the service. Check local administrator access.'],
    offline: ['充电服务未响应，请重试或在设置中移除后重新安装。','The charging service is offline. Retry or reinstall in Settings.'],
    version: ['检测到其他版本的 batt。此版本需要 batt 0.10.x。','A different batt version is installed. Voltide requires batt 0.10.x.'],
    unsupported: ['当前 Mac 或控制模式不支持此操作。','This Mac or control mode does not support this action.'],
    unavailable:['此操作需要接入电源、打开屏幕并结束冲突的任务。','Connect power, keep the lid open and end conflicting sessions.'],
    noControl:['请先在设置中连接充电服务。','Connect the charging service in Settings.'],
    busy:['请先结束临时充电、放电或校准任务。','End the active charge, discharge or calibration first.'],
    invalid:['请检查设置值。','Check your selection.'],
    connection:['充电服务连接中断。请刷新并检查当前状态。','Service connection lost. Refresh to check the current state.'],
    storage:['无法保存到本机，请检查存储空间和权限。','Cannot save locally. Check disk space and permissions.'],
    protocol:['无法读取充电服务状态，已暂停控制。','Invalid service reply. Controls are paused.'],
    unconfirmed:['未能确认新状态，请刷新核对。','Could not confirm the change. Refresh to verify.'],
    rejected:['服务未接受这次操作。请检查电源状态和硬件支持。','The service declined this action. Check power and hardware support.'],
    tooHot:['电池温度较高，降温后再试。','Allow the battery to cool before trying again.'],
    already:['当前电量已达到目标。','The battery has already reached this target.'],
    deniedNotify:['请在系统设置中允许 Voltide 发送通知。','Allow Voltide notifications in System Settings.'],
    login:['请将应用移入“应用程序”，并在登录项中允许启动。','Move Voltide to Applications and enable it in Login Items.'],
    cancelled:['已取消授权，充电服务未更改。','Authorization cancelled. The service was left unchanged.'],
    serviceExists:['检测到现有充电服务或配置。请先检查并移除冲突的安装。','An existing service or configuration conflicts with this installation.'],
    serviceUnavailable:['服务未能确认充电能力。请检查固件支持情况。','Charge control was not detected. Check this Mac’s firmware support.'],
    serviceDownload:['无法从 GitHub 下载充电服务。请检查网络后重试。','Could not download the service from GitHub. Check your connection and retry.'],
    serviceChecksum:['下载文件未通过完整性检查，已中止安装。','The service download failed integrity checks. Installation stopped.'],
    serviceStart:['macOS 无法加载后台服务。请检查系统登录项与后台活动。','macOS could not launch the service. Check Login Items and background activity.'],
    installFailed:['安装已取消或未成功。请检查网络、权限及其他限充服务。','Installation cancelled or failed. Check connectivity, permissions and other charge managers.'],
    conflict:['请先退出其他电池控制应用，再开始安装。','Quit other charge managers before installing.'],
    removeFailed:['未能移除服务。请先结束校准，再重试。','Could not remove the service. End calibration and retry.'],
    noBattery:['未检测到内置电池。','No internal battery detected.'],
    preview:['预览使用示例数据，不会修改 Mac。','This preview uses sample data and cannot change your Mac.'],
    exportFailed:['未能保存文件，请检查目标文件夹。','Could not write the file. Check your destination folder.']
  };
  return t(...(Object.hasOwn(notes,reason)?notes[reason]:notes.connection));
}
function describe(e) {
  const v=html(e.value);
  const texts={
    reminder:['已达到提醒电量 '+v+'%','Reminder level reached · '+v+'%'],
    reached:['已达到 '+v+'% 上限','Reached the '+v+'% limit'],low:['电量仅剩 '+v+'%','Low battery · '+v+'%'],
    full:['电池已充满','Fully charged'], hot:['电池温度达到 '+v+' °C','Battery temperature reached '+v+' °C'],
    limit:['充电上限已设为 '+v+'%','Limit set to '+v+'%'], sailing:['回充区间已设为 '+v+'%','Recharge gap set to '+v+'%'],
    connected:['已接入电源','Power connected'], unplugged:['已切换到电池供电','Running on battery'],
    once:['本次充电目标为 '+v+'%','Charging once to '+v+'%'], cancelOnce:['已取消临时充电','One-time charge cancelled'],
    discharging:['开始放电，目标 '+v+'%','Discharging to '+v+'%'], powerRestored:['已恢复适配器供电','Adapter power restored'],
    heatHold:['温控已将上限调至当前电量','Temperature hold started'], cooled:['已恢复原上限 '+v+'%','Restored '+v+'% limit'],
    scheduledLimit:['按计划将上限设为 '+v+'%','Scheduled limit set to '+v+'%'],
    scheduledTopUp:['已按计划开始临时充满','Scheduled top-up started'], skipped:['计划因状态冲突而跳过','Schedule skipped due to a conflict'],
    cal_start:['已开始校准','Calibration started'], cal_pause:['已暂停校准','Calibration paused'],
    cal_resume:['已继续校准','Calibration resumed'], cal_cancel:['已取消校准','Calibration cancelled']
  };
  return Object.hasOwn(texts,e.code)?t(...texts[e.code]):why(e.value);
}
function status() {
  const {b,c,drain,hold}=state;
  if(!b.present) return ['battery-warning',t('未检测到电池','No battery'),'dim'];
  if(c?.calibrating) return ['scan-heart',t('校准中','Calibrating'),''];
  if(hold&&c) return ['thermometer',t('温控暂停','Cooling down'),'amber'];
  if(drain&&c) return ['arrow-down',t('主动放电','Discharging'),'amber'];
  if(b.full || (b.percent===100 && b.plugged)) return ['battery-full',t('已充满','Full'),''];
  if(b.charging) return ['zap',t('正在充电','Charging'),''];
  if(b.plugged && b.watts < -0.05 && b.input>0) return ['plug-zap',t('混合供电','Hybrid power'),''];
  if(b.plugged) return ['plug-zap',t('电源供电','On power'),''];
  return ['battery',t('电池供电','On battery'),b.percent<=state.prefs.low?'amber':''];
}
function summary() {
  const {b,c,hold,drain}=state;
  if(!b.present) return why('noBattery');
  if((hold||drain)&&!c) return t('控制服务已断开，请检查供电状态','Service disconnected. Check power.');
  if(hold) return t('降至 '+(state.prefs.threshold-3)+' °C 后恢复 '+hold.prior+'% 上限','Resumes at '+(state.prefs.threshold-3)+' °C · '+hold.prior+'% limit');
  if(drain) return t('放电至 '+drain.target+'% 或 '+clock(drain.until)+' 停止','Until '+drain.target+'% or '+clock(drain.until));
  if(c?.calibrating) return phaseName(c.calibration.phase);
  if(c?.once) return t('本次充至 '+c.once+'%，完成后恢复上限','Charging once to '+c.once+'%');
  if(c?.systemTopUp) return t('macOS 正在临时充满电池','macOS is temporarily charging to full');
  if(c?.pending) return t('已设为 '+c.limit+'%，等待 macOS 应用上限','Waiting for macOS to apply the '+c.limit+'% limit');
  if(c?.adapterUntil) return t('适配器暂停至 '+clock(c.adapterUntil),'Adapter paused until '+clock(c.adapterUntil));
  if(c?.disabledUntil) return t('限充暂停至 '+clock(c.disabledUntil),'Limit paused until '+clock(c.disabledUntil));
  if(!b.plugged && !b.charging) return b.minutes?t('预计可用 '+minutes(b.minutes),minutes(b.minutes)+' remaining'):t('正在使用内置电池','Using the internal battery');
  if(b.full) return t('电池已充满，正在使用电源适配器','Fully charged · Using the adapter');
  if(c && c.limit<100 && b.percent>=c.limit && !b.charging) return t('已达到 '+c.limit+'% 的充电上限','At the '+c.limit+'% charge limit');
  if(b.charging && c && c.limit<100 && b.percent<c.limit) {
    const estimate = b.current>100 && b.capacity ? Math.round((c.limit-b.percent)*.6*b.capacity/b.current) : 0;
    if(estimate>0 && estimate<300) return t('预计 '+minutes(estimate)+'后充至 '+c.limit+'%', 'About '+minutes(estimate)+' to '+c.limit+'%');
    return t('已接入电源，充电上限 '+c.limit+'%','Connected · Limit '+c.limit+'%');
  }
  if(b.charging && b.minutes) return t('预计 '+minutes(b.minutes)+'后充满',minutes(b.minutes)+' to full');
  return t('已接入电源适配器','Power adapter connected');
}
function phaseName(key) {
  const phases={
    Idle:['等待开始','Ready'],DischargeToThreshold:['放电至校准阈值','Discharging to threshold'],
    ChargeToFull:['充至 100%','Charging to 100%'],HoldAfterFull:['保持满电','Holding at 100%'],
    DischargeAfterHold:['放电至原上限','Returning to your limit'],RestoreAndFinish:['正在恢复设置','Restoring settings'],
    Error:['校准出现错误','Calibration error']
  };
  return t(...(Object.hasOwn(phases,key)?phases[key]:phases.Error));
}
