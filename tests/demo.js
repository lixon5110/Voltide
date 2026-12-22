// Offline preview only. No part of this adapter is packaged in Voltide.app.
(() => {
  const q=new URLSearchParams(location.search);
  const f=voltideFixture();
  const now=new Date(2026,3,6,18,0).getTime();
  f.now=now;
  f.host.preview=true;
  if(q.has('en')) f.host.zh=false;
  const history=q.has('empty')?[]:voltideHistory(now);
  f.store={history,prefs:{appearance:q.has('dark')?'dark':'light',heat:true},owner:'managed',
    log:[{time:now-33*60000,code:'connected'},{time:now-4*3600000,code:'reached',value:80}]};
  if(q.has('missing'))f.service='missing';
  if(q.has('intel')){f.service='intel';f.host.silicon=false;f.host.chip='Intel Core i7';}
  if(q.has('desktop')){f.service='missing';f.hardware={present:false};f.host.device='Mac';}
  if(q.has('firmware')) Object.assign(f.caps,{chargeControlMode:'firmware',sleepHooks:false});
  if(q.has('native'))Object.assign(f.caps,{chargeControlMode:'native',supportedLimits:[80,85,90,95,100],sleepHooks:false,calibration:false,adapterControl:false});
  f.restart();
  function postMessage({type,value,key,id}){
    let ack={type,id};let snapshot;
    switch(type) {
      case 'window': location.hash=''; location.reload();return;
      case 'ready': case 'refresh': snapshot=f.run('refresh');break;
      case 'install':case 'uninstall':case 'quit':case 'repo':case 'batterySettings':
      case 'export':case 'login':ack.error='preview';snapshot=f.run('refresh');break;
      default: snapshot=f.run(type,value,key);
    }
    if(type==='ready'&&q.has('page'))ack.page=q.get('page');
    setTimeout(()=>window.VoltideUI.receive(snapshot,ack),type==='ready'?0:45);
  }
  window.webkit={messageHandlers:{voltide:{postMessage}}};
  window.demoFixture=f;
  window.addEventListener('DOMContentLoaded',()=>{
    if(location.hash==='#menu')return;
    const lights=document.createElement('div');
    lights.className='demoLights';
    lights.style.cssText='position:fixed;top:15px;left:17px;display:flex;gap:8px;z-index:1;pointer-events:none';
    for(const c of ['#ff6058','#ffbd44','#27c840']){
      const el=document.createElement('i');
      el.style.cssText='display:block;width:12px;height:12px;border-radius:6px;box-shadow:inset 0 0 0 .5px #0001;background:'+c;
      lights.append(el);
    }
    document.body.append(lights);
  });
})();
