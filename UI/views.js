'use strict';
function connected() {return state.c && state.b.present;}
function free() {return connected() && !state.hold && !state.drain && !state.c.calibrating && state.c.adapterOn!==false;}
const sourceName=()=>state.service==='managed'?t('由 Voltide 管理','Managed'):t('外部服务','External');
const modeName=m=>({legacy:t('直接控制','Direct'),native:t('系统控制','Native'),adapter:t('适配器控制','Adapter'),firmware:t('固件控制','Firmware')}[m]||dash);
function header() {
  const tab=k=>`<button class="navitem" ${attr('go',k)} ${view===k?'aria-current="page"':''} title="⌘${Object.keys(pages).indexOf(k)+1}">${t(...pages[k].slice(1))}</button>`;
  return `<header>
    <nav aria-label="${t('主导航','Navigation')}">${Object.keys(pages).slice(0,5).map(tab).join('')}</nav>
    <div class="globalTools">${tool('refresh',t('刷新','Refresh'),'refresh-cw')}
      ${tool('log',t('活动记录','Activity'),'history')}
      ${tool('go',t('设置','Settings'),'settings','settings',view==='settings'?'selected':'')}</div>
    <h1 class="srOnly">${t(...pages[view].slice(1))}</h1>
  </header>`;
}
function connectionButton() {
  const {b,c}=state;
  const kind = !b.present?t('没有电池','No battery'):c?c.systemTopUp?t('系统临时满充','macOS top-up'):c.pending?t('等待系统生效','Limit pending'):(c.limit<100?t('充电管理已开启','Limit active'):t('服务已连接','Connected')):t('仅监测','Monitor only');
  return `<button class="connection" ${attr('go','settings')} title="${html(connected()?c.version+'  '+modeName(c.mode):why(state.connection))}">${kind}${icon('chevron-right',13)}</button>`;
}
function quickButton(act,label,sign=null,value=null,disabled=false) {
  const mark=sign?`<svg aria-hidden="true" viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10" cy="10" r="8.7"/><path d="M6.3 10h7.4${sign==='plus'?'M10 6.3v7.4':''}"/></svg>`:'';
  return `<button class="quickButton" ${attr(act,value)} ${disabled?'disabled':''}>${label}${mark}</button>`;
}
function actions() {
  const {c,b,drain,hold}=state;
  if(!b.present) return quickButton('refresh',t('重新检测','Check again'));
  if(!c) {
    const alerts=quickButton(panel?'window':'alerts',t('电量提醒','Alerts'),null,'settings');
    if(!panel) return alerts;
    return alerts + (state.service==='missing'?quickButton('window',t('开启限充','Set up limit'),null,'settings'):quickButton('window',t('电池数据','Battery data'),null,'health'));
  }
  if(c.calibrating) return quickButton(panel?'window':'go',t('查看校准进度','Calibration'),null,'calibrate');
  if(hold) return quickButton(panel?'window':'go',t('查看温控','Heat protection'),null,'control');
  if(drain||c.adapterOn===false||c.adapterUntil) return quickButton('stopDrain',t('恢复供电','Restore power'));
  if(c.systemTopUp&&!c.once) return quickButton('batterySettings',t('系统电池设置','Battery settings'));
  if(c.once) return quickButton('once',t('取消临时充电','Cancel top-up'),null,'cancel');
  const topUp=quickButton('once',t('充满一次','Top Up'),'plus','full',!b.plugged||b.full||b.percent>=100||!!c.disabledUntil||c.limit===100);
  const lower=c.adapterOn===true?quickButton('askDrain',t(panel?'放电':'主动放电','Discharge'),'minus',null,
    !b.plugged||b.percent<=20||b.lidClosed||c.unsafeSleep||!!c.disabledUntil):
    quickButton(panel?'window':'go',t('充电设置','Charging'),null,'control');
  return lower+topUp;
}
function levelMeter() {
  const {c,b}=state;
  const available=connected() && free() && targets().length>1;
  const fill=(!b.present?'off':b.plugged?b.charging||channelType(b)==='merge'?'charge':'hold':'battery');
  const readout=b.present?b.percent+'%':'—';
  const desc=status()[1]+' '+readout;
  return `<div class="levelMeter ${fill}" title="${html(desc+(available?'  '+t('拖动竖线调整上限','Drag to set the limit'):''))}" style="--pct:${b.present?b.percent:0}%;--limit:${c?c.limit:100}%">
    <div class="levelTrack" role="meter" aria-label="${html(status()[1])}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${b.present?b.percent:0}" aria-valuetext="${html(desc)}">
      <div class="levelFill"><div class="levelSymbol">${meterMark(b)}${panel?`<span class="percent">${readout}</span>`:''}</div></div>
      ${panel&&(!b.present||b.percent<23)?`<span class="outsideLevel">${readout}</span>`:''}
    </div>
    ${connected()?`<span class="limitMark"></span>
      <input id="meterLimit" aria-label="${t('充电上限','Charge limit')}" aria-valuetext="${c.limit}%" type="range" min="0" max="100" step="1" value="${c.limit}" ${available?'':'disabled'}>`:''}
  </div>`;
}
function limitPill(){
  if(!connected()) return `<span class="limitChip monitor">${t('仅监测','Monitoring')}</span>`;
  return `<button class="limitChip" ${attr('pick')} aria-haspopup="dialog" ${free()?'':'disabled'}><b>${t(panel?'上限':'充电上限','Limit')}</b><output for="meterLimit" class="limitValue">${state.c.limit}%</output>${panel?'':icon('chevron-down',13)}</button>`;
}
function overview(){
  const {b,c,host}=state;
  const name=host.device==='Mac'&&b.present?'MacBook':host.device;
  const setup=state.service==='missing'&&b.present;
  const [ico,caption,kind]=status();
  const cells=[
    [t('电池电压','Battery voltage'),liveValue('voltage')],
    [t('电池电流','Battery current'),liveValue('current')],
    [t('电池温度','Temperature'),val(b.temperature,' °C',1)],
    [t('电池健康','Health'),val(b.health,'%')]
  ];
  return `<div class="dashboard">
    <div class="statusLine">
      <div class="percent">${b.present?b.percent+'%':dash}</div>
      <div class="nowState"><strong class="state ${kind}">${caption}</strong>
        <div class="summary">${summary()}</div></div>
      <div class="actions">${actions()}</div>
    </div>
    <div class="batterySet">
      ${levelMeter()}
      <div class="meterFoot">
        ${connected()?limitPill():`<span>${b.present?t('电量提醒','Alerts')+' '+(state.prefs.notifications?state.prefs.reminder+'%':t('已关闭','off')):t('未连接电池','Battery unavailable')}</span>`}
        <div class="stretch"></div>
        ${setup?button('install',t('安装充电服务','Install charging service'),null,'quiet setup'):
         c?.delta!=null&&c.limit<100?`<button class="recharge" ${attr('go','control')}>${t('低于 ','Recharge below ')}${c.limit-Math.max(c.delta,c.mode==='adapter'?5:0)}%${t(' 回充','')}${icon('chevron-right',13)}</button>`:
         button('go',t('充电设置','Battery settings'),'chevron-right','quiet reverse','control')}
      </div>
    </div>
    <div class="homeDiagram">${flowBox()}</div>
    <button class="factsLine" ${attr('go','health')} aria-label="${t('查看电池数据','Battery details')}">
      ${cells.map(([name,v])=>`<span class="stat"><span>${name}</span><strong>${v}</strong></span>`).join('')}
    </button>
    <div class="deviceInfo">
      <span>${html(name)}${host.chip?'  '+html(host.chip):''}</span><div class="stretch"></div>${connectionButton()}
    </div>
  </div>`;
}
function menu() {
  return `<main class="menuPanel">
    <div class="menuTop">${limitPill()}<div class="stretch"></div>${actions()}
      <button class="gridButton" ${attr('window','overview')} title="${t('打开 Voltide','Open Voltide')}" aria-label="${t('打开 Voltide','Open Voltide')}">
        <svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <rect x="1.6" y="1.6" width="6.7" height="6.7" rx="2.1"/><rect x="11.7" y="1.6" width="6.7" height="6.7" rx="2.1"/><rect x="1.6" y="11.7" width="6.7" height="6.7" rx="2.1"/><circle cx="15.05" cy="15.05" r="3.4"/>
        </svg></button>
    </div>
    ${levelMeter()}
    ${flowBox(true)}
  </main>`;
}
function targets() {
  const c=state.c;
  if(!c) return [];
  const min=Math.max(30,(c.delta||0)+11);
  return c.limits.length?[...new Set([...c.limits,100])].filter(n=>n>=min).sort((a,b)=>a-b)
    :Array.from({length:101-min},(_,i)=>min+i);
}
function slider() {
  const c=state.c, values=targets(), v=c.limit;
  const idx=Math.max(0,values.indexOf(v)), inactive=!free()||values.length<2;
  const common=[60,70,80,90,100].filter(n=>values.includes(n));
  const choices=values.length<=5?values:common.length>=4?common:
    Array.from({length:5},(_,i)=>values[Math.round((values.length-1)*i/4)]);
  return `<div class="sliderWrap">
    <input id="limit" type="range" min="0" max="${Math.max(1,values.length-1)}" step="1" value="${idx}" aria-label="${t('充电上限','Charge limit')}" aria-valuetext="${v}%" style="--fill:${idx*100/Math.max(values.length-1,1)}%" ${inactive?'disabled':''}>
    <div class="presets">${choices.map(n=>`<button ${attr('limit',n)} aria-pressed="${n===v}" ${inactive?'disabled':''}>${n}%</button>`).join('')}</div></div>`;
}
function setupCard() {
  const installable=state.service==='missing'&&state.b.present;
  const action=panel?'window':(installable?'install':'go');
  return `<section class="card setup">${caption(t('充电管理','Charge control'),'sliders-horizontal')}
    <p>${state.b.present?why(state.connection):why('noBattery')}</p>
    <div class="actions">${button(action,installable?t('安装充电服务','Install service'):t('查看设置','Settings'),installable?'download':'settings','primary','settings')}
    ${button('batterySettings',t('系统电池设置','System settings'),'external-link','subtle')}</div></section>`;
}
function limitCard() {
  if(!connected())return setupCard();
  const c=state.c;
  return `<section class="card limit">${caption(t('充电上限','Charge limit'),null,`<output for="limit" class="limitValue">${c.limit}<small>%</small></output>`)}
    ${slider()}
    <div class="inlineFoot">${t('设为 100% 可取消限充','Set 100% to release the limit')}<div class="stretch"></div>
    ${button('once',t('立即充至上限','Charge to limit'),'arrow-up','subtle','limit',!free()||!state.b.plugged||c.mode==='native'||c.limit===100||!!c.once||state.b.percent>=c.limit)}</div>
  </section>`;
}
function charging() {
  const {c,b,prefs:p}=state;
  if(!connected()) return serviceInfo()+alertSettings();
  const canHeat=c.mode==='legacy'&&b.temperature!=null;
  const gap = c.mode==='adapter'?Math.max(5,c.delta):c.delta;
  const sails = t('航行模式','Sailing mode');
  const bandText=c.limit===100?t('请先设置低于 100% 的上限。','Set a limit below 100% first.'):gap==null?t('系统会决定何时恢复充电。','macOS decides when to start charging again.'):
    t('达到上限后，电量低于 '+(c.limit-gap)+'% 才会回充。','After reaching the cap, recharge below '+(c.limit-gap)+'%.');
  const bandOptions=Array.from({length:20},(_,i)=>i+1).filter(v=>v>=(c.mode==='adapter'?5:1)&&v<=c.limit-11).map(v=>[v,'−'+v+'%']);
  const sailingControl=gap==null?dash:
    (c.mode==='adapter'||gap>1?select('delta',gap,bandOptions,sails,!free()||c.limit===100):'')+
    (c.mode==='adapter'?'':toggle('sailing',sails,c.limit<100&&gap>1,!free()||c.limit===100));
  const heatLabel=t('高温暂停','Heat protection');
  const extra=c.led!==null||c.sleep;
  return `<div class="duo controlTop">${limitCard()}
    <section class="card quick">${caption(t('快捷操作','Quick actions'),'zap')}
      <p>${summary()}</p><div class="actions">${actions()}</div></section></div>
    <section class="card rows">${caption(t('电池保护','Battery protection'))}
      ${row('waves',sails,bandText,sailingControl)}
      ${row('thermometer-sun',heatLabel,canHeat?t('温度达到阈值时暂停充电，降低 3 °C 后恢复。请保持应用运行。','Pause at the threshold and resume 3 °C below it. Keep Voltide running.'):
        t('当前硬件或控制模式不支持自动暂停。','Automatic pausing is unavailable in this mode.'),
        toggle('heat',heatLabel,p.heat,!p.heat&&!canHeat),'orange')}
      ${p.heat&&canHeat?row('gauge',t('温度阈值','Pause at'),t('临时充满可能会被取消，校准时不介入。','A hold can end a one-time charge. Inactive during calibration.'),select('threshold',p.threshold,Array.from({length:14},(_,i)=>[i+32,(i+32)+' °C']),heatLabel)):''}
    </section>
    ${extra?`<section class="card rows">${caption(t('适配器与睡眠','Adapter & sleep'))}
      ${c.led?row('lightbulb',t('MagSafe 指示灯','MagSafe light'),t('跟随充电状态或交给系统控制。','Match charge status or let macOS decide.'),select('led',c.led,[['disabled',t('跟随系统','System')],['enabled',t('同步充电状态','Sync with charge')],['always-off',t('始终关闭','Always off')]],'MagSafe')):''}
      ${c.sleep?row('moon',t('睡眠前暂停充电','Pause before sleep'),t('限充开启时，在 Mac 进入睡眠前暂停充电。','Stops charging before sleep when a limit is active.'),toggle('beforeSleep',t('睡眠前暂停充电','Pause before sleep'),c.beforeSleep)):''}
      ${c.sleep?row('monitor',t('充电时防止闲置睡眠','Prevent idle sleep'),t('只在充电期间生效，不会阻止手动睡眠。','Only while charging. Manual sleep still works.'),toggle('idle',t('防止闲置睡眠','Prevent idle sleep'),c.idle)):''}
    </section>`:''}
    <p class="footnote">${icon('info',15)}${t('请勿同时使用多款限充软件。固件和系统控制模式可能在接电时主动降至上限。','Use one charge manager at a time. Firmware and native modes may discharge toward the cap while plugged in.')}</p>`;
}
function health() {
  const {b}=state;
  const facts=[
    [t('设计容量','Design capacity'),val(b.design,' mAh')],
    [t('满充容量','Full capacity'),val(b.capacity,' mAh')],
    [t('剩余容量','Current capacity'),val(b.remaining,' mAh')],
    [t('循环次数','Cycle count'),val(b.cycles,t(' 次',''))],
    [t('电池温度','Temperature'),val(b.temperature,' °C',1)],
    [t('电池电压','Voltage'),liveValue('voltage')],
    [t('电池电流','Current'),liveValue('current')],
    [t('电池功率','Battery power'),liveValue('watts')],
    [t('系统功耗','System load'),liveValue('load')],
    [t('适配器电压','Adapter voltage'),liveValue('inputVoltage')],
    [t('额定功率','Adapter rating'),val(b.adapter,' W')],
    [t('输入功率','Input power'),liveValue('input')]
  ];
  return chart(true)+`<section class="card rows">${caption(t('电池详情','Battery details'),'activity',
    button('export',t('导出 CSV','Export CSV'),'download','subtle',null,!state.history.length))}
    <div class="facts"><div class="healthRing" style="--health:${b.health||0}%"><div><b>${val(b.health,'%')}</b><span>${t('估算健康度','Est. health')}</span></div></div>
    <dl>${facts.map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl></div>
    <p class="note">${t('健康度为估算值。电池功率为正表示充入，为负表示放出。≈ 表示系统功耗为估算值。','Health is estimated. Battery watts are positive when charging and negative when discharging. ≈ marks estimated system power.')}</p>
  </section>`;
}
function scheduleDays(days) {
  if(days===127)return t('每天','Every day');
  if(days===62)return t('工作日','Weekdays');
  if(days===65)return t('周末','Weekends');
  return (zh?'周':'')+[1,2,3,4,5,6,0].filter(i=>days&(1<<i)).map(i=>weekdays()[i]).join(zh?'、':', ');
}
const atTime = n=>pad(Math.floor(n/60))+':'+pad(n%60);
function tasks() {
  const rules=state.prefs.schedules;
  const newBtn=button('editRule',t('新建计划','New schedule'),'plus','primary',null,!connected()||rules.length>=8);
  const intro=`<section class="card rows">${caption(t('每周重复','Weekly schedules'),'calendar-clock',rules.length?newBtn:'')}
    ${rules.length?rules.slice().sort((a,b)=>a.minute-b.minute).map(r=>`<div class="schedule">
    <time>${atTime(r.minute)}</time><div class="rowText"><h3>${r.limit==='full'?t('临时充满一次','Top up once'):t('上限设为 ','Charge limit · ')+r.limit+'%'}</h3><p>${scheduleDays(r.days)}</p></div>
    ${tool('editRule',t('编辑计划','Edit schedule'),'pencil-line',r.id)}
    ${tool('deleteRule',t('删除计划','Delete schedule'),'trash-2',r.id)}
    <button class="switch" role="switch" aria-label="${t('开启计划','Enable schedule')} ${atTime(r.minute)}" aria-checked="${r.enabled}" ${attr('flipRule',r.id)} ${!connected()&&!r.enabled?'disabled':''}><span></span></button></div>`).join(''):
    `<div class="emptyTasks"><div class="calendarArt">${icon('calendar-clock',40)}</div><h2>${t('还没有计划','No schedules')}</h2><p>${t('选择时间和重复日期，自动充满或调整上限。','Set a time and days to top up or change the limit.')}</p>${newBtn}</div>`}
    </section>`;
  return (connected()?'':setupCard())+intro+`<section class="card rows">
    ${row('clock-3',t('按 Mac 本地时间执行','Runs on local time'),t('请保持 Voltide 运行。唤醒时，已错过 5 分钟或更久的计划会跳过。','Keep Voltide running. Schedules missed by five minutes or more are skipped.'),'')}
    ${row('shield-check',t('与其他操作冲突时','When actions overlap'),t('放电、校准、温控暂停和临时充电期间不改动上限。临时满充需要接入电源。','Schedules pause during discharge, calibration, thermal holds or a one-time charge. Top-ups require power.'),'')}
    </section>`;
}
function calibration() {
  const {c,b}=state, cal=c?.calibration;
  if(!connected()) return serviceInfo()+`<p class="footnote">${icon('info',15)}${t('电池校准需要连接支持校准的充电服务。','Calibration requires a compatible charging service.')}</p>`;
  const phases=['DischargeToThreshold','ChargeToFull','HoldAfterFull','DischargeAfterHold','RestoreAndFinish'];
  const idx=phases.indexOf(cal?.phase);
  let controls='';
  if(c.calibrating) controls=button('cal',cal.paused?t('继续','Resume'):t('暂停','Pause'),cal.paused?'play':'pause','primary',cal.paused?'resume':'pause',!cal.canPause&&!cal.paused)+
      button('cal',t('取消校准','Cancel'),'x','outline','cancel',!cal.canCancel);
  else controls=button('cal',t('开始校准','Start calibration'),'play','primary','start',
    !cal||!free()||!b.plugged||b.lidClosed||!!c.once||c.systemTopUp||!!c.adapterUntil||!!c.disabledUntil||c.unsafeSleep);
  const label=!cal?t('此机型不支持校准','Calibration unavailable'):cal.paused?t('校准已暂停','Paused'):phaseName(cal.phase);
  return `<section class="card calibration">
    <div class="calIntro"><div class="healthRing" style="--health:${b.percent}%"><div><b>${b.percent}%</b><span>${t('当前电量','Now')}</span></div></div>
    <div><h2>${label}</h2><p>${cal?.remaining>0?minutes(Math.ceil(cal.remaining/60)):
      t('校准帮助电量计重新估算剩余电量，无法恢复电池的物理容量。','Calibration can improve the charge estimate. It cannot restore lost capacity.')}</p><div class="actions">${controls}</div></div></div>
    </section>
    <section class="card rows">${caption(t('校准流程','Calibration cycle'),'scan-heart')}
    <ol class="steps">${phases.map((key,i)=>`<li class="${i===idx?'current':i<idx?'done':''}"><span>${i<idx?icon('check',14):i+1}</span>${phaseName(key)}</li>`).join('')}</ol></section>
    <p class="footnote warning">${icon('triangle-alert',17)}${t('实验性功能。请接入电源、保持开盖，并预留数小时。期间系统会阻止闲置睡眠，额外循环会产生损耗。','Experimental. Stay plugged in with the lid open for several hours. Idle sleep is inhibited and the extra battery cycle causes wear.')}</p>`;
}
function serviceInfo() {
  const {c,b,service,connection}=state;
  const message=connected()?'batt '+html(c.version)+'  '+modeName(c.mode)+' ('+sourceName()+')':b.present?why(connection):why('noBattery');
  const managed=service==='managed'||service==='offline'||state.host.installed;
  const right = managed ? button('uninstall',t('移除服务','Remove'),'trash-2','danger quiet',null,!!c?.calibrating):
    service==='missing'&&b.present?button('install',t('安装服务','Install'),'download','primary'):
      button('refresh',t('重新检测','Check again'),'refresh-cw','outline');
  return `<section class="card rows">${caption(t('充电服务','Charging service'))}
    ${row('shield-check',connected()?t('控制已连接','Connected'):t('仅监测模式','Monitor only'),message,right)}
    ${row('battery',t('系统电池设置','macOS battery settings'),t('检查系统的充电优化与上限设置，避免多个控制器互相干扰。','Review macOS charging options to avoid conflicting limits.'),tool('batterySettings',t('打开电池设置','Open Battery settings'),'external-link'))}
  </section>`;
}
function alertSettings() {
  const p=state.prefs,alerts=t('电池提醒','Battery alerts'),reminder=t('充电提醒','Charge reminder');
  return `<section class="card rows" id="alerts">${caption(t('通知','Notifications'))}
    ${row('bell',alerts,connected()?t('达到上限、温度偏高或计划执行时提醒。','Get notified about limits, high temperature and schedules.'):
      t('在充电、低电量或温度偏高时提醒。','Get charge, low battery and temperature alerts.'),toggle('notifications',alerts,p.notifications))}
    ${p.notifications&&!connected()?row('bell-ring',reminder,t('达到设定电量时发送通知，充电会继续。','Sends a notification at this level. Charging continues.'),
      select('reminder',p.reminder,Array.from({length:10},(_,i)=>[i*5+50,(i*5+50)+'%']),reminder)):''}
    ${p.notifications?row('battery-low',t('低电量提醒','Low battery'),'',select('low',p.low,[10,15,20,25,30,35,40].map(v=>[v,v+'%']),t('低电量提醒','Low battery'))):''}
  </section>`;
}
function settings() {
  const {host,prefs:p}=state;
  const lang=t('语言','Language'), launch=t('登录时启动','Launch at login');
  const hist=t('保存趋势数据','Save battery history');
  return meterPreferences()+serviceInfo()+`<section class="card rows">${caption(t('通用','General'))}
    ${row('sun',t('外观','Appearance'),'',seg('appearance',p.appearance,[['auto',t('跟随系统','Auto')],['light',t('浅色','Light')],['dark',t('深色','Dark')]],t('外观','Appearance')))}
    ${row('panels-top-left',lang,'',select('language',p.language,[['auto',t('跟随系统','System')],['zh','简体中文'],['en','English']],lang))}
    ${row('rocket',launch,host.loginPending?t('请在系统登录项中确认','Approve in Login Items'):'',toggle('login',launch,host.login))}
  </section>${alertSettings()}<section class="card rows">${caption(t('本地数据','Local data'))}
    ${row('database',hist,t('每 5 分钟采样一次，仅在本机保存最近 7 天。','Sample every five minutes. Keep seven days on this Mac.'),toggle('record',hist,p.record))}
    ${row('trash-2',t('数据管理','Manage data'),t('包含电池读数和最近 60 条活动。','Includes battery readings and the last 60 events.'),button('export',t('导出 CSV','Export CSV'),'download','outline',null,!state.history.length)+button('erase',t('清除','Clear'),null,'danger quiet'))}
  </section><div class="about"><span>Voltide ${html(host.version)} · ${html(host.os)}</span><div class="stretch"></div>${button('repo','GitHub','external-link','quiet')}${button('quit',t('退出 Voltide','Quit Voltide'),'power','quiet')}</div>`;
}

