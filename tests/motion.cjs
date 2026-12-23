'use strict';
// Deliberately sample much faster than the meter. An interrupted animation
// must be able to change direction without replacing its running nodes.
const {readFileSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
const {webkit}=require('playwright');
const inject=['Core/engine.js','tests/fixture.js','tests/demo.js'].map(p=>readFileSync(p,'utf8')).join('\n');
const url=pathToFileURL(resolve('UI/index.html')).href;

(async()=>{
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({viewport:{width:1064,height:690},reducedMotion:'no-preference'});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript({content:inject});
    await page.goto(url);
    await page.locator('.trace-watts .lineTrace').waitFor({state:'attached'});
    await page.evaluate(()=>{
      window.nextFrame=()=>new Promise(r=>requestAnimationFrame(r));
      window.sample=(n,refresh=false)=>{
        const f=demoFixture;
        const current=Math.round(1510+650*Math.sin(n/2));
        const load=37000-Math.round(current*12.14);
        Object.assign(f.hardware,{milliamps:current,loadMilliwatts:load,inputMilliwatts:37000});
        f.now+=1000;
        const b=Voltide.electric(f.hardware);
        const row=[f.now,b.watts,b.voltage,b.current,b.load,b.input,b.inputVoltage,b.inputCurrent,+b.estimatedLoad,b.temperature,1];
        VoltideUI.live(b,row);
        if(refresh)VoltideUI.receive(f.run('refresh'));
      };
    });
    // Compare a normal 1 Hz run to the host's rAF cadence. Hosted screen
    // refresh varies, so only functional continuity is a hard assertion.
    const ordinary=await page.evaluate(async()=>{
      await document.fonts.ready;
      let last=await nextFrame();
      const run=async(withMeter,duration)=>{
        const times=[],begin=last;
        let due=begin,samples=0;
        while(last-begin<duration){
          if(withMeter&&last>=due){
            sample(++samples);
            due=last+1000;
          }
          const now=await nextFrame();
          times.push(now-last);last=now;
        }
        times.sort((a,b)=>a-b);
        return {samples,frames:times.length,p50:Math.round(times[times.length>>1]),p95:Math.round(times[Math.floor(times.length*.95)])};
      };
      return {ambient:await run(false,920),oneSecond:await run(true,3430)};
    });
    console.log('Dashboard frame intervals (ms)',ordinary);
    const stats=await page.evaluate(async()=>{
      await document.fonts.ready;
      await nextFrame();
      const beam=$('.ribbon .beam'),pulse=beam.getAnimations()[0],rail=$('.sideglass');
      const line=$('.trace-watts .lineTrace'),start=line.getAttribute('d');
      const fork=$('.ribbon > path'),clip=$('.ribbon clipPath path');
      const path=new Set(),label=new Set(),delays=[];
      const first=pulse?.currentTime;
      let retained=true,matched=true,previous=await nextFrame();
      for(let i=0;i<85;i++){
        if(i%5===0)sample(i/5,i%20===0);
        const now=await nextFrame();
        delays.push(now-previous);previous=now;
        retained &&= rail===$('.sideglass') && beam===$('.ribbon .beam') && line===$('.trace-watts .lineTrace')
          && pulse===beam.getAnimations()[0] && fork===$('.ribbon > path');
        const d=fork.getAttribute('d');
        matched &&= d===clip.getAttribute('d');
        path.add(d);label.add($('.ribbon .flowValue').getAttribute('y'));
      }
      delays.sort((a,b)=>a-b);
      return {retained,matched,frames:delays.length,p50:Math.round(delays[42]),p95:Math.round(delays[80]),
        continuous:pulse?.currentTime>first,drawn:line.getAttribute('d')!==start,shapes:path.size,labels:label.size};
    });
    console.log('WebKit stress sample · frame intervals in ms',stats);
    for(const key of ['retained','matched','drawn','continuous'])assert.equal(stats[key],true,key);
    assert.ok(stats.shapes>12&&stats.labels>12);
    const transitions=await page.evaluate(async()=>{
      const rail=$('.sideglass');
      for(const section of ['health','overview','power','shortcuts','overview','power']){
        VoltideUI.go(section);
        await nextFrame();
      }
      const pageIn=$('.page').getAnimations().length>0;
      const cursor=$('.traceCanvas');
      cursor.focus();
      cursor.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
      const tooltip=$('.scrubber').textContent;
      sample(18,true);
      return {rail:rail===$('.sideglass'),pageIn,active:$('.navitem[aria-current]').dataset.val,
        focus:cursor===document.activeElement,stableTooltip:tooltip===$('.scrubber').textContent&&!$('.scrubber').hidden};
    });
    assert.deepEqual(transitions,{rail:true,pageIn:true,active:'power',focus:true,stableTooltip:true});
    const tabs=await page.evaluate(async()=>{
      for(const key of ['current','temperature','input','voltage']){
        document.querySelector('[data-act=liveMetric][data-val='+key+']').click();
        await nextFrame();
      }
      return [document.querySelector('.traceCanvas').dataset.key,
              document.querySelector('[data-result=current]').textContent,
              document.querySelectorAll('.tabPill').length];
    });
    assert.deepEqual(tabs,['voltage','12.14 V',7]);
    const health=await page.evaluate(async()=>{
      VoltideUI.go('health');
      await nextFrame();
      const arc=$('.scoreRing .scoreInk'),initial=arc.getAnimations().find(e=>e.animationName==='scoreSweep');
      const scoring=$('.scoreCard');
      VoltideUI.receive(demoFixture.run('tick'));
      const retained=!!initial&&arc===$('.scoreRing .scoreInk')&&arc.getAnimations().includes(initial);
      for(const period of [6,168,24,6]){
        document.querySelector('[data-act=range][data-val="'+period+'"]').click();
        await nextFrame();
      }
      const pill=$('.chart [aria-pressed=true] .tabPill');
      return {retained,same:scoring===$('.scoreCard'),pill:pill.getAnimations().length,
        reveal:$('.plot .graph').getAnimations().length,period:$('.plot').dataset.hours};
    });
    assert.deepEqual(health,{retained:true,same:true,pill:1,reveal:1,period:'6'});
    const opening=await page.evaluate(async()=>{
      VoltideUI.go('overview');
      for(const milliamps of [0,-360,0,1570]){
        demoFixture.hardware.milliamps=milliamps;
        VoltideUI.receive(demoFixture.run('tick'));
        await nextFrame();
      }
      return [$('.flowArt').classList.contains('split'),$('.ribbon.in').getAnimations().length];
    });
    assert.deepEqual(opening,[true,1]);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!canMove());
    await page.waitForFunction(()=>!document.getAnimations().length&&!moving.size);
    const reduce=await page.evaluate(async()=>{
      VoltideUI.go('health');await nextFrame();
      document.querySelector('[data-act=range][data-val="24"]').click();
      if(document.getAnimations().length)throw Error('reduced-motion score or history transition');
      VoltideUI.go('overview');await nextFrame();
      sample(20);const path=$('.ribbon > path').getAttribute('d');
      await nextFrame();
      return [document.getAnimations().length, path===$('.ribbon > path').getAttribute('d')];
    });
    assert.deepEqual(reduce,[0,true]);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>VoltideUI.receive(demoFixture.pref('motion',false)));
    assert.equal(await page.evaluate(()=>canMove()||document.getAnimations().length),0);
    await page.setViewportSize({width:402,height:280});await page.goto(url+'?managed#menu');
    await page.locator('.menuPanel .flowArt.split').waitFor();
    await page.locator('[data-act=pick]').click();
    const retained=await page.evaluate(async()=>{
      const overlay=document.querySelector('dialog');
      const host=document.querySelector('.menuPanel');
      const band=document.querySelector('.ribbon .beam');
      const pulse=band.getAnimations()[0];
      for(let i=0;i<18;i++){
        const f=demoFixture;
        f.hardware.loadMilliwatts=11000+Math.round(10000*(1+Math.sin(i/3)));
        f.now+=1000;VoltideUI.live(Voltide.electric(f.hardware));
        if(i%4===0)VoltideUI.receive(f.run('tick'));
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      const held=overlay.open&&host===document.querySelector('.menuPanel')&&pulse&&
        pulse===document.querySelector('.ribbon .beam').getAnimations()[0];
      VoltideUI.active(false);
      const paused=!overlay.open && !canMove();
      VoltideUI.active(true);
      return {held:!!held,paused,resumed:canMove()};
    });
    assert.deepEqual(retained,{held:true,paused:true,resumed:true});
    assert.deepEqual(errors,[]);
    console.log('Continuous flow, matched clips, navigation, cursor retention and both motion preferences passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
