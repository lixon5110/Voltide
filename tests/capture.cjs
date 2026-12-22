'use strict';
const {readFileSync,mkdirSync} = require('node:fs');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const pw = require('playwright');
const inject=['Core/engine.js','tests/fixture.js','tests/demo.js'].map(p=>readFileSync(p,'utf8')).join('\n');
(async()=>{
  const browser=await pw[process.env.BROWSER||'webkit'].launch(process.env.BROWSER==='chromium'?{executablePath:'/usr/bin/chromium'}:{});
  try {
    const results=process.env.DEST||'build/shots';mkdirSync(results,{recursive:true});
    const variants=(process.argv.slice(2).length?process.argv.slice(2):['overview','dark','power','control','health','tasks','calibrate','settings','en','ja','small','missing-empty','menu','menu-dark']);
    for(const variant of variants) {
      const [name,...flags]=variant.split('-');
      const menu=name==='menu',small=name==='small';
      const w=menu?402:small?646:name==='tall'?746:name==='wide'?1280:1064,
        h=menu?280:small?516:name==='tall'?960:name==='wide'?750:690;
      const context=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:+process.env.SCALE||1,reducedMotion:'reduce'});
      const page=await context.newPage();
      page.on('pageerror',e=>console.error('page error',e.message,e.stack));
      page.on('console',m=>{if(m.type()==='error') console.error(m.text());});
      await page.addInitScript({content:inject});
      const q=new URLSearchParams();
      for(const flag of [name,...flags]){
        if(['overview','control','health','calibrate','settings','tasks','power','sleep','menubar','shortcuts','popover'].includes(flag)) q.set('page',flag);
        else q.set(flag,'');
      }
      await page.goto(pathToFileURL(path.resolve('UI/index.html')).href+'?'+q+(menu?'#menu':''));
      await page.waitForSelector(menu?'.menuPanel':'nav',{timeout:4000});
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
      if(menu){
        const height=await page.evaluate(()=>Number(document.documentElement.dataset.panelHeight)||204);
        await page.setViewportSize({width:w,height});
      }
      if(process.env.FULL==='1'&&!menu) {
        for(let i=0;i<7;i++){
          const extra=await page.evaluate(()=>{const el=document.querySelector('.content'); return el.scrollHeight-el.clientHeight;});
          if(extra<=0)break;
          await page.setViewportSize({width:w,height:page.viewportSize().height+extra+1});
        }
      }
      if(q.has('cursor')){
        const chart=page.locator('.trace-watts').first();
        await chart.scrollIntoViewIfNeeded();
        const box=await chart.boundingBox();
        await page.mouse.move(box.x+box.width*.687,box.y+box.height*.61);
        await page.locator('.trace-watts .scrubber').first().waitFor();
      }
      console.log(variant,await page.evaluate(()=>{const el=document.querySelector('.content')||document.querySelector('#app');return [el.clientHeight,el.scrollHeight,...Array.from(document.querySelectorAll('button,nav,.stat,.caption,.row,.card')).filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>[n.className,n.textContent.slice(0,15)])]}));
      await page.screenshot({path:path.join(results,variant+'.png')});
      await context.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
