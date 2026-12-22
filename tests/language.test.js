'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {locales,messages,language,has,text,meterLabel} = require('../UI/strings.js');
const {electric,restore,validPref} = require('../Core/engine.js');
const fixture = require('./fixture.js');

test('all strings have three translations with matching placeholders',()=>{
  assert.deepEqual(locales,['zh','en','ja']);
  const slots=pattern=>Array.from(pattern.matchAll(/\{(\d+)\}/g),m=>m[1]).sort();
  for(const [key,row] of Object.entries(messages)) {
    assert.equal(row.length,3,key);
    for (const [i,pattern] of row.entries()) {
      if(key!=='cycleUnit'||locales[i]!=='en') assert(pattern.trim(),key);
      assert.deepEqual(slots(pattern),slots(row[0]),key);
      assert.doesNotMatch(pattern,/[<>]|undefined|TODO/,key);
      assert.doesNotMatch(text(locales[i],key,36,80),/\{|\}/,key);
      if(locales[i]==='en')assert.doesNotMatch(pattern,/\p{Script=Han}|\p{Script=Katakana}/u,key);
    }
  }
  for(const view of ['components','flow','views','charts','app']){
    const source=readFileSync('UI/'+view+'.js','utf8');
    for(const [_,key] of source.matchAll(/\bt\('([^']+)'(?=[,)])/g)) assert(has(key),key);
  }
  assert.equal(text('ja','timeToLimit','16分',80),'80%まであと約16分');
  assert.equal(text('en','timeToLimit','16m',80),'About 16m to 80%');
  assert.equal(text('zh','timeToLimit','16 分钟',80),'预计 16 分钟后充至 80%');
});

test('language follows the host or an explicit choice across restarts',()=>{
  const f=fixture();
  for(const code of locales){
    assert(validPref('language',code));
    assert.equal(language('auto',code),code);
    assert.equal(language(code,'ja'),code);
    assert.equal(f.pref('language',code).error,null);
    f.restart();assert.equal(f.run().prefs.language,code);
  }
  assert.equal(f.pref('language','auto').error,null);
  assert.equal(language('auto','other'),'en');
  assert.equal(restore({prefs:{language:'__proto__'}}).prefs.language,'auto');
  assert.deepEqual(f.writes,[]);
});

test('a missing system load is identified in every language',()=>{
  const fallback=electric({millivolts:12000,milliamps:-500,plugged:true}).labels;
  const direct=electric({millivolts:12000,loadMilliwatts:11200}).labels;
  assert.deepEqual(locales.map(code=>meterLabel(code,fallback,'live')),[
    '12.00 V  电池 −6.00 W','12.00 V  Batt −6.00 W','12.00 V  電池 −6.00 W'
  ]);
  for(const code of locales){
    assert.equal(meterLabel(code,direct,'live'),'12.00 V  11.20 W');
    assert.equal(meterLabel(code,fallback,'load'),'— W');
    assert.equal(meterLabel(code,fallback,'battery'),'12.00 V  −6.00 W');
  }
});
