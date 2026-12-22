'use strict';
// Pure measurement math. Native memory samples and five-minute history
// deliberately have separate schemas. Neither series is extrapolated.
const VTSeries = (() => {
  const fast={watts:1, voltage:2, current:3, load:4, input:5, inputVoltage:6, inputCurrent:7, temperature:9};
  const slow={level:1, temperature:2, watts:3, health:5, cycles:6, voltage:7, load:8, input:9, inputVoltage:10, current:11};
  function append(rows,point) {
    if(!Array.isArray(point)||point.length!==11||!Number.isFinite(point[0]))return;
    if(point[0]<rows.at(-1)?.[0])rows.length=0;
    if(point[0]===rows.at(-1)?.[0])rows.pop();
    rows.push(point);
    let skip=0;
    while(rows.length-skip>3601||rows[skip][0]<point[0]-1800000)skip++;
    if(skip)rows.splice(0,skip);
  }
  function windowed(rows,key,end,span,history=false) {
    const from=end-span,field=(history?slow:fast)[key];
    const scale=(key==='current' || key==='inputCurrent') ? .001 : 1;
    let min=Infinity,max=-Infinity,area=0,positive=0,negative=0,duration=0;
    let prior=null,estimated=false;
    const points=[];
    for(let i=rows.length-1;i>=0;i--) {
      const row=rows[i], time=row[0];
      if(time<from)break;
      if(time>end)continue;
      const reading=row[field];
      if(!Number.isFinite(reading)){prior=null;continue;}
      const v=reading*scale;
      const isEstimate=!history&&key==='load'&&!!row[8];
      estimated ||= isEstimate;
      const point={time,v,estimate:isEstimate,join:false};
      min=Math.min(min,v);max=Math.max(max,v);
      if(prior) {
        const dt=prior.time-time;
        // The newer native sample carries the link to the older one.
        const linked=history?dt<=12*60000:!!rows[i+1][10]&&dt<=11250;
        if(dt>0&&linked) {
          prior.join=true;
          duration+=dt;
          const a=(v+prior.v)*dt/2;
          area+=a;
          if(v*prior.v<0) {
            // Split a crossing at 0 W. An interval that reverses direction
            // transfers energy both ways even if its net energy is zero.
            const weight=dt/(2*Math.abs(v-prior.v));
            positive+=Math.max(v,prior.v)**2*weight;
            negative+=Math.min(v,prior.v)**2*weight;
          } else if(a>=0)positive+=a;
          else negative-=a;
        }
      }
      prior=point;
      points.push(point);
    }
    points.reverse();
    return {key,from,end,points,min:points.length?min:null,max:points.length?max:null,
      average:duration?area/duration:null,duration,estimated,
      incoming:duration?positive/3600000:null,outgoing:duration?negative/3600000:null};
  }
  // Keep first/last and both extrema per pixel bucket, in temporal order.
  // New subpaths are never merged. Cursor and totals always use raw points.
  function decimate(data,buckets) {
    if(data.points.length<=buckets*2)return data.points;
    const result=[];
    let start=0,low=0,high=0,id=-1;
    const finish=last=>{
      const a=Math.min(high,low),b=Math.max(high,low);
      result.push(data.points[start]);
      if(a>start)result.push(data.points[a]);
      if(b>a)result.push(data.points[b]);
      if(last>b)result.push(data.points[last]);
    };
    for(let i=0;i<data.points.length;i++){
      const p=data.points[i];
      const next=Math.floor((p.time-data.from)*buckets/(data.end-data.from));
      if(!p.join||next!==id){
        if(i)finish(i-1);
        start=low=high=i;id=next;
      }else{
        if(p.v<data.points[low].v)low=i;
        if(p.v>data.points[high].v)high=i;
      }
    }
    finish(data.points.length-1);
    return result;
  }
  function nearest(points,time){
    let a=0,b=points.length-1;
    while(a<b){const m=(a+b)>>1;if(points[m].time<time)a=m+1;else b=m;}
    return a&&time-points[a-1].time<points[a].time-time?a-1:a;
  }
  return {append,windowed,decimate,nearest};
})();
if(typeof module!=='undefined')module.exports=VTSeries;