function meterPreferences() {
  const {prefs:p}=state, style=t('显示内容','Show');
  const numeric=!['both','icon','percent'].includes(p.statusStyle);
  const modes=[
    ['live',t('电池电压和系统功耗','Battery volts and system watts')],
    ['battery',t('电池电压和充放电功率','Battery volts and watts')],
    ['adapter',t('适配器电压和输入功率','Adapter volts and watts')],
    ['voltage',t('电池电压','Battery voltage')],['load',t('系统功耗','System power')],
    ['power',t('电池充放电功率','Battery power')],['input',t('适配器输入功率','Adapter power')],
    ['both',t('图标和电量','Battery icon and level')],['icon',t('仅图标','Icon only')],['percent',t('仅电量','Level only')]];
  const speed=t('刷新间隔','Update interval'),level=t('同时显示电量','Include battery level');
  return `<section class="rows meterPrefs">${caption(t('菜单栏','Menu bar'),null,`<span class="statusSample">${toolbarValue()}</span>`)}
    ${row('',style,'',select('statusStyle',p.statusStyle,modes,style))}
    ${numeric?row('',level,'',toggle('showLevel',level,p.showLevel)):''}
    ${row('',speed,t('读数来自系统。≈ 表示估算值，— 表示暂时无法读取。','The sensor may update more slowly. ≈ is estimated and — is unavailable.'),
      seg('meterInterval',p.meterInterval,[1,2,5].map(n=>[n,n+t(' 秒','s')]),speed))}
  </section>`;
}
