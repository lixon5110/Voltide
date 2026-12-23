'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {battery,electric,restore,validPref} = require('../Core/engine.js');
const fixture = require('./fixture.js');
const rule = {id:1, days:62, minute:16*60+45, limit:85, enabled:true};

test('the week-long demo keeps cycle counts, retained capacity and volts in their own columns',()=>{
  const f=globalThis.voltidePreview(new Set());
  const {history}=f.run();
  assert.equal(history.length,2017);
  assert.deepEqual(history[0].slice(5,7),[97,120]);
  assert.deepEqual(history.at(-1).slice(5,7),[96,126]);
  for(const [time,level,temp,watts,plugged,health,cycles,volts,load,input,adapter,current] of history){
    assert.ok(time<=f.now && level>=0 && level<=100 && temp>=20 && temp<=45);
    assert.ok(health>=96&&health<=97&&cycles>=120&&cycles<=126);
    assert.ok(volts>=10&&volts<=13&&Math.abs(watts-volts*current/1000)<.06);
    assert.ok(load>=0 && (plugged?(input>=0&&adapter>0):(input===null&&adapter===null)));
  }
});
test('computes watts, temperature, cycle count and capacity independently of the charge level',()=>{
  const f=fixture(), b=battery(f.hardware);
  assert.equal(b.watts,21.12); assert.equal(b.temperature,30.7); assert.equal(b.health,96);
  assert.equal(b.cycles,126); assert.equal(b.input,37.8);
  f.hardware.milliamps=-1130; assert.equal(battery(f.hardware).watts,-13.72);
});
test('health score uses retained capacity, bounded cycle wear and system service warnings',()=>{
  const f=fixture(), h=f.hardware;
  const score=overrides=>battery({...h,...overrides}).rating;
  assert.deepEqual(score({}),{value:95,band:'excellent',penalty:1,ceiling:100});
  assert.deepEqual(score({temp:4560,percent:1,plugged:false,milliamps:-1000}),score({}));
  assert.deepEqual(score({cycles:0}),{value:96,band:'excellent',penalty:0,ceiling:100});
  assert.deepEqual(score({cycles:500,cycleLimit:500}),score({cycles:3000}));
  assert.deepEqual(score({cycles:3000}),{value:86,band:'good',penalty:10,ceiling:100});
  for (const [condition,ceiling] of [['fair',89],['poor',69],['check',69],['replace',49]]) {
    const rating=score({condition});
    assert.equal(rating.value,ceiling);assert.equal(rating.ceiling,ceiling);
    assert.equal(score({condition,rawMax:1820}).value,29);
  }
  for (const [value,band] of [[100,'excellent'],[90,'excellent'],[89,'good'],[80,'good'],
    [79,'watch'],[70,'watch'],[69,'low'],[1,'low']]) {
    assert.deepEqual(score({rawMax:200*value,design:20000,cycles:0}),{value,band,penalty:0,ceiling:100});
  }
  assert.equal(score({rawMax:200,design:20000,cycles:1000}).value,0);
  assert.equal(score({rawMax:6100,cycles:0}).value,100);
});
test('unavailable capacity never becomes a score and cycle wear requires both counters',()=>{
  const h=fixture().hardware;
  for (const change of [{present:false},{rawMax:null,max:100},{rawMax:100},{design:100},
    {design:0},{design:undefined},{rawMax:65535},{design:1000},{rawMax:NaN,condition:'check'}]) {
    const b=battery({...h,...change});
    assert.equal(b.health,null);assert.equal(b.rating.value,null);assert.equal(b.rating.band,'unknown');
  }
  for (const change of [{cycleLimit:0},{cycleLimit:65535},{cycleLimit:undefined},{cycleLimit:500.2},
    {cycles:-1},{cycles:65535},{cycles:null},{cycles:'200'}]) {
    const b=battery({...h,...change});
    assert.equal(b.rating.penalty,null);assert.equal(b.rating.value,96);
  }
  const alt=battery({present:true,sourceMax:4500,sourceDesign:5000});
  assert.equal(alt.rating.value,90);assert.equal(alt.capacity,null);assert.equal(alt.design,null);
  assert.equal(battery({present:true,rawMax:4500,sourceDesign:5000}).rating.value,null);
});
test('health grading never changes charge policy or the capacity history column',()=>{
  const f=fixture(); f.hardware.condition='replace';
  const s=f.run();
  assert.equal(s.b.rating.value,49);assert.equal(s.history.at(-1)[5],96);
  assert.equal(s.c.limit,80);assert.equal(f.writes.length,0);
});
test('missing and out-of-range measurements never appear as zero, or fake 100% health',()=>{
  const b=battery({present:true,temp:92200,cycles:-1,current:70,max:100,design:6450});
  assert.equal(b.percent,70); assert.equal(b.temperature,null); assert.equal(b.cycles,null);
  assert.equal(b.health,null); assert.equal(b.watts,null);
  const unknown=battery({present:true});
  assert.equal(unknown.present,true);assert.equal(unknown.ready,false);
  assert.equal(unknown.percent,null);assert.equal(unknown.watts,null);
  assert.equal(battery({present:true,current:2000,max:5000}).percent,40);
});
test('accepts the native boolean and legacy numeric presence flag, but not strings or invalid flags',()=>{
  const sample={percent:79,millivolts:12000,milliamps:0,plugged:1,inputMilliwatts:14560};
  for(const present of [true,1]) {
    const b=battery(JSON.parse(JSON.stringify({...sample,present})));
    assert.ok(b.present && b.ready && b.plugged);
    assert.equal(b.percent,79);assert.equal(b.watts,0);assert.equal(b.input,14.56);
    assert.equal(b.labels.battery,'12.00 V  0.00 W');
  }
  for(const present of [0,false,'0','1','true',null,-1,2]) {
    const raw={...sample,present};
    const b=battery(raw);
    assert.ok(!b.present&&!b.ready);assert.equal(b.percent,null);
    assert.equal(electric(raw).labels.battery,'— V  — W');
  }
});
test('uses the best matched capacity pair, including zero and raw mAh, without mixing units',()=>{
  const ratio={present:true,rawCurrent:3930,rawMax:6000};
  assert.equal(battery(ratio).percent,66);
  assert.equal(battery({...ratio,current:64,max:100}).percent,64);
  assert.equal(battery({...ratio,current:0,max:100}).percent,0);
  assert.equal(battery({...ratio,current:64,max:100,percent:65}).percent,65);
  assert.equal(battery({...ratio,percent:0}).percent,0);
  assert.equal(battery({...ratio,max:0,current:69,percent:112}).percent,66);
  for(const fields of [{current:72,rawMax:5990},{rawCurrent:1,max:100},
    {rawCurrent:-1,rawMax:5990},{rawCurrent:3000,rawMax:0},{rawCurrent:8000,rawMax:5800}]){
    const b=battery({present:true,millivolts:12110,milliamps:-1600,...fields});
    assert.ok(b.present&&!b.ready);assert.equal(b.percent,null);assert.equal(b.watts,-19.38);
  }
});
test('short startup and wake gaps retry without invented charge, history, writes or stale power',()=>{
  for(const service of ['managed','intel','missing']){
    const f=fixture(), good=f.hardware;
    f.service=service;f.host.silicon=service!=='intel';
    f.hardware={present:false};
    for(const elapsed of [0,2000,4000,6000]) {
      if(elapsed) f.now+=2000;
      const s=f.run();
      assert.equal(s.b.checking,elapsed<6000);assert.equal(s.b.present,false);
      assert.equal(s.b.watts,null);assert.equal(s.b.percent,null);
      assert.deepEqual(s.history,[]);assert.deepEqual(s.events,[]);
    }
    f.hardware=good;const live=f.run();
    assert.ok(live.b.ready&&!live.b.checking);assert.equal(live.history.length,1);
    f.now+=6*60000;f.hardware={present:0,percent:0,millivolts:12000};
    assert.equal(f.run('wake').b.checking,true);
    f.now+=2000;const missed=f.run();
    assert.equal(missed.b.watts,null);assert.equal(missed.b.percent,null);
    assert.equal(missed.history.length,1);
    f.now+=2000;f.hardware={...good,percent:18,plugged:false,charging:false,milliamps:-1600};
    const recovered=f.run();
    assert.ok(recovered.b.ready&&!recovered.b.checking);
    assert.equal(recovered.b.percent,18);assert.equal(recovered.b.watts,-19.42);
    assert.deepEqual(recovered.events,[]);assert.equal(recovered.history.length,2);
    assert.deepEqual(f.writes,[]);
  }
  const desktop=fixture();desktop.host.device='Mac';desktop.hardware={present:false};
  assert.equal(desktop.run().b.checking,false);
});
test('a pack without charge telemetry can show live watts but cannot start actions or fire a schedule',()=>{
  const f=fixture();
  f.pref('schedules',[rule]);
  f.hardware={present:true,plugged:true,millivolts:12400,milliamps:500,temp:2900};
  const s=f.run('wake');
  assert.ok(s.b.present && s.b.checking && !s.b.ready);assert.equal(s.b.watts,6.2);
  assert.equal(s.b.percent,null);
  for(const [action,value] of [['limit',70],['drain',40],['once','full'],['calibration','start'],
    ['calibration','resume'],['beforeSleep',false],['idle',true]])
    assert.equal(f.run(action,value).error,'noControl');
  f.now+=7000;const unavailable=f.run();
  assert.ok(unavailable.b.present&&!unavailable.b.checking&&!unavailable.b.ready);
  assert.equal(unavailable.b.percent,null);assert.deepEqual(f.writes,[]);
  assert.equal(f.run('refresh').b.checking,true);
  f.hardware.percent=66;
  assert.ok(f.run().b.ready);assert.deepEqual(f.writes,[['PUT','/limit',85]]);
});
test('loss of charge telemetry still stops an existing discharge and restores a heat override',()=>{
  for(const operation of ['drain','heat']){
    const f=fixture();
    if(operation==='drain')f.run('drain',50);
    else {f.hardware.temp=3900;f.pref('heat',true);}
    f.hardware={present:true,millivolts:12000,plugged:true,temp:3900};
    const s=f.run();
    assert.equal(s.b.ready,false);assert.equal(s.hold,null);assert.equal(s.drain,null);
    assert.equal(f.adapter,true);assert.equal(s.c.limit,80);assert.equal(f.writes.length,2);
  }
});
test('reports a verified limit and sailing band without resetting on every poll',()=>{
  const f=fixture();
  assert.equal(f.run('limit',75).c.limit,75);
  assert.equal(f.run('delta',7).c.delta,7);
  f.run();f.run();
  assert.deepEqual(f.writes,[['PUT','/limit',75],['PUT','/lower-limit-delta',7]]);
});
test('invalid limits, actions and arbitrary strings are rejected',()=>{
  const f=fixture();
  for(const v of ['80','$(foo)',-1,null,101,30.2,[],{}]) assert.ok(f.run('limit',v).error);
  assert.ok(f.run('arbitrary').error);assert.ok(f.run('delta',0).error);
  assert.ok(f.run('idle','false').error);assert.ok(f.run('led','bogus').error);
  assert.equal(f.writes.length,0);
});
test('unsupported controls stay locked when service, battery or telemetry is missing',()=>{
  for (const status of ['missing','offline','intel','denied']){
    const f=fixture();f.service=status;
    assert.equal(f.run('limit',65).error,'noControl');assert.equal(f.writes.length,0);
  }
  const f=fixture();f.hardware.present=false;assert.equal(f.run('limit',80).error,'noControl');
  f.version='v0.7.5';assert.equal(f.run().connection,'version');
  f.version='v0.10.0';f.problem='/telemetry?power=0';assert.equal(f.run().connection,'connection');
  assert.equal(f.writes.length,0);
});
test('checks discrete limits, calibration support, adapter availability and native lower bound',()=>{
  const f=fixture();Object.assign(f.caps,{chargeControlMode:'native',supportedLimits:[80,85,90,95],adapterControl:false,calibration:false,sleepHooks:false,magSafeLED:false});
  assert.equal(f.run('limit',75).error,'unsupported');
  for (const [a,v] of [['calibration','start'],['delta',5],['once','limit'],['drain',40],['idle',true],['led','enabled']]) assert.ok(f.run(a,v).error);
  assert.equal(f.writes.length,0);
  assert.equal(f.run('limit',100).c.limit,100);
  assert.equal(f.run('limit',85).c.limit,85);
  assert.equal(f.run('once','full').c.once,100);
});
test('read-back catches failed, silent or rejected writes',()=>{
  const f=fixture();f.ignoreWrite=true;
  assert.equal(f.run('limit',90).error,'unconfirmed');
  f.problem='/limit';
  const state=f.run('limit',90);assert.equal(state.error,'rejected');assert.equal(state.c.limit,80);
});
test('one-time charging retains the previous limit and excludes discharging',()=>{
  const f=fixture();
  assert.equal(f.run('once','full').c.once,100);
  assert.ok(f.run('drain',65).error);
  assert.equal(f.run('once','cancel').c.limit,80);
  assert.equal(f.run('once','limit').c.once,80);
  assert.equal(f.run('limit',90).c.once,0);
});
test('forced discharge always uses a daemon deadline and restores at the user target',()=>{
  const f=fixture();
  assert.equal(f.run('drain',60).drain.target,60);
  assert.deepEqual(f.writes[0],['PUT','/adapter/disable','30m']);
  f.hardware.plugged=false;f.hardware.percent=68;f.now+=60000;
  assert.equal(f.run().drain.target,60);
  f.hardware.percent=60;assert.equal(f.run().drain,null);
  assert.deepEqual(f.writes[1],['PUT','/adapter',true]);
});
test('stops a managed discharge on quit, sleep, heat, timeout or a closed lid',()=>{
  for(const condition of ['quit','sleep','heat','timeout','lid']){
    const f=fixture();f.run('drain',55);f.restart();
    if(condition==='heat') f.hardware.temp=4100;
    if(condition==='timeout') f.now+=31*60000;
    if(condition==='lid') f.hardware.lidClosed=true;
    const s=f.run(['quit','sleep'].includes(condition)?condition:'tick');
    assert.equal(s.drain,null);assert.equal(f.adapter,true);
  }
});
test('refuses clamshell, unsafe sleep setting, hot, unplugged, and deep discharge',()=>{
  const f=fixture();
  for(const v of [19,72,100]) assert.ok(f.run('drain',v).error);
  f.config.preventSleepOnAdapterDisable=true;assert.ok(f.run('drain',30).error);
  f.config.preventSleepOnAdapterDisable=false;
  for(const props of [{lidClosed:true},{lidClosed:false,temp:4100},{temp:3100,plugged:false}]){
    Object.assign(f.hardware,props);assert.ok(f.run('drain',30).error);
  }
  assert.equal(f.writes.length,0);
});
test('thermal hysteresis restores across a restart and never cuts power',()=>{
  const f=fixture();f.pref('heat',true);f.hardware.temp=3700;
  const h=f.run();assert.deepEqual(h.hold,{service:'managed',prior:80,cap:72});
  assert.equal(h.c.limit,72);f.restart(); f.hardware.temp=3500;
  assert.equal(f.run().c.limit,72); f.hardware.temp=3400;
  assert.equal(f.run().c.limit,80);
  assert.deepEqual(f.writes,[['PUT','/limit',72],['PUT','/limit',80]]);
});
test('thermal guard avoids calibration and unsupported control modes',()=>{
  const f=fixture();f.caps.chargeControlMode='firmware';assert.ok(f.pref('heat',true).error);
  f.caps.chargeControlMode='legacy';f.pref('heat',true);f.run('calibration','start');f.hardware.temp=4000;
  assert.equal(f.run().c.limit,80);assert.equal(f.run('limit',90).error,'busy');
  assert.equal(f.writes.length,1);
});
test('manual changes made by another controller are preserved on recovery',()=>{
  const f=fixture();f.pref('heat',true);f.hardware.temp=3900;f.run();f.config.limit=75;
  f.hardware.temp=3000;f.restart();assert.equal(f.run().c.limit,75);
  assert.equal(f.run().hold,null);assert.equal(f.writes.length,1);
});
test('cooling is released on sensor loss, user preference change or quit',()=>{
  for (const reason of ['missing','pref','quit']){
    const f=fixture();f.hardware.temp=3800;f.pref('heat',true);
    if(reason==='missing') delete f.hardware.temp;
    const s=reason==='pref'?f.pref('heat',false):f.run(reason==='quit'?'quit':'tick');
    assert.equal(s.c.limit,80);assert.equal(s.hold,null);
  }
});
test('failed recovery journal prevents starting a hardware override',()=>{
  for(const type of ['heat','drain']){
    const f=fixture();f.badDisk=true;
    let s;
    if(type==='heat'){f.hardware.temp=3800;s=f.pref('heat',true);}else s=f.run('drain',40);
    assert.equal(s.error,'storage');assert.equal(f.writes.length,0);
  }
});
test('weekly schedules are deduplicated on wake and relaunch',()=>{
  const f=fixture();f.pref('schedules',[rule]); f.run();f.restart();f.run('wake');f.now+=60000;f.run();
  assert.equal(f.writes.length,1);assert.equal(f.config.limit,85);
  f.now+=86400000;f.run();assert.equal(f.writes.length,2);
});
test('late wake, disabled day, unplugged full charge and ongoing tasks are skipped',()=>{
  for(const reason of ['late','day','unplug','busy']){
    const f=fixture(); f.pref('schedules',[{...rule,limit:'full'}]);
    if(reason==='late')f.now+=5*60000;
    if(reason==='day')f.now+=5*86400000;
    if(reason==='unplug')f.hardware.plugged=false;
    if(reason==='busy')f.config.chargeOnceTarget=80;
    f.run('wake');assert.equal(f.writes.length,0);
  }
});
test('settings are typed, bounded, and restored without an elevated command channel',()=>{
  for (const [key,v] of [['heat','1'],['language','de'],['threshold',120],['__proto__',{}],['schedules',[rule,rule]],['schedules',[{...rule,days:0}]]]) assert.equal(validPref(key,v),false);
  assert.equal(restore({prefs:{low:500}}).prefs.low,20);
  assert.equal(restore({hold:{prior:300}}).hold,null);
});
test('calibration pause/resume/cancel follows reported availability',()=>{
  const f=fixture();assert.equal(f.run('calibration','start').c.calibrating,true);
  assert.equal(f.run('calibration','pause').c.calibration.paused,true);
  assert.equal(f.run('calibration','resume').c.calibration.paused,false);
  assert.equal(f.run('calibration','cancel').c.calibrating,false);
});
test('alerts fire once per threshold crossing and are backed by a bounded event log',()=>{
  const f=fixture();f.run();f.hardware.plugged=false;f.hardware.percent=15;
  assert.equal(f.run().events[0].code,'low');assert.equal(f.run().events.length,0);
  for(let i=0;i<70;i++){f.hardware.plugged=!f.hardware.plugged;f.run();}
  assert.equal(f.run().log.length,60);
});
test('samples at five-minute intervals and expires data after seven days',()=>{
  const f=fixture();f.run();f.now+=299000;assert.equal(f.run().history.length,1);
  f.now+=1000;assert.equal(f.run().history.length,2);
  f.now+=8*86400000;assert.equal(f.run().history.length,1);
  f.pref('record',false);f.run('erase');f.now+=600000;assert.equal(f.run().history.length,0);
});
test('uses a measured system load when present and labels estimates explicitly',()=>{
  const f=fixture(), h=f.hardware;
  let b=battery(h);assert.equal(b.load,16.68);assert.equal(b.estimatedLoad,true);
  h.loadMilliwatts=14100;b=battery(h);assert.equal(b.load,14.1);assert.equal(b.estimatedLoad,false);
  delete h.loadMilliwatts;delete h.inputMilliwatts;assert.equal(battery(h).load,null);
  h.plugged=false;h.milliamps=-1100;
  b=battery(h);assert.equal(b.load,13.35);assert.equal(b.input,null);
  h.milliamps=0;assert.equal(battery(h).load,null);
});
test('monitor-only alerts respect the selected threshold without attempting a write',()=>{
  for (const service of ['missing','intel','denied']) {
    const f=fixture();f.service=service;
    assert.equal(f.pref('reminder',85).prefs.reminder,85);
    assert.equal(f.pref('reminder',99).error,'invalid');
    f.hardware.percent=84;f.run();f.hardware.percent=85;
    assert.deepEqual(f.run().events,[{code:'reminder',value:85}]);
    assert.equal(f.run().events.length,0);
    f.hardware.percent=80;f.run();f.hardware.percent=90;f.hardware.plugged=false;
    assert.equal(f.run().events.length,0);assert.equal(f.writes.length,0);
  }
  const f=fixture();f.run();f.hardware.percent=80;
  assert.deepEqual(f.run().events,[{code:'reached',value:80}]);
});
test('the daemon deadline is shortened as remaining charge falls',()=>{
  for(const [level,minutes] of [[21,5],[35,5],[36,15],[60,15],[61,30],[99,30]]){
    const f=fixture();f.hardware.percent=level;
    const result=f.run('drain',20);
    assert.equal(result.drain.until,f.now+minutes*60000);
    assert.deepEqual(f.writes,[['PUT','/adapter/disable',minutes+'m']]);
  }
});
test('a stale adapter flag does not leave a pending disable timer after quitting',()=>{
  const f=fixture();f.run('drain',50);f.adapter=true;
  assert.ok(f.run().drain);assert.equal(f.run('quit').drain,null);
  assert.deepEqual(f.writes.at(-1),['PUT','/adapter',true]);
});
test('a separate adapter timer is never canceled by automatic recovery',()=>{
  const f=fixture();f.run('drain',50);f.config.adapterDisableUntil=new Date(f.now+3600000).toISOString();
  assert.equal(f.run('quit').drain,null);assert.equal(f.writes.length,1);
});
test('failed write-ahead overrides are cleared after a definitive refusal',()=>{
  for (const cause of ['heat','drain']){
    const f=fixture();
    f.problem=cause==='heat'?'/limit':'/adapter/disable';let result;
    if(cause==='heat'){f.hardware.temp=3900;result=f.pref('heat',true);}else result=f.run('drain',45);
    assert.equal(result.error,'rejected');assert.equal(result.hold,null);assert.equal(result.drain,null);
    assert.equal(f.store.hold,null);assert.equal(f.store.drain,null);
    assert.equal(f.config.limit,80);assert.equal(f.adapter,true);
  }
});
test('changing service disarms old schedules and heat controls, transient disconnects do not',()=>{
  const f=fixture();f.pref('heat',true);f.pref('schedules',[rule]);f.hardware.temp=3900;f.run('refresh');
  f.service='offline';assert.ok(f.run().hold);
  f.service='external';f.config.limit=80;
  const s=f.run();
  assert.equal(s.hold,null);assert.equal(s.heatActive,false);assert.equal(s.prefs.heat,false);
  assert.equal(s.prefs.schedules[0].enabled,false);assert.equal(f.writes.length,1);
  f.hardware.temp=3000;
  assert.equal(f.run('limit',90).c.limit,90);
});
test('can disable and delete schedules while offline but cannot arm new ones',()=>{
  const f=fixture(),later={...rule,id:2,minute:15};
  assert.equal(f.pref('schedules',[rule,later]).error,null);
  f.service='missing';let result=f.pref('schedules',[rule,{...later,enabled:false}]);
  assert.equal(result.error,null);assert.equal(result.prefs.schedules[1].enabled,false);
  assert.equal(f.pref('schedules',[rule,later]).error,'unsupported');
  assert.equal(f.pref('schedules',[rule]).error,null);
  assert.equal(f.pref('schedules',[]).error,null);
  assert.equal(validPref('schedules',[rule,{...rule,id:3}]),false);
});
test('retention also expires when recording is paused or the battery is absent',()=>{
  const f=fixture();f.run();f.pref('record',false);f.now+=8*86400000;f.hardware.present=false;
  assert.equal(f.run().history.length,0);assert.equal(f.store.history.length,0);
});
test('read-back confirms calibration state and prevents false success',()=>{
  const f=fixture();f.ignoreWrite=true;
  assert.equal(f.run('calibration','start').error,'unconfirmed');
  assert.equal(f.run().c.calibrating,false);
});
test('a thermal hold cannot be overridden by a manual limit increase while hot',()=>{
  const f=fixture();f.hardware.percent=85;f.pref('heat',true);f.hardware.temp=3900;
  assert.equal(f.run('limit',90).error,'tooHot');
  assert.equal(f.writes.length,0);
  assert.equal(f.run('limit',75).c.limit,75);
});
test('native mode distinguishes a pending macOS target from an active limit',()=>{
  const f=fixture();
  f.caps.chargeControlMode='native';f.osState.ChargeLimitPending=true;
  assert.equal(f.run('limit',83).c.pending,true);f.hardware.percent=83;
  assert.deepEqual(f.run().events,[]);
  f.osState.ChargeLimitPending=false;
  assert.equal(f.run().c.pending,false);
});
test('automatic charging by macOS is not interrupted by a schedule or discharge',()=>{
  const f=fixture();f.caps.chargeControlMode='native';
  f.osState.ChargingToFullOverride=true;
  f.pref('schedules',[rule]);
  const s=f.run();assert.equal(s.c.systemTopUp,true);
  assert.equal(s.log[0].code,'skipped');
  assert.ok(f.run('drain',50).error);assert.ok(f.run('calibration','start').error);
  assert.ok(f.run('once','full').error);assert.equal(f.writes.length,0);
});
test('invalid native service replies disable controls',()=>{
  const f=fixture();f.caps.chargeControlMode='native';f.osState=null;
  assert.equal(f.run().connection,'protocol');
  f.osState={};f.config.chargeOnceTarget='<invalid>';
  assert.equal(f.run().connection,'protocol');
  assert.equal(f.writes.length,0);
});

