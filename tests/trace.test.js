'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {append,windowed,decimate,nearest}=require('../UI/trace.js');
const row=(s,w,join=1)=>[s*1000,w,12,1000*w/12,16,18,20,900,0,31,join];
const near=(x,y)=>assert(Math.abs(x-y)<1e-9, x+' != '+y);
test('weighted power and Wh over irregular sampling, both signs and a zero crossing',()=>{
  const data=windowed([row(0,-20),row(10,20),row(15,20)],'watts',15000,15000);
  assert.equal(data.duration,15000);near(data.average,100/15);
  near(data.incoming,150/3600);near(data.outgoing,50/3600);
  assert.equal(data.min,-20);assert.equal(data.max,20);
  assert.equal(windowed([row(0,0),row(2,0)],'watts',2000,3000).average,0);
  const constant=windowed(Array.from({length:1801},(_,i)=>row(i,-24)),'watts',1800000,1800000);
  near(constant.outgoing,12);near(constant.incoming,0);
});
test('no energy for missing periods, sleep, a single reading or stale gaps',()=>{
  const rows=[row(0,12),row(1,6),row(2,null),row(3,90),row(5,0,0),row(500,100)];
  const d=windowed(rows,'watts',500000,1e6);
  assert.equal(d.duration,1000);near(d.average,9);
  assert.deepEqual(d.points.map(p=>p.join),[false,true,false,false,false]);
  assert.equal(windowed(rows,'watts',500000,60000).average,null);
  assert.equal(windowed([],'watts',5000,5000).min,null);
  assert.equal(windowed([row(0,4)],'watts',0,60000).outgoing,null);
});
test('units, estimates and history indexing',()=>{
  const a=row(1,-12);a[8]=1;
  assert.equal(windowed([a],'current',1000,1000).min,-1);
  assert.equal(windowed([a],'inputCurrent',1000,1000).min,.9);
  assert.equal(windowed([a],'load',1000,1000).estimated,true);
  assert.equal(windowed([a],'watts',1000,1000).estimated,false);
  assert.equal(windowed([[1,56,30,-3,0,98,78]],'cycles',100,100,true).max,78);
});
test('bounded memory, duplicate timestamps, clock rollback and min/max preservation',()=>{
  const rows=[];
  for(let i=0;i<=1900;i++)append(rows,row(i,i===411?100:i===412?-35:13,i===804?0:1));
  append(rows,row(1900,3));
  assert.equal(rows.length,1801);
  const d=windowed(rows,'watts',1900000,1800000);
  assert.equal(nearest(d.points,411498),311);
  const points=decimate(d,100);
  assert(points.length<=406);
  assert.equal(points[0].time,100000);assert.equal(points.at(-1).v,3);
  assert(points.some(p=>p.v===100)&&points.some(p=>p.v===-35));
  assert(points.some(p=>p.time===804000&&!p.join));
  assert(points.slice(1).every((p,i)=>p.time>points[i].time));
  append(rows,row(3,20));assert.equal(rows.length,1);
});
