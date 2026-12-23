'use strict';
const appearances=['auto','light','dark'];
function appearancePicker(){
  const choice=state.prefs.appearance;
  const mark=choice==='auto'
    ? '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor" stroke="none"/></svg>'
    : icon(choice==='dark'?'moon':'sun',16);
  return `<label class="appearancePicker" title="${t('appearance')} · ${t(choice)}">
    ${mark}<select data-select="appearance" aria-label="${t('appearance')}">${appearances.map(v=>
      `<option value="${v}" ${v===choice?'selected':''}>${t(v)}</option>`).join('')}</select>
  </label>`;
}
function sidebar(){
  const navItem=(page,mark,alias='')=>{
    const label=t(alias||pages[page]),idx=Object.keys(pages).indexOf(page)+1;
    const shortcut=idx<=9?'  ⌘'+idx:'';
    return `<button class="navitem" ${attr('go',page)} ${view===page?'aria-current="page"':''} title="${label}${shortcut}" aria-label="${label}"><i class="liquidSelection"></i>${icon(mark,17)}<span>${label}</span></button>`;
  };
  return `<aside class="sideglass">
    <nav aria-label="${t('navigation')}">
      ${navItem('overview','layout-dashboard')}
      <div class="rule"></div>
      <h2>${t('batteryCare')}</h2>
      ${navItem('control','battery-charging')}
      ${navItem('sleep','moon')}
      ${navItem('power','activity')}
      ${navItem('health','chart-spline')}
      <h2>${t('automations')}</h2>
      ${navItem('tasks','calendar-clock')}
      ${navItem('shortcuts','keyboard')}
      ${navItem('calibrate','scan-heart')}
      <h2>${t('appearance')}</h2>
      ${navItem('popover','panels-top-left')}
      ${navItem('menubar','panel-top')}
      ${navItem('settings','settings-2','more')}
    </nav>
    <div class="globalTools">${tool('quit',t('quit'),'power')}${tool('go',t('settings'),'settings','settings',view==='settings'?'selected':'')}
      ${appearancePicker()}${tool('log',t('activity'),'history')}${tool('refresh',t('refresh'),'refresh-cw',null,'refresh')}</div>
  </aside>`;
}
function windowContents(){
  const title=t(pages[view]);
  return `<main class="workspace">
    ${sidebar()}
    <div class="content" id="content">
      <div class="page ${view}">
        <h1 class="${view==='overview'?'srOnly':'pageTitle'}">${title}</h1>
        ${screenViews[view]()}
      </div>
    </div></main>`;
}
function specs(label,mark,facts,more='',action=''){
  return `<section class="spec frost">
    <div class="specHead"><h2>${icon(mark,16)}${label}</h2>${action}</div>
    <dl>${facts.map(([key,value])=>`<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>${more}</section>`;
}
function capacityText(cap,design){
  const pct=!design||!cap||cap>design*1.3?dash:Math.min(100,Math.round(100*cap/design))+'%';
  return `${val(cap,' mAh')}<span class="ratio">${pct}</span>`;
}
function specCards(){
  const {b}=state;
  const option=enabled=>enabled==null?dash:t(enabled?'enabled':'disabled');
  const rating=(key,unit,n)=>liveValue(key)+`<span class="rated">${n==null?dash:Number(n.toFixed(2))+' '+unit}</span>`;
  const column=[
    [t('packAmps'),liveValue('current')],
    [t('packVolts'),liveValue('voltage')],
    [t('packWatts'),liveValue('watts','signed')],
    [t('systemLoad'),liveValue('load')],
    [t('lowPower'),option(b.lowPower)],
    [t('remainingCharge'),val(b.remaining,' mAh')]
  ];
  const health=[
    [t('designCapacity'),capacityText(b.design,b.design)],
    [t('fullCapacity'),capacityText(b.capacity,b.design)],
    [t('nominal'),capacityText(b.nominal,b.design)],
    [t('condition'),b.condition?t('condition.'+b.condition):dash],
    [t('cycles'),val(b.cycles)]
  ];
  const adapter=[
    [t('packAmps'),rating('inputCurrent','A',b.adapterA)],
    [t('packVolts'),rating('inputVoltage','V',b.adapterV)],
    [t('packWatts'),rating('input','W',b.adapter)]
  ];
  return `<div class="specGrid">
    ${specs(t('batterySpecs'),'zap',column)}
    ${specs(t('batteryHealth'),'heart',health,'',scoreLink(b))}
    ${specs(t('adapterSpecs'),'plug-zap',adapter,
      `<p class="ratingNote" title="${t('ratingHelp')}">${b.plugged?t('rating'):t('disconnectedAdapter')}</p>`)}
  </div>`;
}
function monitorCaption(label,n,mark,extra='',cls=''){
  return `<div class="plotHeading ${cls}">
    <div class="measure"><span>${label}</span><strong>${n}</strong></div>
    ${extra}<div class="stretch"></div>${mark?icon(mark,17):''}</div>`;
}
function appLeaders() {
  const rows=state.apps;
  if(!Array.isArray(rows))return `<span class="waitingApps">${t('collecting')}</span>`;
  if(!rows.length)return `<span class="waitingApps">${t('quietCPU')}</span>`;
  return rows.slice(0,2).map(app=>{
    const image=app.icon&&/^[A-Za-z0-9+/=]{1,20000}$/.test(app.icon)?
      `<img src="data:image/png;base64,${app.icon}" width="25" height="25" alt="">`:
      `<span class="cpuIcon">${icon('monitor',17)}</span>`;
    return `<span class="activeApp">${image}<b>${html(app.name)}</b><span>${val(app.cpu,'%',1)}</span></span>`;
  }).join('');
}
function activity(rows){
  if(!state||!state.prefs.showApps||view!=='overview')return;
  state.apps=rows;
  const box=$('.appList');if(box)box.innerHTML=appLeaders();
}
function flowColumn(){
  const {c,prefs,b}=state;
  const last=state.log.find(e=>e.code==='cal_start');
  const recent=last?t('lastStarted',shortDate(last.time)+' '+clock(last.time)):t('neverStarted');
  const calLabel=c?.calibrating?t('calibrationProgress'):c?.calibration?t('startCalibration'):t('page.calibrate');
  return `<div class="dashboardTools">
    <section class="flowSection"><h2>${t('flowTitle')}</h2>${flowBox(true,false)}</section>
    ${prefs.showApps?`<section class="cpuApps"><h2>${t('appUsage')}</h2>
      <button class="appList frost" ${attr('activityMonitor')} title="${t('appInfo')}" aria-label="${t('openActivity')}">${appLeaders()}</button></section>`:''}
    <button class="startCal frost" ${attr('go','calibrate')}><span><small>${recent}</small>${calLabel}</span>
      <i>${icon(c?.calibrating?'activity':c?.calibration?'play':'chevron-right',17)}</i></button>
    <section class="inlineControl frost">
      <div class="limitRow">${b.ready&&!c?connectionButton():limitPill()}<span class="state">${status()[1]}</span></div>
      ${levelMeter()}
      <div class="actions">${actions()}${!c&&b.ready?quickButton('go',t('settings'),null,'settings'):''}</div>
    </section>
  </div>`;
}
function overview(){
  const {b,host}=state;
  const time=b.minutes&&(!b.plugged||b.charging)?minutes(b.minutes):dash;
  const eta=`<div class="measure eta"><span>${t(b.plugged?'fullEta':'durationLeft')}</span><strong>${icon('clock-3',13)}${time}</strong></div>`;
  const choice=select('minutes',liveMinutes,minuteChoices(),t('period'));
  const card=(key,period,heading)=>`<section class="traceCard metric-${key}">${heading}${traceFrame(key,period)}</section>`;
  const pct=val(b.percent,'%');
  return `<div class="dashboard">
    ${specCards()}
    <div class="dashboardGrid">
      <div class="dashboardCharts">
        ${card('level',6,monitorCaption(t('currentLevel'),`<span class="percent">${pct}</span>`,'battery-full',eta))}
        ${card('temperature',0,monitorCaption(t('temperature'),liveValue('temperature'),'thermometer'))}
        ${card('watts',0,monitorCaption(t('batteryPower'),liveValue('watts'),null,choice,'withRange'))}
        ${card('health',168,monitorCaption(t('maxCapacity'),val(b.health,'%'),'heart'))}
        ${card('cycles',168,monitorCaption(t('cycles'),val(b.cycles,t('cycleUnit')),'history'))}
        ${card('voltage',0,monitorCaption(t('voltageGraph'),liveValue('voltage'),'zap'))}
      </div>
      ${flowColumn()}
    </div>
    <div class="deviceInfo"><span>${html(host.device)}  ${html(host.chip)}</span><div class="stretch"></div>${connectionButton()}</div>
  </div>`;
}
function popupBody(){
  const p=state.prefs;
  const strip=`<button class="readingBar frost" ${attr(panel?'window':'go','power')} title="${t('openPower')}" aria-label="${t('openPower')}">
    ${liveValue('voltage')}${liveValue('current')}${liveValue('watts','signed')}</button>`;
  return (p.popoverFlow?flowBox(true,panel):'')+(!p.popoverFlow||p.popoverReadings?strip:'');
}
function popoverSettings(){
  const p=state.prefs;
  return `<section class="popoverPreview" aria-label="${t('page.popover')}">
      <div class="levelPreview">${icon('battery',18)} ${val(state.b.percent,'%')}</div>${popupBody()}
    </section><section class="card rows">${caption(t('displayOptions'))}
      ${row('',t('showFlow'),'',toggle('popoverFlow',t('showFlow'),p.popoverFlow))}
      ${row('',t('showReadings'),'',toggle('popoverReadings',t('showReadings'),p.popoverReadings||!p.popoverFlow,!p.popoverFlow))}
      ${motionRow()}
    </section>`;
}
function motionRow(){
  return row('',t('motion'),t('motionHint'),toggle('motion',t('motion'),state.prefs.motion));
}
function sleepSettings() {
  const {c}=state;
  return `<section class="card rows">${caption(t('adapterSleep'))}
    ${c?.sleep?row('moon',t('beforeSleep'),t('sleepHelp'),toggle('beforeSleep',t('beforeSleep'),c.beforeSleep))+
    row('monitor',t('preventIdle'),t('idleHelp'),toggle('idle',t('idleToggle'),c.idle)):
    row('moon',t('noLidOptions'),'',button('batterySettings',t('batterySettings'),'external-link','quiet'))}
    ${row('monitor',t('meterLive'),t('sleepMeter'),button('go',t('menuBar'),'chevron-right','quiet reverse','menubar'))}
  </section>`;
}
function shortcuts(){
  const keys=[['overview','1'],['power','6'],['health','3'],['control','2'],['tasks','4'],['calibrate','5'],['settings',',']];
  return `<section class="card rows">${caption(t('quickTools'),null,`<div class="actions">${actions()}</div>`)}
    ${row('',t('batteryMeter'),'',`<span class="statusSample">${toolbarValue()}</span>`)}
    ${row('',t('openPower'),'',button('go',t('liveTrace'),'activity','outline','power'))}
    ${row('',t('batteryDetails'),'',button('export',t('exportCSV'),'download','outline',null,!state.history.length))}
  </section><section class="card rows keys">${caption(t('keyboard'))}
    ${keys.map(([page,key])=>`<button ${attr('go',page)}><span>${t(pages[page])}</span><kbd>⌘ ${key}</kbd></button>`).join('')}
    <div>${t('closeWindow')}<kbd>⌘ W</kbd></div>
  </section>`;
}
