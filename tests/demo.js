// Offline preview only. No part of this adapter is packaged in Voltide.app.
(() => {
  const q=new URLSearchParams(location.search);
  const f=voltideFixture();
  const now=new Date(2026,3,6,18,0).getTime();
  f.now=now;
  f.host.preview=true;
  if(q.has('en')) f.host.zh=false;
  const points=[[0,79],[1.6,76],[2.1,70],[3.15,61],[4.1,56],[4.9,46],[5.25,45],
    [6.45,79],[6.6,80],[10,79],[11,78],[12.6,78],[13.5,68],[14.2,65],[15.5,49],
    [16.8,42],[17.5,34],[18.1,28],[18.3,28],[20,78],[20.4,80],[21.2,79],[21.8,71],
    [22,69],[22.55,64],[23.13,56],[23.45,55],[24,72]];
  function sample(hours){
    const index=Math.max(1,points.findIndex(([h])=>h>=hours));
    const [a,pa]=points[index-1],[b,pb]=points[index];
    const pct=Math.round(pa+(hours-a)/(b-a)*(pb-pa));
    const rate=(pb-pa)/(b-a)*.68;
    const w=rate>2?rate:rate< -2?rate:0;
    return [pct,Math.round((29.2+Math.sin(hours*3)*1.7+Math.abs(w)*.18)*10)/10,Math.round(w*10)/10,+(w>=0),96,126];
  }
  const history=[];
  if(!q.has('empty')) for(let i=2016;i>=0;i--){
    const ms=i*300000;
    const row=sample((288-i%288)/12);
    if(i>288) row[1]=Math.round((row[1]+Math.sin(i/10))*10)/10;
    history.push([now-ms,...row]);
  }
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
