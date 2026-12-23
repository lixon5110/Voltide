'use strict';
function connected() {return state.c && state.b.ready;}
function free() {return connected() && !state.hold && !state.drain && !state.c.calibrating && state.c.adapterOn!==false;}
const sourceName=()=>state.service==='managed'?t('managed'):t('external');
const modeName=m=>({legacy:t('directMode'),native:t('nativeMode'),adapter:t('adapterMode'),firmware:t('firmwareMode')}[m]||dash);
function connectionButton() {
  const {b,c}=state;
  const kind = !b.ready?batteryNotice(true):c?c.systemTopUp?t('macTopUpShort'):c.pending?t('pending'):(c.limit<100?t('activeLimit'):t('serviceOnline')):t('monitor');
  const hint=!b.ready?batteryNotice():c?c.version+'  '+modeName(c.mode):why(state.connection);
  return `<button class="connection" ${attr('go','settings')} title="${html(hint)}">${kind}${icon('chevron-right',13)}</button>`;
}
function quickButton(act,label,sign=null,value=null,disabled=false) {
  const mark=sign?`<svg aria-hidden="true" viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="10" cy="10" r="8.7"/><path d="M6.3 10h7.4${sign==='plus'?'M10 6.3v7.4':''}"/></svg>`:'';
  return `<button class="quickButton" ${attr(act,value)} ${disabled?'disabled':''}>${label}${mark}</button>`;
}
function actions() {
  const {c,b,drain,hold}=state;
  if(!b.ready) return quickButton('refresh',t('retry'));
  if(!c) {
    const alerts=quickButton(panel?'window':'alerts',t('alerts'),null,'settings');
    if(!panel) return alerts;
    return alerts + (state.service==='missing'?quickButton('window',t('setUpLimit'),null,'settings'):quickButton('window',t('batteryData'),null,'health'));
  }
  if(c.calibrating) return quickButton(panel?'window':'go',t('calibrationProgress'),null,'calibrate');
  if(hold) return quickButton(panel?'window':'go',t('manageHeat'),null,'control');
  if(drain||c.adapterOn===false||c.adapterUntil) return quickButton('stopDrain',t('restorePower'));
  if(c.systemTopUp&&!c.once) return quickButton('batterySettings',t('batterySettings'));
  if(c.once) return quickButton('once',t('cancelTopUp'),null,'cancel');
  const topUp=quickButton('once',t('topUp'),'plus','full',!b.plugged||b.full||b.percent>=100||!!c.disabledUntil||c.limit===100);
  const lower=c.adapterOn===true?quickButton('askDrain',t(panel?'dischargeQuick':'dischargeMain'),'minus',null,
    !b.plugged||b.percent<=20||b.lidClosed||c.unsafeSleep||!!c.disabledUntil):
    quickButton(panel?'window':'go',t('chargingSettings'),null,'control');
  return lower+topUp;
}
// Keep the charge indicator legible when a limit is below the current level
// or the user drags the dark marker through the middle of the filled bar.
function meterCenter(percent,limit) {
  const outside=panel && percent<23;
  const center=outside?50:percent/2;
  if (!limit || Math.abs(limit-center)>(panel?11:5)) return center;
  if (outside) return 76;
  return limit>=center ? limit/2 : (percent+limit)/2;
}
function levelMeter() {
  const {c,b}=state;
  const available=connected() && free() && targets().length>1;
  const fill=(!b.ready?'off':b.plugged?b.charging||channelType(b)==='merge'?'charge':'hold':'battery');
  const readout=val(b.percent,'%');
  const desc=status()[1]+' '+readout;
  const semantics=b.ready?`role="meter" aria-label="${html(status()[1])}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${b.percent}" aria-valuetext="${html(desc)}"`:
    `role="img" aria-label="${html(batteryNotice())}"`;
  return `<div class="levelMeter ${fill}" title="${html(desc+(available?'  '+t('dragMarker'):''))}" style="--pct:${b.percent??0}%;--limit:${c?c.limit:100}%;--mid:${b.ready?meterCenter(b.percent,c?.limit):50}%">
    <div class="levelTrack" ${semantics}>
      <div class="levelFill"><div class="levelSymbol"${!b.ready||(!panel&&b.percent<7)?' hidden':''}>${meterMark(b)}${panel?`<span class="percent">${readout}</span>`:''}</div></div>
      ${panel&&(!b.ready||b.percent<23)?`<span class="outsideLevel">${b.ready?readout:batteryNotice(true)}</span>`:''}
    </div>
    ${connected()?`<span class="limitMark"></span>
      <input id="meterLimit" aria-label="${t('chargeLimit')}" aria-valuetext="${c.limit}%" type="range" min="0" max="100" step="1" value="${c.limit}" ${available?'':'disabled'}>`:''}
  </div>`;
}
function limitPill(){
  if(!connected()) return `<span class="limitChip monitor">${t('monitoring')}</span>`;
  return `<button class="limitChip" ${attr('pick')} aria-haspopup="dialog" ${free()?'':'disabled'}><b>${t(panel?'quickLimit':'mainLimit')}</b><output for="meterLimit" class="limitValue">${state.c.limit}%</output>${panel?'':icon('chevron-down',13)}</button>`;
}
function menu() {
  return `<main class="menuPanel">
    <div class="menuTop">${limitPill()}<div class="stretch"></div>${actions()}
      <button class="gridButton" ${attr('window','overview')} title="${t('openVoltide')}" aria-label="${t('openVoltide')}">
        <svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <rect x="1.6" y="1.6" width="6.7" height="6.7" rx="2.1"/><rect x="11.7" y="1.6" width="6.7" height="6.7" rx="2.1"/><rect x="1.6" y="11.7" width="6.7" height="6.7" rx="2.1"/><circle cx="15.05" cy="15.05" r="3.4"/>
        </svg></button>
    </div>
    ${levelMeter()}
    ${popupBody()}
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
    <input id="limit" type="range" min="0" max="${Math.max(1,values.length-1)}" step="1" value="${idx}" aria-label="${t('chargeLimit')}" aria-valuetext="${v}%" style="--fill:${idx*100/Math.max(values.length-1,1)}%" ${inactive?'disabled':''}>
    <div class="presets">${choices.map(n=>`<button ${attr('limit',n)} aria-pressed="${n===v}" ${inactive?'disabled':''}>${n}%</button>`).join('')}</div></div>`;
}
function setupCard() {
  const installable=state.service==='missing'&&state.b.ready;
  const action=panel?'window':(installable?'install':'go');
  return `<section class="card setup">${caption(t('chargeControl'),'sliders-horizontal')}
    <p>${state.b.ready?why(state.connection):batteryNotice()}</p>
    <div class="actions">${button(action,installable?t('installShort'):t('viewSettings'),installable?'download':'settings','primary','settings')}
    ${button('batterySettings',t('systemSettings'),'external-link','subtle')}</div></section>`;
}
function limitCard() {
  if(!connected())return setupCard();
  const c=state.c;
  return `<section class="card limit">${caption(t('chargeLimit'),null,`<output for="limit" class="limitValue">${c.limit}<small>%</small></output>`)}
    ${slider()}
    <div class="inlineFoot">${t('releaseAtFull')}<div class="stretch"></div>
    ${button('once',t('chargeToLimit'),'arrow-up','subtle','limit',!free()||!state.b.plugged||c.mode==='native'||c.limit===100||!!c.once||state.b.percent>=c.limit)}</div>
  </section>`;
}
function charging() {
  const {c,b,prefs:p}=state;
  if(!connected()) return serviceInfo()+alertSettings();
  const canHeat=c.mode==='legacy'&&b.temperature!=null;
  const gap = c.mode==='adapter'?Math.max(5,c.delta):c.delta;
  const sails = t('sailing');
  const bandText=c.limit===100?t('lowerLimit'):gap==null?t('automaticRecharge'):
    t('sailingHint',c.limit-gap);
  const bandOptions=Array.from({length:20},(_,i)=>i+1).filter(v=>v>=(c.mode==='adapter'?5:1)&&v<=c.limit-11).map(v=>[v,'−'+v+'%']);
  const sailingControl=gap==null?dash:
    (c.mode==='adapter'||gap>1?select('delta',gap,bandOptions,sails,!free()||c.limit===100):'')+
    (c.mode==='adapter'?'':toggle('sailing',sails,c.limit<100&&gap>1,!free()||c.limit===100));
  const heatLabel=t('heatProtection');

  return `<div class="duo controlTop">${limitCard()}
    <section class="card quick">${caption(t('shortcuts'),'zap')}
      <p>${summary()}</p><div class="actions">${actions()}</div></section></div>
    <section class="card rows">${caption(t('protection'))}
      ${row('waves',sails,bandText,sailingControl)}
      ${row('thermometer-sun',heatLabel,canHeat?t('heatDescription'):
        t('heatUnsupported'),
        toggle('heat',heatLabel,p.heat,!p.heat&&!canHeat),'orange')}
      ${p.heat&&canHeat?row('gauge',t('heatThreshold'),t('heatConflict'),select('threshold',p.threshold,Array.from({length:14},(_,i)=>[i+32,(i+32)+' °C']),heatLabel)):''}
    </section>
    <p class="footnote">${icon('info',15)}${t('conflictHelp')}</p>`;
}
function scoreArc(rating,small=false) {
  // Use an absolute circumference for older WKWebView versions that
  // apply pathLength inconsistently to SVG circles.
  const length=2*Math.PI*48;
  const offset=length*(1-(rating.value??0)/100);
  const mark=small?'miniScoreInk':'scoreInk';
  return `<svg class="scoreArc" viewBox="0 0 108 108" aria-hidden="true">
    <defs><linearGradient id="${mark}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="var(--tone)"/><stop offset="1" stop-color="var(--shine)"/>
    </linearGradient></defs>
    <circle cx="54" cy="54" r="48" stroke="var(--subtle)"/>
    ${small?'':'<circle class="scoreTicks" cx="54" cy="54" r="39" stroke="var(--tick)" stroke-width="3" stroke-dasharray="1 11.252" transform="rotate(-90 54 54)"/>'}
    <circle class="scoreInk" cx="54" cy="54" r="48" transform="rotate(-90 54 54)"
      stroke="url(#${mark})" stroke-dasharray="${length}" stroke-linecap="${rating.value?'round':'butt'}"
      style="stroke-dashoffset:${offset}"/>
  </svg>`;
}
function scoreLink(b) {
  const {rating:r}=b;
  const label=`${t('scoreTitle')} · ${r.value==null?t('score.unknown'):r.value+' / 100'}`;
  return `<button type="button" class="scoreLink score-${r.band}" ${attr('go','health')}
    aria-label="${label}" title="${label}">${scoreArc(r,true)}<b>${val(r.value)}</b>${icon('chevron-right',12)}</button>`;
}
function scoreCard(b) {
  const {rating:r}=b;
  const service=['check','replace'].includes(b.condition);
  const notes=[];
  if(service)notes.push(t('scoreService'));
  if(!b.present)notes.push(batteryNotice());
  else if(r.value==null)notes.push(t('scoreMissing'));
  else {
    if(r.penalty==null)notes.push(t('scoreNoCycles'));
    if(!b.condition)notes.push(t('scoreNoCondition'));
  }
  const details=[[t('scoreCapacity'),val(b.health,'%')],
    [t('scoreCycles'),val(b.cycles)+' <small>/ '+val(b.cycleLimit)+'</small>'],
    [t('scoreCondition'),b.condition?t('condition.'+b.condition):dash]];
  return `<section class="card scoreCard score-${r.band}" aria-label="${t('scoreTitle')}">
    <div class="scoreRing" aria-label="${t('scoreTitle')} ${val(r.value)} / 100" role="img">
      ${scoreArc(r)}<b class="scoreNumber">${val(r.value)}</b><span>/ 100</span>
    </div>
    <div class="scoreBody">
      <div class="scoreHead"><h2>${t('scoreTitle')}</h2><strong>${t('score.'+r.band)}</strong>
        ${button('scoreInfo',t('scoreRules'),'info','subtle')}</div>
      <dl>${details.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      ${notes.length?`<p class="note ${service?'serviceNote':''}">${notes.join(' ')}</p>`:''}
    </div>
  </section>`;
}
function scoreInfo(b) {
  const {rating:r}=b;
  const items=[
    ['scoreCapacity',val(b.health,'%'),'scoreBaseRule'],
    ['scorePenalty',r.penalty==null?t('scoreSkip'):r.penalty?'−'+r.penalty:'0','scoreCycleRule'],
    ['scoreCap',b.condition?val(r.ceiling):t('scoreSkip'),'scoreCapRule'],
    ['scoreTitle',r.value==null?dash:r.value+' / 100','scoreBands']
  ];
  return `<div class="scoring"><p class="dialogText">${t('scoreMethod')}</p>
    ${items.map(([key,value,rule])=>`<div><h3>${t(key)}<b>${value}</b></h3>
      <p class="note">${t(rule)}</p></div>`).join('')}</div>`;
}
function health() {
  const {b}=state;
  const facts=[
    [t('designCapacity'),val(b.design,' mAh')],
    [t('fullCapacity'),val(b.capacity,' mAh')],
    [t('currentCapacity'),val(b.remaining,' mAh')],
    [t('cycles'),val(b.cycles,t('cycleUnit'))],
    [t('temperature'),val(b.temperature,' °C',1)],
    [t('voltage'),liveValue('voltage')],
    [t('current'),liveValue('current')],
    [t('batteryPower'),liveValue('watts')],
    [t('systemLoad'),liveValue('load')],
    [t('adapterVoltage'),liveValue('inputVoltage')],
    [t('ratedPower'),val(b.adapter,' W')],
    [t('inputPower'),liveValue('input')]
  ];
  return scoreCard(b)+chart(true)+`<section class="card rows">${caption(t('batteryDetails'),'activity',
    button('export',t('exportCSV'),'download','subtle',null,!state.history.length))}
    <div class="facts">
    <dl>${facts.map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl></div>
    <p class="note">${t('healthNote')}</p>
  </section>`;
}
function scheduleDays(days) {
  if(days===127)return t('everyDay');
  if(days===62)return t('weekdays');
  if(days===65)return t('weekends');
  return (locale==='zh'?'周':'')+[1,2,3,4,5,6,0].filter(i=>days&(1<<i)).map(i=>weekdays()[i]).join(locale==='en'?', ':'、');
}
const atTime = n=>pad(Math.floor(n/60))+':'+pad(n%60);
function tasks() {
  const rules=state.prefs.schedules;
  const newBtn=button('editRule',t('newSchedule'),'plus','primary',null,!connected()||rules.length>=8);
  const intro=`<section class="card rows">${caption(t('weekly'),'calendar-clock',rules.length?newBtn:'')}
    ${rules.length?rules.slice().sort((a,b)=>a.minute-b.minute).map(r=>`<div class="schedule">
    <time>${atTime(r.minute)}</time><div class="rowText"><h3>${r.limit==='full'?t('scheduledTopUp'):t('scheduledLimit')+r.limit+'%'}</h3><p>${scheduleDays(r.days)}</p></div>
    ${tool('editRule',t('editSchedule'),'pencil-line',r.id)}
    ${tool('deleteRule',t('deleteSchedule'),'trash-2',r.id)}
    <button class="switch" role="switch" aria-label="${t('enableSchedule')} ${atTime(r.minute)}" aria-checked="${r.enabled}" ${attr('flipRule',r.id)} ${!connected()&&!r.enabled?'disabled':''}><span></span></button></div>`).join(''):
    `<div class="emptyTasks"><div class="calendarArt">${icon('calendar-clock',40)}</div><h2>${t('noSchedules')}</h2><p>${t('schedulePrompt')}</p>${newBtn}</div>`}
    </section>`;
  return (connected()?'':setupCard())+intro+`<section class="card rows">
    ${row('clock-3',t('localTime'),t('timeHelp'),'')}
    ${row('shield-check',t('overlap'),t('overlapHelp'),'')}
    </section>`;
}
function calibration() {
  const {c,b}=state, cal=c?.calibration;
  if(!connected()) return serviceInfo()+`<p class="footnote">${icon('info',15)}${t('calibrationService')}</p>`;
  const phases=['DischargeToThreshold','ChargeToFull','HoldAfterFull','DischargeAfterHold','RestoreAndFinish'];
  const idx=phases.indexOf(cal?.phase);
  let controls='';
  if(c.calibrating) controls=button('cal',cal.paused?t('resume'):t('pause'),cal.paused?'play':'pause','primary',cal.paused?'resume':'pause',!cal.canPause&&!cal.paused)+
      button('cal',t('cancelCalibration'),'x','outline','cancel',!cal.canCancel);
  else controls=button('cal',t('startCalibration'),'play','primary','start',
    !cal||!free()||!b.plugged||b.lidClosed||!!c.once||c.systemTopUp||!!c.adapterUntil||!!c.disabledUntil||c.unsafeSleep);
  const label=!cal?t('noCalibration'):cal.paused?t('paused'):phaseName(cal.phase);
  return `<section class="card calibration">
    <div class="calIntro"><div class="healthRing" style="--health:${b.percent}%"><div><b>${b.percent}%</b><span>${t('currentLevel')}</span></div></div>
    <div><h2>${label}</h2><p>${cal?.remaining>0?minutes(Math.ceil(cal.remaining/60)):
      t('calibrationHelp')}</p><div class="actions">${controls}</div></div></div>
    </section>
    <section class="card rows">${caption(t('calibrationCycle'),'scan-heart')}
    <ol class="steps">${phases.map((key,i)=>`<li class="${i===idx?'current':i<idx?'done':''}"><span>${i<idx?icon('check',14):i+1}</span>${phaseName(key)}</li>`).join('')}</ol></section>
    <p class="footnote warning">${icon('triangle-alert',17)}${t('calibrationWarning')}</p>`;
}
function serviceInfo() {
  const {c,b,service,connection}=state;
  const message=connected()?'batt '+html(c.version)+'  '+modeName(c.mode)+' ('+sourceName()+')':b.ready?why(connection):batteryNotice();
  const managed=service==='managed'||service==='offline'||state.host.installed;
  const right = managed ? button('uninstall',t('removeService'),'trash-2','danger quiet',null,!!c?.calibrating):
    service==='missing'&&b.ready?button('install',t('install'),'download','primary'):
      button('refresh',t('retry'),'refresh-cw','outline');
  return `<section class="card rows">${caption(t('service'))}
    ${row('shield-check',connected()?t('controlConnected'):t('monitorMode'),message,right)}
    ${c?.lightManaged?`<p class="note">${t('lightWarning')}</p>`:''}
    ${row('battery',t('macBatterySettings'),t('macBatteryHint'),tool('batterySettings',t('openBatterySettings'),'external-link'))}
  </section>`;
}
function alertSettings() {
  const p=state.prefs,alerts=t('batteryAlerts'),reminder=t('chargeReminder');
  return `<section class="card rows" id="alerts">${caption(t('notifications'))}
    ${row('bell',alerts,connected()?t('controlledAlerts'):
      t('monitorAlerts'),toggle('notifications',alerts,p.notifications))}
    ${p.notifications&&!connected()?row('bell-ring',reminder,t('reminderHint'),
      select('reminder',p.reminder,Array.from({length:10},(_,i)=>[i*5+50,(i*5+50)+'%']),reminder)):''}
    ${p.notifications?row('',t('drawAlert'),t('drawHint'),select('drawAlert',p.drawAlert,[0,10,15,20,25,30,40,50,60,80,100].map(v=>[v,v?v+' W':t('disabled')]),t('drawAlert'))):''}
    ${p.notifications?row('battery-low',t('lowBattery'),'',select('low',p.low,[10,15,20,25,30,35,40].map(v=>[v,v+'%']),t('lowBattery'))):''}
  </section>`;
}
// Small versions of Voltide's power graph show the actual palettes. These
// static illustrations never start a second sampling or rendering loop.
function appearanceChoices(value){
  const sample=scheme=>`<svg class="sample-${scheme}" viewBox="0 0 72 42" aria-hidden="true">
    <rect width="72" height="42" rx="7" fill="var(--miniBase)"/>
    <rect x="3" y="3" width="14" height="36" rx="4" fill="var(--miniRail)"/>
    <path d="M7 10h6M7 15h6M7 20h4" stroke="var(--miniRule)" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="20" y="3" width="49" height="36" rx="4" fill="var(--miniCard)"/>
    <path d="M25 10h11" stroke="var(--miniRule)" stroke-width="2" stroke-linecap="round"/>
    <path d="M24 28l6-3 6 2 7-10 5 6 7-3 4 2 6-6" fill="none" stroke="var(--miniTrace)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  return `<div class="appearanceChoices" role="group" aria-label="${t('appearance')}">
    ${appearances.map(v=>`<button ${attr('appearance',v)} aria-pressed="${v===value}">
      <span>${v==='auto'?sample('light')+sample('dark'):sample(v)}</span>${t(v)}
    </button>`).join('')}
  </div>`;
}
function settings() {
  const {host,prefs:p}=state;
  const lang=t('language'), launch=t('launchAtLogin');
  const hist=t('saveHistory');
  return `<section class="card rows">${caption(t('general'))}
    ${row('sun',t('appearance'),'',appearanceChoices(p.appearance))}
    ${row('panels-top-left',lang,'',select('language',p.language,[['auto',t('followSystem')],['zh','简体中文'],['en','English'],['ja','日本語']],lang))}
    ${motionRow()}
    ${row('',t('showApps'),t('appsInfo'),toggle('showApps',t('showApps'),p.showApps))}
    ${row('rocket',launch,host.loginPending?t('loginApproval'):'',toggle('login',launch,host.login))}
  </section>${alertSettings()}${serviceInfo()}<section class="card rows">${caption(t('localData'))}
    ${row('database',hist,t('historyHint'),toggle('record',hist,p.record))}
    ${row('trash-2',t('manageData'),t('dataHint'),button('export',t('exportCSV'),'download','outline',null,!state.history.length)+button('erase',t('clear'),null,'danger quiet'))}
  </section><div class="about"><span>Voltide ${html(host.version)} · ${html(host.os)}</span><div class="stretch"></div>${button('repo','GitHub','external-link','quiet')}${button('quit',t('quit'),'power','quiet')}</div>`;
}

function meterPreferences() {
  const {prefs:p}=state, style=t('show');
  const numeric=!['both','icon','percent'].includes(p.statusStyle);
  const modes=[
    ['battery',t('meterBattery')],
    ['live',t('meterLive')],
    ['adapter',t('meterAdapter')],
    ['voltage',t('batteryVoltage')],['load',t('meterSystem')],
    ['power',t('meterPower')],['inputVoltage',t('adapterVoltage')],
    ['input',t('meterInput')],
    ['both',t('iconLevel')],['icon',t('iconOnly')],['percent',t('levelOnly')]];
  const speed=t('interval'),level=t('includeLevel');
  return `<section class="card rows meterPrefs">${caption(t('menuBar'),null,`<span class="statusSample">${toolbarValue()}</span>`)}
    ${row('',style,'',select('statusStyle',p.statusStyle,modes,style))}
    ${numeric?row('',level,'',toggle('showLevel',level,p.showLevel)):''}
    ${row('',speed,t('meterNote'),
      seg('meterInterval',p.meterInterval,[1,2,5].map(n=>[n,n+t('seconds')]),speed))}
  </section>`;
}