test('the default menu label pairs pack voltage with signed battery watts, without a service',()=>{
  const f=fixture();f.service='intel';f.hardware.loadMilliwatts=16450;
  const s=f.run();
  assert.equal(s.prefs.statusStyle,'battery');
  assert.equal(s.prefs.meterInterval,1);
  assert.equal(s.b.labels.live,'12.14 V  16.45 W');
  assert.equal(s.b.labels.battery,'12.14 V  +21.12 W');
  assert.equal(s.b.labels.adapter,'20.11 V  37.80 W');
  assert.deepEqual(f.writes,[]);
  assert.equal(f.pref('statusStyle','adapter').error,null);
  assert.equal(f.pref('meterInterval',5).error,null);
  assert.equal(f.pref('meterInterval',0).error,'invalid');
  assert.equal(f.pref('showLevel',true).error,null);
  assert.equal(f.pref('showLevel',null).error,'invalid');
  f.restart();assert.equal(f.run().prefs.statusStyle,'adapter');
  assert.equal(f.run().prefs.showLevel,true);
  assert.equal(f.run().prefs.meterInterval,5);
});
test('instantaneous current, incoming supply and hybrid draw remain separate',()=>{
  const h={millivolts:12161,milliamps:1700,instantMilliamps:-280,inputMilliamps:1146,inputMillivolts:19992,plugged:true};
  const s=electric(h);
  assert.equal(s.watts,-3.41);assert.equal(s.input,22.91);assert.equal(s.load,26.32);
  assert.equal(s.labels.battery,'12.16 V  −3.41 W');
  assert.equal(s.labels.load,'≈26.32 W');
  assert.equal(s.voltage,12.161);
  assert.equal(electric({...h,loadMilliwatts:27000}).labels.load,'27.00 W');
  const unplug=electric({...h,plugged:false});
  assert.equal(unplug.input,null);assert.equal(unplug.inputVoltage,null);
  assert.equal(unplug.load,3.41);assert.equal(unplug.labels.adapter,'— V  — W');
  assert.equal(electric({...h,instantMilliamps:0}).labels.power,'0.00 W');
  assert.equal(electric({...h,instantMilliamps:1e10}).current,1700);
});
test('live sensor absence does not become a zero, an old sample or a rated adapter wattage',()=>{
  const hidden=electric({present:false,millivolts:12100,loadMilliwatts:12000});
  assert.equal(hidden.labels.live,'— V  — W');
  assert.equal(electric({millivolts:11980,plugged:true,milliamps:-250}).labels.live,'11.98 V  Batt −3.00 W');
  const legacy=electric({millivolts:11000,plugged:true,milliamps:100,adapter:67});
  assert.equal(legacy.labels.live,'11.00 V  Batt +1.10 W');
  assert.equal(legacy.labels.liveZh,'11.00 V  电池 +1.10 W');
  assert.equal(legacy.labels.load,'— W');
  assert.equal(legacy.labels.input,'— W');
  assert.equal(electric({millivolts:0,milliamps:1000,loadMilliwatts:8105}).labels.voltage,'— V');
  assert.equal(electric({plugged:true,inputMilliwatts:12000}).labels.adapter,'— V  12.00 W');
  assert.equal(electric({millivolts:10600,plugged:true,milliamps:20}).labels.live,'10.60 V  Batt +0.21 W');
});
test('prior saves keep seven-column data and explicit menu choices across the upgrade',()=>{
  const old=[1000,52,30,-5,0,99,3];
  const a=restore({prefs:{statusStyle:'both'},history:[old]});
  assert.equal(a.prefs.statusStyle,'battery');
  assert.deepEqual(a.history[0],[...old,null,null,null,null,null]);
  assert.equal(restore({prefs:{statusStyle:'percent'}}).prefs.statusStyle,'percent');
  assert.equal(restore({prefs:{statusStyle:'both',meterInterval:1}}).prefs.statusStyle,'both');
  const f=fixture();
  assert.deepEqual(f.run().history[0].slice(7),[12.14,16.68,37.8,20.11,1740]);
  f.restart();assert.equal(f.run().history[0].length,12);
});

