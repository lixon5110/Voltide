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
        case '/adapter/disable': cfg.adapterDisableUntil=new Date(f.now+1800000).toISOString();f.adapter=false;break;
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
  if(typeof module!=='undefined') module.exports=fixture;
})(globalThis);
