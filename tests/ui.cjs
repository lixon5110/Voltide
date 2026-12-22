'use strict';
const {readFileSync} = require('node:fs');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const {webkit,chromium} = require('playwright');
const inject=['Core/engine.js','tests/fixture.js','tests/demo.js'].map(p=>readFileSync(p,'utf8')).join('\n');
const url=pathToFileURL(path.resolve('UI/index.html')).href;
const bad=[];
let browser;
const run=async()=>{
  browser=process.env.BROWSER==='chromium'?await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'}):await webkit.launch();
  const page=await browser.newPage({viewport:{width:1064,height:690},reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>{console.error('JS',String(e));bad.push(String(e));});
  page.on('request',r=>{if(/^https?:/.test(r.url())) bad.push('unexpected network');});
  await page.addInitScript({content:inject});
  await page.addInitScript({path:require.resolve('axe-core/axe.min.js')});
  const visit=async(q='')=>{
    await page.goto(url+q);
    await page.locator(q.includes('#menu')?'.menuPanel':'nav').waitFor();
  };
  const idle=async()=>{await page.locator('#app:not([aria-busy])').waitFor();};
  const act=async(type,value)=>{
    if(type==='metric'){await page.selectOption('[data-select=metric]',value);await idle();return;}
    const selector='[data-act="'+type+'"]'+(value==null?'':'[data-val="'+value+'"]');
    await page.locator(selector).first().click();
    await idle();
  };
  const text=selector=>page.locator(selector).first().textContent();
  const audit=async(label)=>{
    const a11y=await page.evaluate(async()=>{
      const result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return result.violations.map(v=>[v.id,v.nodes.map(n=>[n.target.join('/'),n.failureSummary]).slice(0,3)]);
    });
    if(a11y.length) bad.push([label,a11y]);
    console.log(label, a11y.length?'WCAG violations: '+JSON.stringify(a11y):'WCAG checks passed');
  };
  const layout=async(label)=>{
    const errors=await page.evaluate(()=>{
      const out=[];
      for (const el of document.querySelectorAll('.navitem,.caption,.row,.card,.menuBody,.schedule,button,header,.stat,.actions,.dialogFoot,.inlineFoot,.presets,.rowText,.percent,.spec,.spec dl>div,.nowReading,.traceControls,.energySummary,.measure,.sideglass,.traceCard,.inlineControl,.levelMeter,.menuTop,.menuPanel,.statusLine,.factsLine,.controlTop')) {
        if(!el.offsetHeight) continue;
        if(el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+4)
          out.push([el.className||el.tagName,(el.textContent||'').slice(0,24),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
      }
      const block=document.querySelector('.content');
      if(block && block.scrollWidth>block.clientWidth+1)out.push(['page too wide',block.scrollWidth,block.clientWidth]);
      const nav=document.querySelector('nav'),tools=document.querySelector('.globalTools');
      if(nav&&tools&&nav.getBoundingClientRect().bottom+2>tools.getBoundingClientRect().top)out.push('toolbar overlap');
      const flow=document.querySelector('.flowArt');
      if(flow){
        const bounds=flow.getBoundingClientRect();
        for(const item of flow.querySelectorAll('text')){
          const box=item.getBoundingClientRect();
          if(box.left < bounds.left-.5 || box.right > bounds.right+.5)
            out.push(['reading clipped',item.textContent,box.width]);
        }
      }
      return out;
    });
    if(errors.length)bad.push([label,errors]);
  };
  await visit();
  await audit('daylight');await layout('daylight');
  assert.equal(await page.locator('.spec').count(),3);
  assert.equal(await page.locator('.traceCanvas').count(),6);
  assert.match(await text('.appList'),/Terminal/);
  const oldY=(await page.locator('.sideglass').boundingBox()).y;
  await page.locator('.trace-voltage').scrollIntoViewIfNeeded();
  assert.equal((await page.locator('.sideglass').boundingBox()).y,oldY);
  await page.locator('.trace-voltage').click();
  assert.equal(await text('[data-result=current]'),'12.14 V');
  await act('liveMetric','watts');
  assert.equal(await text('[data-result=current]'),'+21.12 W');
  assert.match(await text('[data-result=incoming]'),/Wh/);
  assert.ok((await text('[data-result=average]')).includes(' W'));
  const power=page.locator('.trace-watts');
  await power.hover();assert.ok(await power.locator('.scrubber').isVisible());
  await power.focus();await power.press('Home');const stamp=await text('.scrubber time');
  await power.press('ArrowRight');assert.notEqual(await text('.scrubber time'),stamp);
  await page.mouse.move(0,0);await power.press('Tab');
  await page.selectOption('[data-select=minutes]','30');
  assert.equal(await text('[data-result=covered]'),'30 分钟');
  await audit('power');await layout('power');
  for(const k of ['voltage','input','inputVoltage','load','temperature','current']) {
    await act('liveMetric',k);
    assert.ok((await text('[data-result=average]'))!=='—');
  }
  await act('go','popover');await act('popoverReadings');assert.ok(await page.locator('.readingBar').isVisible());
  await act('popoverFlow');assert.equal(await page.locator('.flowArt').count(),0);
  await act('motion');assert.ok(await page.locator('html.still').count());
  await act('motion');await act('go','overview');
  assert.equal(await text('.percent'),'72%');assert.equal(await text('.limitValue'),'80%');
  assert.equal(await text('[data-live=voltage]'),'12.14 V');
  assert.equal(await text('[data-live=current]'),'+1.74 A');
  assert.equal(await page.locator('.flowArt.split .ribbon').count(),2);
  await act('pick');await act('pickLimit',70);
  assert.equal(await text('.limitValue'),'70%');
  await page.locator('#meterLimit').press('ArrowRight');await idle();
  assert.equal(await text('.limitValue'),'71%');
  await act('go','control');await act('sailing');assert.equal(await page.locator('[data-act=sailing]').getAttribute('aria-checked'),'false');
  await act('limit',80);await act('go','overview');await act('once','full');
  assert.equal(await text('[data-act=once]'),'取消临时充电');
  await act('pick');await act('pickLimit',90);assert.ok(await page.locator('dialog').isVisible());await act('close');
  assert.equal(await text('.limitValue'),'80%');
  await act('once','cancel');
  await act('askDrain');await page.locator('#drainRange').press('ArrowLeft');await act('confirm');
  assert.ok((await text('.state')).includes('主动放电'));
  await act('stopDrain');assert.ok((await text('.state')).includes('正在充电'));
  await act('go','health');
  assert.equal(await page.locator('.plot.voltage').count(),1);
  await act('range',6);await page.locator('.plot').hover();
  assert.ok(await page.locator('.cross').isVisible());
  await act('range',168);await act('go','menubar');
  assert.equal(await text('.statusSample'),'12.14 V  +21.12 W');
  await page.locator('[data-select=statusStyle]').selectOption('live');await idle();
  assert.equal(await text('.statusSample'),'12.14 V  16.45 W');
  await page.locator('[data-select=statusStyle]').selectOption('battery');await idle();
  assert.equal(await text('.statusSample'),'12.14 V  +21.12 W');
  await act('showLevel');await act('meterInterval',2);
  await page.locator('[data-select=statusStyle]').selectOption('inputVoltage');await idle();
  assert.equal(await text('.statusSample'),'72%  20.11 V');
  await page.locator('[data-select=statusStyle]').selectOption('adapter');await idle();
  assert.equal(await text('.statusSample'),'72%  20.11 V  37.57 W');
  await act('go','settings');await act('appearance','dark');await act('go','overview');
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.mouse.move(0,0);await audit('moonlight');
  await act('go','control');
  await page.locator('[data-select=threshold]').selectOption('39');await idle();
  await act('heat');assert.equal(await page.locator('[data-select=threshold]').count(),0);
  assert.equal(await page.locator('[data-select=led]').count(),0);await audit('control');
  await act('go','sleep');await act('beforeSleep');await act('idle');await audit('sleep');
  await act('go','health');await act('metric','temp');await act('metric','watts');
  assert.equal(await page.locator('.plot.watts').count(),1);await audit('insights');
  await act('metric','input');await act('metric','load');await act('metric','level');
  await act('go','overview');
  assert.match(await text('.flow'),/16\.45 W/);
  assert.equal(await page.locator('.ribbon').count(),2);
  await page.evaluate(()=>Object.assign(demoFixture.hardware,{plugged:false,charging:false,milliamps:-1200}));
  await act('refresh');
  assert.equal(await page.locator('.flowArt.battery .ribbon').count(),1);
  await page.evaluate(()=>Object.assign(demoFixture.hardware,{plugged:true,charging:true,milliamps:1740}));
  await act('refresh');
  await act('go','tasks');await act('editRule');
  await page.locator('#when').fill('09:45');await page.locator('[data-select=ruleLimit]').selectOption('65');
  await act('day',6);await act('confirm');
  assert.equal(await text('.schedule time'),'09:45');assert.match(await text('.schedule h3'),/65%/);
  await act('flipRule');assert.equal(await page.locator('.schedule .switch').getAttribute('aria-checked'),'false');
  await act('editRule');await page.locator('#when').fill('09:45');await act('confirm');
  assert.ok(await page.locator('.formError').isVisible());await page.keyboard.press('Escape');
  await act('deleteRule');await act('confirm');assert.equal(await page.locator('.schedule').count(),0);
  await act('go','calibrate');await act('cal','start');await act('confirm');
  assert.equal(await page.locator('.current').count(),1);
  await act('cal','pause');await act('cal','resume');await act('cal','cancel');
  await act('go','settings');await act('notifications');
  await page.selectOption('[data-select=drawAlert]','30');await idle();
  assert.equal(await page.locator('[data-select=drawAlert]').inputValue(),'30');await act('record');await act('erase');await act('confirm');
  await page.locator('[data-select=language]').selectOption('en');await idle();
  assert.equal(await text('h1'),'Settings');
  await audit('settings');
  await act('go','health');assert.ok(await page.locator('.emptyPlot').isVisible());
  await act('log');assert.ok(await page.locator('dialog').isVisible());await act('close');
  console.log('Charging, overrides, discharge, charts, schedules, calibration, language and data management passed');
  for(const [width,height,q] of [[646,516,'?en'],[748,578,'?dark'],[700,551,'?native&en'],[658,533,'?exact'],[646,520,'?native&en&apple'],[748,578,'?missing&empty'],[646,516,'?intel&en&empty'],[880,700,'?desktop&empty'],[1240,870,'?firmware'],[646,516,'?en&mix'],[646,516,'?ja'],[646,516,'?ja&hold'],[646,516,'?ja&battery'],[646,516,'?ja&intel&empty'],[646,516,'?ja&missing&empty'],[646,516,'?ja&mix'],[690,563,'?ja&native&dark']]){
    await page.setViewportSize({width,height});await visit(q);
    await layout(q+' overview');
    if(q.includes('exact')){
      assert.match(await text('.connection'),/等待系统生效/);
      await act('go','control');
      assert.equal(await page.locator('.presets button').count(),5);
      assert.equal(await page.locator('#limit').getAttribute('max'),'70');
      await page.locator('#limit').press('ArrowRight');await idle();
      assert.equal(await text('.limitValue'),'81%');
    }
    if(q.includes('apple')) assert.match(await text('.connection'),/macOS top-up/);
    for(const v of ['control','health','calibrate','tasks','power','sleep','shortcuts','popover','menubar','settings']){
      await act('go',v);await layout(q+' '+v);
    }
    if(q.includes('missing')||q.includes('desktop')||q.includes('intel')){
      assert.equal(await page.locator('#limit').count(),0);
      assert.equal(await page.evaluate(()=>window.demoFixture.writes.length),0);
    }
    console.log('Layout',width,height,q);
  }
  await visit('?ja');
  assert.equal(await text('.state'),'充電中');
  await act('go','control');assert.equal(await text('.quick p'),'80%まであと約16分');
  await act('go','tasks');await act('editRule');
  assert.deepEqual(await page.locator('.days button').allTextContents(),['月','火','水','木','金','土','日']);
  await act('close');await act('go','settings');await audit('Japanese settings');
  for(const [code,title] of [['en','Settings'],['zh','设置'],['ja','設定'],['auto','設定']]) {
    await page.locator('[data-select=language]').selectOption(code);await idle();
    assert.equal(await text('h1'),title);
  }
  await page.setViewportSize({width:900,height:650});
  for (const q of ['?missing&empty','?intel&en&empty']) {
    await visit(q);
    await act('go','health');await act('metric','level');assert.match(await text('.firstPoint'),/72%/);
    await page.evaluate(()=>{demoFixture.now+=300000;demoFixture.hardware.percent=74;});
    await act('refresh');
    assert.equal(await page.locator('.plot').count(),1);
    await act('go','overview');await act('alerts');await act('notifications');
    await page.locator('[data-select=reminder]').selectOption('85');await idle();
    assert.equal(await page.locator('[data-select=reminder]').inputValue(),'85');
    assert.equal(await page.evaluate(()=>window.demoFixture.writes.length),0);
    await layout(q+' reminders');await audit(q+' reminders');
  }
  await page.setViewportSize({width:402,height:280});
  await visit('?#menu');await layout('menu');
  const collisions=await page.evaluate(()=>{
    const bad=[];
    for (const percent of [2,11,22,23,30,49,60,72,80,99,100]) {
      state.b.percent=percent;paint();
      for(let n=30;n<=100;n+=2) {
        previewTarget(n);
        const value=document.querySelector(percent<23?'.outsideLevel':'.levelSymbol').getBoundingClientRect();
        const marker=document.querySelector('.limitMark').getBoundingClientRect();
        if(value.right+2>marker.left&&value.left-2<marker.right) bad.push({percent,n});
      }
    }
    return bad;
  });
  assert.deepEqual(collisions,[]);
  await visit('?#menu');
  await act('pick');await act('pickLimit',90);assert.equal(await text('.limitValue'),'90%');
  await act('askDrain');await page.setViewportSize({width:402,height:324});
  await act('confirm');await act('stopDrain');await page.setViewportSize({width:402,height:280});
  await audit('menu');
  await visit('?ja#menu');await layout('menu ja');await audit('Japanese menu');
  await act('askDrain');await page.setViewportSize({width:402,height:324});
  assert.match(await text('.dialogText'),/30分/);await layout('discharge dialog ja');
  await act('close');await page.setViewportSize({width:402,height:280});
  await visit('?ja&native#menu');await layout('menu ja native');
  await visit('?ja&intel#menu');await layout('menu ja Intel');
  await visit('?ja&missing#menu');await layout('menu ja first run');
  await visit('?en&dark#menu');await layout('menu en');
  await visit('?intel&en#menu');await layout('intel menu');
  await visit('?empty&missing#menu');await layout('setup menu');
  for(const [mode,shape,lines] of [
    ['hold','adapter',1],['battery','battery',1],['mix','merge',2],['managed','split',2],
    ['low','battery',1],['absent','split',2],['desktop','empty',0]]) {
    const h=lines>1?280:204;
    await page.setViewportSize({width:402,height:h});
    await visit('?en&'+mode+'#menu');
    assert.equal(await page.locator('.ribbon').count(),lines);
    assert.equal(await page.locator('html').getAttribute('data-panel-height'),String(h));
    if(lines)assert.equal(await page.locator('.flowArt.'+shape).count(),1);
    await layout('panel '+mode);
    if(mode==='mix'){
      assert.match(await text('.flow'),/22\.91 W/);assert.match(await text('.flow'),/3\.41 W/);
    }
  }
  await page.setViewportSize({width:402,height:280});
  await visit('?native#menu');
  await page.locator('#meterLimit').press('ArrowRight');await idle();
  assert.equal(await text('.limitValue'),'85%');
  const bounds=await page.locator('#meterLimit').boundingBox();
  await page.mouse.move(bounds.x+bounds.width*.85,bounds.y+16);await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width*.951,bounds.y+16);
  await page.mouse.up();await idle();assert.equal(await text('.limitValue'),'95%');
  await visit('?#menu');
  await act('pick');
  await page.evaluate(()=>{
    window.VoltideUI.live(Voltide.electric({plugged:true,inputMilliwatts:22910,
      millivolts:12161,milliamps:-280,loadMilliwatts:27000}));
  });
  assert.ok(await page.locator('dialog').isVisible());
  assert.equal(await page.locator('.flowArt.merge').count(),1);await act('close');
  await page.evaluate(()=>VoltideUI.live(Voltide.electric({plugged:true,loadMilliwatts:121200,millivolts:12122,milliamps:0})));
  assert.match(await text('.flow'),/121\.20 W/);
  assert.equal(await page.locator('html').getAttribute('data-panel-height'),'204');
  await page.evaluate(()=>VoltideUI.live(Voltide.electric({plugged:true,loadMilliwatts:132200,inputMilliwatts:141000,millivolts:12550,milliamps:714})));
  await layout('high input');
  assert.equal(await page.evaluate(()=>demoFixture.writes.length),0);
  await page.setViewportSize({width:748,height:578});
  for(const [q,reading] of [['?intel','12.14 V  电池 +21.12 W'],['?intel&en','12.14 V  Batt +21.12 W'],['?intel&ja','12.14 V  電池 +21.12 W']]) {
    await visit(q);await act('go','menubar');
    await page.selectOption('[data-select=statusStyle]','live');await idle();
    await page.evaluate(()=>VoltideUI.live(Voltide.electric({plugged:true,millivolts:12140,milliamps:1740})));
    assert.equal(await text('.statusSample'),reading);
    assert.equal(await page.evaluate(()=>demoFixture.writes.length),0);
  }
  console.log('Live readings, fallback display, panel resizing, mixed power, no sensors and drag-to-limit passed.');
  assert.deepEqual(bad,[]);
  console.log('WebKit integration passed, including offline-only loading.');
};
run().catch(e=>{console.error(e);console.error('All problems:',JSON.stringify(bad));process.exitCode=1;})
  .finally(async()=>{if(browser)await browser.close();});
