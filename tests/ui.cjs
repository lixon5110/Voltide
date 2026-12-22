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
  const page=await browser.newPage({viewport:{width:1076,height:764},reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  page.on('pageerror',e=>{console.error('JS',String(e));bad.push(String(e));});
  page.on('request',r=>{if(/^https?:/.test(r.url())) bad.push('unexpected network');});
  await page.addInitScript({content:inject});
  await page.addInitScript({path:require.resolve('axe-core/axe.min.js')});
  const visit=async(q='')=>{
    await page.goto(url+q);
    await page.locator(q.includes('#menu')?'.menuPanel':'aside').waitFor();
  };
  const idle=async()=>{await page.locator('#app:not([aria-busy])').waitFor();};
  const act=async(type,value)=>{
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
      for (const el of document.querySelectorAll('.navitem,.caption,.row,.card,.menuBody,.schedule,button,header,.stat,.actions,.dialogFoot,.inlineFoot,.presets,.rowText,aside,.percent,.hero')) {
        if(!el.offsetHeight) continue;
        if(el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+4)
          out.push([el.className||el.tagName,(el.textContent||'').slice(0,24),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
      }
      const block=document.querySelector('.dashboard')?.parentElement.parentElement;
      if(block && block.scrollHeight>block.clientHeight+1) out.push(['dashboard-scrolled',block.scrollHeight,block.clientHeight]);
      return out;
    });
    if(errors.length)bad.push([label,errors]);
  };
  await visit();
  await audit('daylight');
  assert.equal(await text('.percent'),'72%');assert.equal(await text('.limitValue'),'80%');
  await act('limit',70);
  assert.equal(await text('.limitValue'),'70%');
  await page.locator('#limit').press('ArrowRight');await idle();
  assert.equal(await text('.limitValue'),'71%');
  await act('sailing');assert.equal(await page.locator('[data-act=sailing]').getAttribute('aria-checked'),'false');
  await act('limit',80);await act('once','full');
  assert.equal(await text('[data-act=once]'),'取消临时充电');
  await act('limit',90);assert.ok(await page.locator('dialog').isVisible());await act('close');
  assert.equal(await text('.limitValue'),'80%');
  await act('once','cancel');
  await act('askDrain');await page.locator('#drainRange').press('ArrowLeft');await act('confirm');
  assert.ok((await text('.state')).includes('主动放电'));
  await act('stopDrain');assert.ok((await text('.state')).includes('正在充电'));
  await act('range',6);await page.locator('.plot').hover();
  assert.ok(await page.locator('.cross').isVisible());
  await act('range',168);await act('theme');
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.mouse.move(0,0);await audit('moonlight');
  await act('go','control');
  await page.locator('[data-select=threshold]').selectOption('39');await idle();
  await act('heat');assert.equal(await page.locator('[data-select=threshold]').count(),0);
  await act('beforeSleep');await act('idle');
  await page.locator('[data-select=led]').selectOption('always-off');await idle();
  await audit('control');await act('go','health');await act('metric','temp');await act('metric','watts');
  assert.equal(await page.locator('.plot.watts').count(),1);await audit('insights');
  assert.match(await text('.flow'),/16\.7W/);
  assert.equal(await page.locator('.flowLine.toRight').count(),2);
  await page.evaluate(()=>Object.assign(demoFixture.hardware,{plugged:false,charging:false,milliamps:-1200}));
  await act('refresh');
  assert.equal(await page.locator('.flowLine.toLeft').count(),1);
  assert.equal(await page.locator('.flowLine.idle').count(),1);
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
  await act('go','settings');await act('notifications');await act('record');await act('erase');await act('confirm');
  await page.locator('[data-select=language]').selectOption('en');await idle();
  assert.equal(await text('h1'),'Settings');
  await audit('settings');
  await act('go','overview');assert.ok(await page.locator('.emptyPlot').isVisible());
  await act('log');assert.ok(await page.locator('dialog').isVisible());await act('close');
  console.log('Charging, overrides, discharge, charts, schedules, calibration, language and data management passed');
  for(const [width,height,q] of [[884,630,'?en'],[900,640,'?dark'],[950,700,'?native&en'],[900,640,'?exact'],[945,655,'?native&en&apple'],[1076,764,'?missing&empty'],[1024,700,'?intel&en&empty'],[1200,820,'?desktop&empty'],[1500,1050,'?firmware']]){
    await page.setViewportSize({width,height});await visit(q);
    await layout(q+' overview');
    if(q.includes('exact')){
      assert.equal(await page.locator('.presets button').count(),5);
      assert.match(await text('.connection'),/等待系统生效/);
      assert.equal(await page.locator('#limit').getAttribute('max'),'70');
    }
    if(q.includes('apple')) assert.match(await text('.connection'),/macOS top-up/);
    for(const v of ['control','health','calibrate','tasks','settings']){
      await act('go',v);await layout(q+' '+v);
    }
    if(q.includes('missing')||q.includes('desktop')||q.includes('intel')){
      assert.equal(await page.locator('#limit').count(),0);
      assert.equal(await page.evaluate(()=>window.demoFixture.writes.length),0);
    }
    console.log('Layout',width,height,q);
  }
  await page.setViewportSize({width:900,height:650});
  for (const q of ['?missing&empty','?intel&en&empty']) {
    await visit(q);
    assert.match(await text('.firstPoint'),/72%/);
    await page.evaluate(()=>{demoFixture.now+=300000;demoFixture.hardware.percent=74;});
    await act('refresh');
    assert.equal(await page.locator('.plot').count(),1);
    await act('alerts');await act('notifications');
    await page.locator('[data-select=reminder]').selectOption('85');await idle();
    assert.equal(await page.locator('[data-select=reminder]').inputValue(),'85');
    assert.equal(await page.evaluate(()=>window.demoFixture.writes.length),0);
    await layout(q+' reminders');await audit(q+' reminders');
  }
  await page.setViewportSize({width:336,height:430});
  await visit('?#menu');await layout('menu');
  await act('limit',90);assert.equal(await text('.limitValue'),'90%');
  await act('askDrain');await act('confirm');await act('stopDrain');await audit('menu');
  await visit('?en&dark#menu');await layout('menu en');
  await visit('?intel&en#menu');await layout('intel menu');
  await visit('?empty&missing#menu');await layout('setup menu');
  assert.deepEqual(bad,[]);
  console.log('WebKit integration passed, including offline-only loading.');
};
run().catch(e=>{console.error(e);console.error('All problems:',JSON.stringify(bad));process.exitCode=1;})
  .finally(async()=>{if(browser)await browser.close();});
