'use strict';
// Capture the actual sandboxed UI and a simulated menu bar at 2x for the guide.
const {webkit}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve,join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {mkdirSync}=require('node:fs');
const dest=process.env.DEST||'build/shots';
execFileSync(process.execPath,['scripts/preview.mjs']);
mkdirSync(dest,{recursive:true});
(async()=>{
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({viewport:{width:1050,height:820},deviceScaleFactor:2,locale:'zh-CN',colorScheme:'light',reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL(resolve('dist/Voltide-preview.html')).href);
    const ui=page.frameLocator('iframe');
    const shot=async(name,mode='split')=>{
      await ui.locator('.flowArt.'+mode).waitFor();
      await page.mouse.move(0,0);
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
      const {x,y,width,height}=await page.locator('#scene').boundingBox();
      const clip={x:Math.round(x)-63,y:Math.round(y),width:width+126,height:height+37};
      await page.screenshot({path:join(dest,'status'+name+'.png'),clip});
    };
    await page.addStyleTag({content:`
      #scene {transform:none!important;zoom:1!important}
      #box {width:402px!important;height:355px!important}
      #sample {margin-inline:-63px;border-radius:0}
      #sample .icons {left:21px} #sample time {right:21px}
    `});
    await shot('');
    await page.click('#theme');
    await ui.locator('html[data-theme=dark]').waitFor();
    await shot('-dark');
    await page.click('#theme');
    await ui.locator('html[data-theme=light]').waitFor();
    for(const [key,mode] of [['battery','battery'],['hold','adapter'],['mix','merge']]) {
      await page.selectOption('#source',key);
      await shot('-'+key,mode);
    }
    await page.selectOption('#source','charge');
    await ui.locator('.flowArt.split').waitFor();
    await page.selectOption('#device','intel');
    await ui.locator('.monitor').waitFor();
    await shot('-intel');
    await page.selectOption('#device','managed');
    await ui.locator('.limitValue').waitFor();
    await page.click('[data-mode=app]');
    await ui.locator('[data-act="go"][data-val="settings"]').first().click();
    await ui.locator('[data-select=language]').selectOption('en');
    await ui.locator('html[lang=en]').waitFor();
    await page.click('[data-mode=menu]');
    await ui.locator('html[lang=en] .menuPanel').waitFor();
    await shot('-en');
    await page.click('#theme');
    await ui.locator('html[data-theme=dark]').waitFor();
    await shot('-en-dark');
    await page.selectOption('#language','ja');
    await ui.locator('html[lang=ja] .menuPanel').waitFor();
    await shot('-ja-dark');
    await page.click('#theme');
    await ui.locator('html[data-theme=light]').waitFor();
    await shot('-ja');
    console.log('Saved light, dark, English, Intel and power source views to '+dest);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