test('adapter ratings stay separate from measured input, even on battery',()=>{
  const raw={present:true,percent:60,plugged:true,ratedMV:20000,ratedMA:5000,adapter:100,
    lowPower:false,nominal:5856,condition:'fair'};
  const b=battery(raw);
  assert.equal(b.adapterA,5);assert.equal(b.adapterV,20);assert.equal(b.adapter,100);
  assert.equal(b.input,null);assert.equal(b.inputCurrent,null);assert.equal(b.inputVoltage,null);
  assert.equal(b.lowPower,false);assert.equal(b.nominal,5856);assert.equal(b.condition,'fair');
  const x=battery({...raw,plugged:false,condition:'other',ratedMA:0,lowPower:null});
  for(const k of ['adapterA','adapterV','adapter','input','inputCurrent','condition','lowPower'])assert.equal(x[k],null,k);
});
test('no operation can change the MagSafe light mode',()=>{
  for(const mode of ['disabled','enabled','always-off']){
    const f=fixture();
    f.config.controlMagSafeLED=mode;
    assert.equal(f.run().c.lightManaged,mode!=='disabled');
    for(const setting of ['enabled','always-off','disabled']) {
      assert.equal(f.run('led',setting).error,'invalid');
      assert.equal(f.pref('controlMagSafeLED',setting).error,'invalid');
    }
    f.run('limit',70);f.run('once','full');f.run('once','cancel');
    f.run('sleep');f.run('wake');f.run('limit',100);f.run('quit');
    assert.equal(f.config.controlMagSafeLED,mode);
    assert.ok(f.writes.every(([,path])=>!path.includes('led')));
  }
});
test('sustained high draw alerts are opt-in, gap-aware and never change charging',()=>{
  const f=fixture();f.service='intel';
  Object.assign(f.hardware,{plugged:false,charging:false,milliamps:-3000});
  const tick=(interval=15000,action='tick')=>{
    f.now+=interval;
    return f.run(action).events.filter(ev=>ev.code==='highDraw').length;
  };
  const quiet=n=>{for(let j=0;j<n;j++)assert.equal(tick(),0);};
  quiet(10);f.pref('drawAlert',25);quiet(10);f.pref('notifications',true);
  quiet(8);assert.equal(tick(90000),0);quiet(7);
  assert.equal(tick(1,'sleep'),0);assert.equal(tick(120000,'wake'),0);quiet(7);
  delete f.hardware.milliamps;quiet(1);f.hardware.milliamps=-3000;quiet(8);
  assert.equal(tick(),1);quiet(4);f.hardware.milliamps=0;quiet(4);
  f.hardware.milliamps=-3000;quiet(15);
  f.hardware.plugged=true;quiet(45);f.hardware.plugged=false;quiet(8);assert.equal(tick(),1);
  f.pref('drawAlert',0);quiet(10);assert.deepEqual(f.writes,[]);
  for (const bad of ['10',3,Infinity,200,-5])assert.equal(f.pref('drawAlert',bad).error,'invalid');
});
test('new measurement preferences are validated and stay independent of a backend',()=>{
  const f=fixture();f.service='intel';
  for (const [key,def] of Object.entries({motion:true,showApps:true,popoverFlow:true,popoverReadings:false})){
    assert.equal(f.run().prefs[key],def);
    assert.equal(f.pref(key,1).error,'invalid');
    f.pref(key,!def);f.restart();assert.equal(f.run().prefs[key],!def);
  }
  assert.deepEqual(f.writes,[]);
});
