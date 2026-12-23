'use strict';
const assert=require('node:assert/strict');
const {webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const {execFileSync}=require('node:child_process');
const {mkdirSync}=require('node:fs');
execFileSync(process.execPath,['scripts/preview.mjs']);
mkdirSync('build/shots',{recursive:true});
(async()=>{
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({viewport:{width:1080,height:704},locale:'zh-CN',colorScheme:'light',reducedMotion:'reduce'});
    page.setDefaultTimeout(5500);
    const errors=[];
    page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,200));errors.push(m.text().slice(0,120));}});
    page.on('pageerror',e=>{console.error(e.message.slice(0,350));errors.push(e.message.slice(0,150));});
    page.on('request',r=>{if(r.url().startsWith('http'))errors.push('unexpected request');});
    await page.goto(pathToFileURL(resolve('dist/Voltide-preview.html')).href);
    const ui=page.frameLocator('iframe');
    const find=s=>ui.locator(s).first();
    const click=async s=>{await find(s).click();await find('#app:not([aria-busy])').waitFor();};
    await find('.menuPanel').waitFor();
    assert.equal(await page.locator('#status').textContent(),'12.14 V  +21.12 W');
    await page.screenshot({path:'build/shots/preview.png'});
    await page.locator('#scene').screenshot({path:'build/shots/preview-menu.png'});
    for(const [code,name] of [['ja','今回だけ満充電'],['en','Top Up'],['auto','充满一次']]){
      await page.selectOption('#language',code);
      await find('[data-act=once]').filter({hasText:name}).waitFor();
    }
    await page.check('#simulate');
    await page.waitForFunction(()=>!document.querySelector('#status').textContent.includes('21.12 W'));
    await page.uncheck('#simulate');
    await page.selectOption('#source','battery');await find('.flowArt.battery').waitFor();
    assert.equal(await page.locator('iframe').getAttribute('height'),'204');
    await page.selectOption('#source','mix');await find('.flowArt.merge').waitFor();
    assert.equal(await page.locator('iframe').getAttribute('height'),'280');
    await page.selectOption('#source','charge');await find('.flowArt.split').waitFor();
    await click('[data-act=pick]');await click('[data-act=pickLimit][data-val="90"]');
    assert.equal(await find('.limitValue').textContent(),'90%');
    await page.click('#theme');
    await find('html[data-theme=dark]').waitFor();
    await find('.gridButton').click();
    await find('.dashboard').waitFor();
    assert.equal(await find('.limitValue').textContent(),'90%');
    await find('.appearancePicker select').selectOption('auto');
    await find('html[data-theme=light]').waitFor();
    await page.emulateMedia({colorScheme:'dark'});
    await page.locator('html.dark').waitFor();
    await find('html[data-theme=dark]').waitFor();
    await page.emulateMedia({colorScheme:'light'});
    await page.locator('html:not(.dark)').waitFor();
    await find('html[data-theme=light]').waitFor();
    await find('.appearancePicker select').selectOption('dark');
    await find('html[data-theme=dark]').waitFor();
    await click('.scoreLink');
    assert.equal(await find('.scoreNumber').textContent(),'95');
    await click('[data-act=range][data-val="168"]');
    const voltageAxis=await ui.locator('.plot.voltage .gridline span').allTextContents();
    assert.equal(voltageAxis.length,3);
    assert.ok(voltageAxis.every(s=>parseFloat(s)>=10&&parseFloat(s)<=13),voltageAxis.join(' '));
    assert.deepEqual(await ui.locator('.axis span').allTextContents(),['3/30','3/31','4/1','4/2','4/3','4/4','4/5','现在']);
    await find('[data-select=metric]').selectOption('cycles');
    const cycles=await ui.locator('.plot.cycles .gridline span').allTextContents();
    assert.ok(cycles.length>=3&&cycles.every(s=>/^\d+$/.test(s)));
    await click('[data-act=scoreInfo]');
    assert.match(await find('.scoring').textContent(),/95 \/ 100/);
    await click('[data-act=close]');
    await click('.navitem[data-val=overview]');
    await click('[data-act=pick]');await click('[data-act=pickLimit][data-val="70"]');
    await page.click('[data-mode=menu]');await find('.menuPanel').waitFor();
    assert.equal(await find('.limitValue').textContent(),'70%');
    await page.click('#status');await find('.dashboard').waitFor();
    assert.equal(await find('.limitValue').textContent(),'70%');
    await page.selectOption('#device','missing');
    await find('.dashboard [data-act=alerts]').waitFor();
    await click('.navitem[data-val=control]');
    await find('.control [data-act=install]').waitFor();
    await click('[data-act=install]');
    assert.match(await find('#toast').textContent(),/预览/);
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>document.querySelector('#scene').getBoundingClientRect().right<=innerWidth);
    assert.equal(await page.evaluate(()=>document.body.scrollWidth),390);
    await page.reload();
    await find('.menuPanel').waitFor();
    await page.screenshot({path:'build/shots/preview-mobile.png'});
    assert.equal(await page.evaluate(()=>document.body.scrollWidth),390);
    for (const code of ['en','ja']){
      await page.selectOption('#language',code);
      await find('html[lang='+code+'] .menuPanel').waitFor();
      assert.equal(await page.getAttribute('html','lang'),code);
      assert.equal(await page.evaluate(()=>document.body.scrollWidth),390);
      await page.screenshot({path:'build/shots/preview-mobile-'+code+'.png'});
    }
    await page.selectOption('#source','mix');await find('.flowArt.merge').waitFor();
    assert.equal(await find('html').getAttribute('lang'),'ja');
    for(const width of [1080,375,320,900]) {
      await page.setViewportSize({width,height:800});
      await page.waitForFunction(()=>document.querySelector('#scene').getBoundingClientRect().right<=innerWidth);
      assert.equal(await page.evaluate(()=>document.body.scrollWidth),width);
    }
    for(const locale of ['en-US','ja-JP']){
      const clean=await browser.newPage({locale,reducedMotion:'reduce'});
      await clean.goto(pathToFileURL(resolve('dist/Voltide-preview.html')).href);
      await clean.frameLocator('iframe').locator('html[lang=zh-Hans] .menuPanel').waitFor({timeout:5000});
      assert.equal(await clean.inputValue('#language'),'zh');
      await clean.selectOption('#language','auto');
      await clean.frameLocator('iframe').locator('html[lang='+locale.slice(0,2)+']').waitFor({timeout:5000});
      await clean.close();
    }
    assert.deepEqual(errors,[]);
    console.log('Offline preview passed · sandbox, state sharing, device modes and mobile menu.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
