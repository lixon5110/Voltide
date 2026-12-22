// Offline preview only. No part of this adapter is packaged in Voltide.app.
(() => {
  const q=new URLSearchParams(location.search);
  const f=voltidePreview(q);
  function postMessage({type,value,key,id}){
    if(type==='panelHeight') {document.documentElement.dataset.panelHeight=String(value);return;}
    if(type==='page')return;
    let ack={type,id};let snapshot;
    switch(type) {
      case 'window': location.hash=''; location.reload();return;
      case 'ready': case 'refresh': snapshot=f.run('refresh');break;
      case 'install':case 'uninstall':case 'quit':case 'repo':case 'batterySettings':
      case 'activityMonitor':case 'exportTrace':case 'export':case 'login':ack.error='preview';snapshot=f.run('refresh');break;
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
