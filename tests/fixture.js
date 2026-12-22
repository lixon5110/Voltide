// Synthetic service used only in tests and in the separate, labelled interactive preview.
(function(root) {
  'use strict';
  function fixture() {
    const f = {
      now: new Date(2026,3,6,16,45).getTime(),
      service: 'managed', version: 'v0.10.0',
      hardware: {
        present:true, percent:72, plugged:true, charging:true, temp:3070, cycles:126, millivolts:12140,
        milliamps:1740, rawMax:5824, design:6068, rawCurrent:4193, adapter:70, inputMilliwatts:37800
      },
      host: {device:'MacBook Pro',model:'Mac15,6',chip:'Apple M3 Pro',os:'macOS 15.5',silicon:true,zh:true,login:false,version:'0.1.0'},
      config:{limit:80,lowerLimitDelta:5,disableChargingPreSleep:true,controlMagSafeLED:'enabled'},
      caps:{chargingControl:true,chargeControlMode:'legacy',sleepHooks:true,magSafeLED:true,adapterControl:true,calibration:true},
      calibration:{phase:'Idle',paused:false,canPause:false,canCancel:false},
      adapter:true, writes:[], store:null, problem:null, badDisk:false
    };
    f.send = (method, path, value) => {
      const cfg=f.config, cal=f.calibration;
      if(f.problem===path) return {ok:false,error:method==='GET'?'connection':'rejected'};
      if(method==='GET'){
        const table={'/version':f.version,'/config':cfg,'/adapter':f.adapter,'/compatibility':f.caps,'/telemetry?power=0':{calibration:cal}};
        if(!(path in table)) throw new Error(path);
        return {ok:true,data:table[path]};
      }
      f.writes.push([method,path,value]);
      if (f.ignoreWrite) return {ok:true,data:true};
      switch(path){
        case '/limit': cfg.limit=value;delete cfg.chargeOnceTarget;delete cfg.disableUntil;break;
        case '/lower-limit-delta': cfg.lowerLimitDelta=value; break;
        case '/charge-once/full': cfg.chargeOnceTarget=100; break;
        case '/charge-once/limit': cfg.chargeOnceTarget=cfg.limit; break;
        case '/charge-once/cancel': delete cfg.chargeOnceTarget; break;
        case '/adapter/disable': cfg.adapterDisableUntil=new Date(f.now+parseInt(value)*60000).toISOString();f.adapter=false;break;
        case '/adapter': f.adapter=true;delete cfg.adapterDisableUntil;break;
        case '/magsafe-led': cfg.controlMagSafeLED=value; break;
        case '/prevent-idle-sleep': cfg.preventIdleSleep=value; break;
        case '/disable-charging-pre-sleep': cfg.disableChargingPreSleep=value; break;
        case '/calibration/start': Object.assign(cal,{phase:'DischargeToThreshold',paused:false,canPause:true,canCancel:true});break;
        case '/calibration/pause': cal.paused=true;cal.canPause=false;break;
        case '/calibration/resume': cal.paused=false;cal.canPause=true;break;
        case '/calibration/cancel': Object.assign(cal,{phase:'Idle',paused:false,canCancel:false,canPause:false});break;
        default: throw new Error('Unknown request '+path);
      }
      return {ok:true,data:true};
    };
    f.restart = () => {
      const step = root.Voltide.create(f.store, f.send, m=>{
        if (f.badDisk) return false;
        f.store=JSON.parse(JSON.stringify(m));return true;
      });
      f.run = (type='tick', value, key) => step({action:{type,value,key},now:f.now,hardware:f.hardware,service:f.service,host:f.host});
      f.pref = (key,value) => f.run('pref',value,key);
    };
    f.restart();
    return f;
  }
  root.voltideFixture=fixture;
  root.voltideHistory=now=>{
    const points=[[0,72],[.27,79],[1.6,76],[2.1,70],[3.15,61],[4.1,56],[4.9,46],[5.25,45],
      [6.45,79],[6.6,80],[10,79],[11,78],[12.6,78],[13.5,68],[14.2,65],[15.5,49],
      [16.8,42],[17.5,34],[18.1,28],[18.3,28],[20,78],[20.4,80],[21.2,79],[21.8,71],
      [22,69],[22.55,64],[23.13,56],[23.45,55],[24,72]];
    function sample(hours){
      const index=Math.max(1,points.findIndex(([h])=>h>=hours));
      const [a,pa]=points[index-1],[b,pb]=points[index];
      const pct=Math.round(pa+(hours-a)/(b-a)*(pb-pa));
      const rate=(pb-pa)/(b-a)*.68;
      const w=rate>2?rate:rate< -2?rate:0;
      return [pct,Math.round((29.2+Math.sin(hours*3)*1.7+Math.abs(w)*.18)*10)/10,Math.round(w*10)/10,+(w>=0),96,126];
    }
    const history=[];
    for(let i=2016;i>=0;i--){
      const ms=i*300000;
      const row=sample((288-i%288)/12);
      if(i>288) row[1]=Math.round((row[1]+Math.sin(i/10))*10)/10;
      history.push([now-ms,...row]);
    }
    return history;
  };
  if(typeof module!=='undefined') module.exports=fixture;
})(globalThis);
