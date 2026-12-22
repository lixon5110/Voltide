'use strict';
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {create}=require('../../Core/engine.js');
const [socket,variant]=process.argv.slice(2);
const hw={present:true,plugged:true,charging:true,percent:72,temp:3080};
const step=create(null,(method,path,body)=>{
  const reply=spawnSync(process.env.VOLTIDE_REQUEST,[socket,method,path,body==null?'':JSON.stringify(body)],{encoding:'utf8',timeout:5000});
  if(reply.status!==0){
    console.error({method,path,body,status:reply.status,out:reply.stdout,stderr:reply.stderr});
    return {ok:false,error:'rejected'};
  }
  return {ok:true,data:JSON.parse(reply.stdout)};
},()=>true);
function run(type='tick',value,key){
  const s=step({hardware:hw,service:'managed',now:Date.now(),action:{type,value,key}});
  assert.ok(s.c,'unavailable: '+s.connection);
  assert.equal(s.error,null,[variant,type,value,s.error].join(' '));
  return s;
}
const c=run().c;
const expected={legacy:'legacy',tahoe:'legacy',firmware:'firmware',native:'native',exact:'native'};
assert.equal(c.mode,expected[variant]);
assert.equal(c.limit,80);
if(c.delta!=null)assert.equal(c.delta,5);
if(c.sleep){assert.equal(c.beforeSleep,true);assert.equal(c.idle,false);}
assert.equal(run('limit',85).c.limit,85);
if(variant==='exact'){
  assert.equal(c.limits.length,91);
  assert.equal(run('limit',71).c.limit,71);
  assert.equal(run('limit',85).c.limit,85);
}
if(c.delta!=null)assert.equal(run('delta',5).c.delta,5);
if(c.led)assert.equal(run('led','enabled').c.led,'enabled');
if(c.sleep){
  assert.equal(run('idle',true).c.idle,true);
  assert.equal(run('beforeSleep',true).c.beforeSleep,true);
}
assert.equal(run('once','full').c.once,100);
assert.equal(run('once','cancel').c.once,0);
if(c.mode==='legacy'){
  assert.equal(run('once','limit').c.once,85);
  run('once','cancel');
  run('pref',true,'heat');
  hw.temp=3800;
  assert.equal(run().c.limit,72);
  hw.temp=3200;
  assert.equal(run().c.limit,85);
}
if(c.adapterOn===true){
  const d=run('drain',55);
  assert.equal(d.c.adapterOn,false);
  assert.ok(d.c.adapterUntil>d.now);
  assert.equal(run('drain','stop').c.adapterOn,true);
}
if(c.calibration){
  const active=run('calibration','start').c;
  assert.equal(active.calibration.phase,'DischargeToThreshold');
  if(active.calibration.canPause){
    assert.equal(run('calibration','pause').c.calibration.paused,true);
    assert.equal(run('calibration','resume').c.calibration.paused,false);
  }
  assert.equal(run('calibration','cancel').c.calibrating,false);
}
assert.equal(run('limit',100).c.limit,100);
console.log('Voltide + batt v0.10.0 passed on simulated profile '+variant+'.');
