'use strict';
function connected() {return state.c && state.b.present;}
function free() {return connected() && !state.hold && !state.drain && !state.c.calibrating && state.c.adapterOn!==false;}
const sourceName=()=>state.service==='managed'?t('内置安装','Managed'):t('外部服务','External');
const modeName=m=>({legacy:t('直接控制','Direct'),native:t('系统控制','Native'),adapter:t('适配器控制','Adapter'),firmware:t('固件控制','Firmware')}[m]||dash);
function sidebar() {
  const {host,b}=state;
  const model=host.device==='Mac'&&b.present?'MacBook':host.device;
  const nav = k=>`<button class="navitem" ${attr('go',k)} ${view===k?'aria-current="page"':''} title="⌘${k==='settings'?',':Object.keys(pages).indexOf(k)+1}">${icon(pages[k][0],18)}${t(...pages[k].slice(1))}</button>`;
  return `<aside>
    <div class="brand"><img src="mark.svg" alt="">Voltide</div>
    <nav aria-label="${t('主导航','Main')}">${Object.keys(pages).slice(0,5).map(nav).join('')}</nav>
    <div class="stretch"></div>
    <div class="device">
      <div class="computer" aria-hidden="true"><div class="screen"></div><div class="base"></div></div>
      <div><b>${html(model)}</b><span>${html(host.chip||host.model||host.os)}</span></div>
    </div>
    <div class="navFoot">${nav('settings')}</div>
  </aside>`;
}
function header() {
  const {b,c,host}=state;
  const kind = !b.present?t('没有电池','No battery'):c?c.systemTopUp?t('系统临时满充','macOS top-up'):c.pending?t('等待系统生效','Limit pending'):(c.limit<100?t('充电管理已开启','Limit active'):t('服务已连接','Connected')):t('仅监测','Monitor only');
  const badge=`<button class="connection ${connected()?'ready':''}" ${attr('go','settings')} title="${html(connected()?c.version+' · '+modeName(c.mode):why(state.connection))}"><i></i>${kind}</button>`;
  return `<header><h1>${t(...pages[view].slice(1))}</h1><div class="stretch"></div>
    ${host.preview?`<span class="demo">${t('预览','Preview')}</span>`:''}
    ${badge}<div class="vline"></div>
    ${tool('refresh',t('刷新','Refresh')+' · '+clock(state.now),'refresh-cw',null,'refresh')}
    ${tool('theme',dark?t('切换到浅色','Use light theme'):t('切换到深色','Use dark theme'),dark?'sun':'moon')}
    ${tool('log',t('活动记录','Activity log'),'bell',null,'notify')}
  </header>`;
}
function actions() {
  const {c,b,drain,hold}=state;
  if(!b.present) return button('refresh',t('重新检测','Check again'),'refresh-cw','primary');
  if(!c) return button(panel?'window':'alerts',t('设置电量提醒','Battery alerts'),'bell-ring','primary','settings');
  if(c.calibrating) return button(panel?'window':'go',t('查看校准进度','View calibration'),'scan-heart','primary','calibrate');
  if(hold) return button(panel?'window':'go',t('查看温控','Heat protection'),'thermometer','primary','control');
  if(drain||c.adapterOn===false||c.adapterUntil) return button('stopDrain',t('恢复供电','Restore power'),'plug-zap','primary');
  if(c.systemTopUp && !c.once) return button('batterySettings',t('系统电池设置','Battery settings'),'external-link','primary');
  if(c.once) return button('once',t('取消临时充电','Cancel charge'),'x','glass','cancel');
  const startable = b.plugged && !b.full && b.percent<100 && !c.disabledUntil;
  const topUp=button('once',t('充满一次','Top up'),'zap','primary','full',!startable||c.limit===100);
  const lower= c.adapterOn===true?button('askDrain',t('主动放电','Discharge'),'arrow-down','glass',null,!b.plugged||b.percent<=20||b.lidClosed||c.unsafeSleep):
    button(panel?'window':'go',t('充电控制','Charging'),'sliders-horizontal','glass','control');
  return topUp+lower;
}
function hero() {
  const {b}=state;
  const [ico,caption,kind]=status();
  return `<section class="hero"><div class="readout"><div class="percent">${b.present?b.percent:dash}<span>%</span></div>
    <span class="state ${kind}">${icon(ico,15)}${caption}</span></div>
    <div class="summary">${summary()}</div><div class="actions">${actions()}</div></section>`;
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
function limitCard(overview=true) {
  if(!connected()) return setupCard();
  const c=state.c;
  const enable=c.delta!=null && c.limit<100;
  const band=c.delta==null||c.limit===100?'':(c.limit-Math.max(c.delta,c.mode==='adapter'?5:0))+' – '+c.limit+'%';
  const head=caption(t('充电上限','Charge limit'),'battery-charging',`<output for="limit" class="limitValue">${c.limit}<small>%</small></output>`);
  let foot='';
  if(overview && !panel){
    const title=t('航行模式','Sailing mode');
    foot=`<div class="limitFoot">${icon('waves',17)}<button ${attr('go','control')}>${title}</button><span>${enable?band:t('不可用','Unavailable')}</span><div class="stretch"></div>${toggle('sailing',title,enable&&c.delta>1,!free()||!enable||c.mode==='adapter')}</div>`;
  } else if(!panel) {
    foot=`<div class="inlineFoot">${t('设为 100% 可取消限充','Set 100% to release the limit')}<div class="stretch"></div>${button('once',t('立即充至上限','Charge to limit'),'arrow-up','subtle','limit',!free()||!state.b.plugged||c.mode==='native'||c.limit===100||!!c.once||state.b.percent>=c.limit)}</div>`;
  }
  return `<section class="card limit">${head}${slider()}${foot}</section>`;
}
function statsCard() {
  const {b}=state;
  const items=[
    ['heart-pulse',t('电池健康','Health'),showNum(b.health,'%'),'green'],
    ['thermometer',t('电池温度','Temperature'),showNum(b.temperature,'°C',1),'orange'],
    ['repeat-2',t('循环次数','Cycles'),showNum(b.cycles,t('次','')),'blue'],
    ['zap',t('电池功率','Battery power'),showNum(b.watts,'W',1,true),'violet']
  ];
  return `<section class="card stats">${items.map(([ico,name,value,cls])=>
    `<button class="stat ${cls}" ${attr('go','health')}><span class="statName">${icon(ico,16)}${name}</span><strong>${value}</strong></button>`).join('')}</section>`;
}
function overview(){
  return `<div class="dashboard">${hero()}<div class="duo">${limitCard()}${statsCard()}</div>${chart()}</div>`;
}
function charging() {
  const {c,b,prefs:p}=state;
  if(!connected()) return hero()+serviceInfo()+alertSettings();
  const canHeat=c.mode==='legacy'&&b.temperature!=null;
  const gap = c.mode==='adapter'?Math.max(5,c.delta):c.delta;
  const sails = t('航行模式','Sailing mode');
  const bandText=c.limit===100?t('请先设置低于 100% 的上限。','Set a limit below 100% first.'):gap==null?t('系统会决定何时恢复充电。','macOS decides when to start charging again.'):
    t('达到上限后，电量低于 '+(c.limit-gap)+'% 才会回充。','After reaching the cap, recharge below '+(c.limit-gap)+'%.');
  const bandOptions=Array.from({length:20},(_,i)=>i+1).filter(v=>v>=(c.mode==='adapter'?5:1)&&v<=c.limit-11).map(v=>[v,'−'+v+'%']);
  const heatLabel=t('高温暂停','Heat protection');
  const extra=c.led!==null||c.sleep;
  return `<div class="duo controlTop">${limitCard(false)}
    <section class="card quick">${caption(t('快捷操作','Quick actions'),'zap')}
      <p>${summary()}</p><div class="actions">${actions()}</div></section></div>
    <section class="card rows">${caption(t('电池保护','Battery protection'))}
      ${row('waves',sails,bandText,gap==null?dash:select('delta',gap,bandOptions,sails,!free()||c.limit===100))}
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
function powerFlow() {
  const {b}=state;
  if(!b.present) return '';
  const section=(ico,title,value,color)=>`<div class="flowNode ${color}"><div class="tint">${icon(ico,21)}</div>
    <div><span>${title}</span><strong>${showNum(value,'W',1)}</strong></div></div>`;
  const path=(value)=>`<div aria-hidden="true" class="flowLine ${value>0?'toRight':value<0?'toLeft':'idle'}">${value?icon('arrow-right',16):''}</div>`;
  const load=b.estimatedLoad?t('系统功耗（估算）','System (est.)'):t('系统功耗','System load');
  const note=b.watts==null||b.watts===0?t('电池功率','Battery'):b.watts>0?t('电池充入','Charging'):t('电池放出','Discharging');
  return `<section class="card energy">${caption(t('实时功率','Power flow'),'zap',`<span class="flowTime">${clock(state.now)}</span>`)}
    <div class="flow">${section('plug-zap',b.plugged?t('适配器输入','Power in'):t('未接电源','Unplugged'),b.input,'blue')}
      ${path(b.input)}${section('laptop',load,b.load,'violet')}${path(b.watts)}
      ${section(b.watts>0?'battery-charging':'battery',note,b.watts==null?null:Math.abs(b.watts),'green')}</div></section>`;
}
function health() {
  const {b}=state;
  const facts=[
    [t('设计容量','Design capacity'),val(b.design,' mAh')],
    [t('满充容量','Full capacity'),val(b.capacity,' mAh')],
    [t('剩余容量','Current capacity'),val(b.remaining,' mAh')],
    [t('循环次数','Cycle count'),val(b.cycles,t(' 次',''))],
    [t('电池温度','Temperature'),val(b.temperature,' °C',1)],
    [t('电池电压','Voltage'),val(b.voltage,' V',2)],
    [t('电池电流','Current'),val(b.current,' mA')],
    [t('电池功率','Battery power'),val(b.watts,' W',1)],
    [t('额定功率','Adapter rating'),val(b.adapter,' W')],
    [t('输入功率','Input power'),val(b.input,' W',1)]
  ];
  return chart(true)+powerFlow()+`<section class="card rows">${caption(t('电池详情','Battery details'),'activity',
    button('export',t('导出 CSV','Export CSV'),'download','subtle',null,!state.history.length))}
    <div class="facts"><div class="healthRing" style="--health:${b.health||0}%"><div><b>${val(b.health,'%')}</b><span>${t('估算健康度','Est. health')}</span></div></div>
    <dl>${facts.map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl></div>
    <p class="note">${t('健康度根据满充容量与设计容量估算。功率为正表示充入，为负表示放电。','Health is estimated from full and design capacity. Positive power charges the battery. Negative power drains it.')}</p>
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
    `<div class="emptyTasks"><div class="calendarArt">${icon('calendar-clock',40)}</div><h2>${t('出门前，充满一次','Top up before heading out')}</h2><p>${t('给通勤日安排一次满充，或在回到工位时自动调低上限。','Charge fully on commute days or set a lower limit back at your desk.')}</p>${newBtn}</div>`}
    </section>`;
  return (connected()?'':setupCard())+intro+`<section class="card rows">
    ${row('clock-3',t('按 Mac 本地时间执行','Runs on local time'),t('请保持 Voltide 运行。唤醒超过 5 分钟的计划会跳过，避免意外改动。','Keep Voltide running. Schedules missed by five minutes or more are skipped.'),'')}
    ${row('shield-check',t('保护进行中的任务','Protect active sessions'),t('放电、校准、温控暂停和临时充电期间不改动上限。临时满充需要接入电源。','Schedules pause during discharge, calibration, thermal holds or a one-time charge. Top-ups require power.'),'')}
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
  const message=connected()?sourceName()+' · batt '+html(c.version)+' · '+modeName(c.mode):b.present?why(connection):why('noBattery');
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
  const hist=t('保存趋势数据','Save battery history'), style=t('菜单栏显示','Menu bar');
  return serviceInfo()+`<section class="card rows">${caption(t('外观与通用','General'))}
    ${row('sun',t('外观','Appearance'),'',seg('appearance',p.appearance,[['auto',t('跟随系统','Auto')],['light',t('浅色','Light')],['dark',t('深色','Dark')]],t('外观','Appearance')))}
    ${row('panels-top-left',lang,'',select('language',p.language,[['auto',t('跟随系统','System')],['zh','简体中文'],['en','English']],lang))}
    ${row('panel-top',style,'',select('statusStyle',p.statusStyle,[['both',t('图标和电量','Icon & percent')],['icon',t('仅图标','Icon')],['percent',t('仅电量','Percent')],['power',t('电池功率','Battery power')]],style))}
    ${row('rocket',launch,host.loginPending?t('请在系统登录项中确认','Approve in Login Items'):'',toggle('login',launch,host.login))}
  </section>${alertSettings()}<section class="card rows">${caption(t('本地数据','Local data'))}
    ${row('database',hist,t('每 5 分钟采样一次，仅在本机保存最近 7 天。','Sample every five minutes. Keep seven days on this Mac.'),toggle('record',hist,p.record))}
    ${row('trash-2',t('数据管理','Manage data'),t('包含电池读数和最近 60 条活动。','Includes battery readings and the last 60 events.'),button('export',t('导出 CSV','Export CSV'),'download','outline',null,!state.history.length)+button('erase',t('清除','Clear'),null,'danger quiet'))}
  </section><div class="about"><span>Voltide ${html(host.version)} · ${html(host.os)}</span><div class="stretch"></div>${button('repo','GitHub','external-link','quiet')}${button('quit',t('退出 Voltide','Quit Voltide'),'power','quiet')}</div>`;
}
function menu() {
  const {b,c}=state,[ico,label]=status();
  return `<div class="menuPanel"><div class="menuTop"><img src="mark.svg" alt="">Voltide<div class="stretch"></div>${tool('window',t('设置','Settings'),'settings','settings')}${tool('quit',t('退出','Quit'),'power')}</div>
    <div class="miniHero"><div class="percent">${b.present?b.percent:dash}<span>%</span></div><b>${icon(ico,14)}${label}</b></div>
    <div class="menuBody"><div class="menuStats"><span>${icon('thermometer',15)}${val(b.temperature,'°C',1)}</span><span>${icon('zap',15)}${val(b.watts,' W',1)}</span><span>${icon('heart-pulse',15)}${val(b.health,'%')}</span></div>
    ${c&&b.present?limitCard():`<p class="note">${b.present?why(state.connection):why('noBattery')}</p>`}
    <div class="actions">${actions()}</div></div>
    <button class="menuFoot" ${attr('window','overview')}>${t('打开 Voltide','Open Voltide')}${icon('arrow-up-right',15)}</button></div>`;
}
