'use strict';
// Exercise the two kinds of theme changes separately. macOS sends an
// effective appearance to both web views. The offline preview uses media.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const {webkit}=require('playwright');
const init=['Core/engine.js','tests/fixture.js','tests/demo.js'].map(s=>readFileSync(s,'utf8')).join('\n');
const url=pathToFileURL(resolve('UI/index.html')).href;
(async()=>{
  const browser=await webkit.launch();
  try {
    const p=await browser.newPage({viewport:{width:1064,height:690},reducedMotion:'reduce',colorScheme:'light'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript({content:init});
    p.setDefaultTimeout(5500);
    const visit=async suffix=>{
      await p.goto(url+suffix);
      await p.locator('.levelTrack').waitFor();
    };
    const ready=async scheme=>{
      await p.locator('html[data-theme="'+scheme+'"] #app:not([aria-busy])').waitFor();
      assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),scheme);
    };
    const choose=async v=>p.selectOption('.appearancePicker select',v);
    const preview=async (scheme,solid=false,contrast=false)=>p.evaluate(o=>VoltideUI.display(o),{dark:scheme==='dark',solid,contrast});
    await visit('?managed');
    await choose('auto');await ready('light');
    await p.evaluate(()=>{
      const col=document.querySelector('.content');
      col.scrollTop=121;
      window.oldContent=col;
      window.line=document.querySelector('.trace-level .lineTrace');
    });
    const trace=p.locator('.trace-watts');
    await trace.focus();
    await trace.press('ArrowLeft');
    const label=await trace.locator('.scrubber').textContent();
    const scroll=await p.locator('.content').evaluate(e=>e.scrollTop);
    for (const colorScheme of ['dark','light','dark']){
      await p.emulateMedia({colorScheme});await ready(colorScheme);
      assert.equal(await p.evaluate(()=>oldContent===$('.content')&&line===$('.trace-level .lineTrace')),true);
      assert.equal(await trace.locator('.scrubber').textContent(),label);
      assert.equal(await p.locator('.content').evaluate(e=>e.scrollTop),scroll);
    }
    await choose('light');await ready('light');
    await p.emulateMedia({colorScheme:'light'});
    await p.emulateMedia({colorScheme:'dark'});await ready('light');
    await p.evaluate(()=>VoltideUI.go('settings'));
    for(const [mode,scheme] of [['dark','dark'],['light','light'],['auto','dark']]){
      await p.locator('.appearanceChoices [data-val="'+mode+'"]').click();
      await ready(scheme);
      assert.equal(await p.locator('.appearancePicker select').inputValue(),mode);
      assert.equal(await p.locator('.appearanceChoices [aria-pressed=true]').getAttribute('data-val'),mode);
    }
    await p.evaluate(()=>VoltideUI.go('health'));
    await p.locator('[data-act=scoreInfo]').click();
    await p.emulateMedia({colorScheme:'light'});await ready('light');
    assert.equal(await p.locator('dialog').isVisible(),true);
    assert.equal(await p.locator('.scoring b').last().textContent(),'95 / 100');
    await p.keyboard.press('Escape');
    for(const mode of ['overview','power']){
      await p.evaluate(v=>VoltideUI.go(v),mode);
      await trace.scrollIntoViewIfNeeded();
      await trace.focus();
      for(const key of ['Home','End']){
        await trace.press(key);
        const ok=await trace.evaluate(canvas=>{
          const box=canvas.getBoundingClientRect();
          return ['.scrubber i','.scrubber span'].every(s=>{
            const a=canvas.querySelector(s).getBoundingClientRect();
            return a.width>0&&a.left>=box.left+2&&a.right<=box.right-2&&a.bottom<=box.bottom;
          });
        });
        assert.ok(ok,mode+' '+key+' cursor was clipped');
      }
      await trace.evaluate(e=>e.blur());
      assert.ok(await trace.evaluate(el=>{
        const dot=el.querySelector('.liveDot').getBoundingClientRect();
        return dot.right+4<=el.getBoundingClientRect().right;
      }));
    }
    for(const q of ['?dark&ja','?dark&en&intel','?dark','?dark&panel#menu','?dark&battery#menu','?dark&mix#menu']){
      const panel=q.includes('#menu');
      await p.setViewportSize(panel?{width:402,height:q.includes('battery')?204:280}:{width:646,height:516});
      await visit(q);await ready('dark');
      await p.evaluate(()=>{window.voltideNative=true;VoltideUI.receive(demoFixture.pref('appearance','auto'));});
      await preview('dark',true,true);await ready('dark');
      assert.equal(await p.locator('html.solid.highContrast.onMac').count(),1);
      const el=panel?'.menuPanel':'.workspace';
      assert.match(await p.locator(el).evaluate(e=>getComputedStyle(e).backgroundColor),/^rgb\(/,q+' '+el);
      assert.ok(await p.evaluate(()=>document.getAnimations().length===0));
      await p.evaluate(()=>VoltideUI.active(false));
      await preview('light');await ready('light');
      assert.equal(await p.locator('html.solid,html.highContrast').count(),0);
      await p.evaluate(()=>VoltideUI.active(true));
      await preview('dark');await ready('dark');
      assert.equal(await p.evaluate(()=>demoFixture.writes.length),0);
    }
    assert.deepEqual(errors,[]);
    console.log('Appearance passed · system changes, pinned modes, settings, cursor bounds, solid glass, contrast and suspended panels.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
