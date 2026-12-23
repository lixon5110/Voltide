// Runs in a private JavaScriptCore context on the application's serial power queue.
// The WebKit UI only receives snapshots. It cannot call the transport directly.
(function (root) {
  'use strict';
  const MINUTE = 60000, DAY = 1440 * MINUTE;
  const basePrefs = {
    appearance: 'auto', language: 'zh', statusStyle: 'battery', showLevel: false, meterInterval: 1, notifications: false,
    heat: false, threshold: 37, drawAlert: 0, showApps: true, motion: true,
    popoverFlow: true, popoverReadings: false, low: 20, reminder: 80, record: true, schedules: []
  };
  const defaults = () => ({ prefs: { ...basePrefs, schedules: [] }, history: [], log: [],
    runs: {}, hold: null, drain: null, owner: null });
  const number = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  const int = (n, min, max) => Number.isInteger(n) && number(n, min, max);
  const clean = (n, min, max) => number(n, min, max) ? n : null;
  // Older native snapshots boxed some C expressions as integers. Accept
  // only the exact 0/1 forms, never strings or other truthy values.
  const flag = value => value === true || value === 1;
  const round = n => Math.round(n * 10) / 10;
  const check = (pass, reason = 'invalid') => { if (!pass) throw new Error(reason); };

  // This pure path also runs in an isolated, read-only JSContext on the meter
  // queue. No daemon access, preferences writes, history or rule execution.
  function electric(raw) {
    const n=raw && (raw.present === undefined || flag(raw.present)) ? raw : {};
    const mv=clean(n.millivolts,1000,30000);
    const current=clean(n.instantMilliamps,-50000,50000) ?? clean(n.milliamps,-50000,50000);
    const rawWatts=mv && current!=null ? current*mv/1e6 : null;
    const cents=x=>x==null?null:Math.sign(x)*Math.round((Math.abs(x)+Number.EPSILON)*100)/100;
    const onAC=flag(n.plugged);
    const inputMV=onAC?clean(n.inputMillivolts,1000,60000):null;
    const inputMA=onAC?clean(n.inputMilliamps,0,20000):null;
    const fromVI=inputMV && inputMA!=null?clean(inputMV*inputMA/1e6,0.001,400):null;
    const measuredIn=onAC?clean(n.inputMilliwatts,1,400000):null;
    const incoming=measuredIn!=null?measuredIn/1000:fromVI;
    const direct=clean(n.loadMilliwatts,1,400000);
    const inferred=rawWatts==null || (onAC && incoming==null) || (!onAC && rawWatts>=0)
      ? null : clean((incoming??0)-rawWatts,0,400);
    const voltage=mv?mv/1000:null, inputVoltage=inputMV?inputMV/1000:null;
    const watts=cents(rawWatts), input=cents(incoming);
    const load=cents(direct!=null?direct/1000:inferred);
    const estimatedLoad=direct==null&&inferred!=null;
    const volts=v=>(v==null?'—':v.toFixed(2))+' V';
    const power=(w,sign=false,approx=false)=>(w==null?'—':(approx?'≈':'')+
      (sign&&w>0?'+':w<0?'−':'')+Math.abs(w).toFixed(2))+' W';
    const batteryV=volts(voltage), batteryW=power(watts,true);
    const systemW=power(load,false,estimatedLoad);
    const inputV=volts(inputVoltage), inputW=power(input);
    const labels={
      live:batteryV+'  '+systemW, battery:batteryV+'  '+batteryW, adapter:inputV+'  '+inputW,
      voltage:batteryV, load:systemW, power:batteryW, input:inputW, inputVoltage:inputV
    };
    // Some Intel models report pack voltage and current but no system load
    // on AC. Identify the alternate reading explicitly. Never substitute the
    // adapter rating, and keep the dedicated system field empty.
    if (load==null && watts!=null) {
      labels.live=batteryV+'  Batt '+batteryW;
      labels.liveZh=batteryV+'  电池 '+batteryW;
      labels.liveJa=batteryV+'  電池 '+batteryW;
    }
    const rawTemp=clean(n.temp,-2000,8000);
    const temperature=rawTemp ? round(rawTemp/100) : null;
    return {voltage,current,watts,input,load,estimatedLoad,inputVoltage,inputCurrent:inputMA,temperature,labels};
  }

  // A source can identify the pack before it publishes its charge level.
  // Ratios always use matched units, never a percent divided by mAh.
  function chargeRatio(current, max, minMax) {
    if (!number(current,0,50000) || !number(max,minMax,50000)) return null;
    return clean(100 * current / max,0,101);
  }
  // Local estimate for display only. Never feed the score back into
  // charge policy or the historical full/design capacity series.
  function healthRating(health, cycles, cycleLimit, condition) {
    const penalty = cycles == null || cycleLimit == null ? null :
      Math.min(10, Math.round(10 * cycles / cycleLimit));
    const ceiling = { fair:89, poor:69, check:69, replace:49 }[condition] ?? 100;
    const value = health == null ? null : Math.max(0, Math.min(ceiling, health - (penalty ?? 0)));
    const band = value == null ? 'unknown' : value >= 90 ? 'excellent' :
      value >= 80 ? 'good' : value >= 70 ? 'watch' : 'low';
    return { value, band, penalty, ceiling };
  }
  function retainedCapacity(full, design) {
    // A new pack can slightly exceed design. Suppress mismatched units or
    // implausible sensor spikes instead of turning every spike into 100%.
    if (!number(full,101,50000) || !number(design,101,50000) || full > design * 1.3) return null;
    return Math.min(100, Math.round(100 * full / design));
  }
  function battery(raw) {
    const present = flag(raw?.present);
    const n = present ? raw : {};
    const percent = clean(n.percent, 0, 100) ?? chargeRatio(n.current,n.max,1)
      ?? chargeRatio(n.rawCurrent,n.rawMax,100);
    const plugged = flag(n.plugged);
    const capacity = clean(n.rawMax, 101, 50000) ?? clean(n.nominal, 101, 50000)
      ?? clean(n.max, 101, 50000);
    const design = clean(n.design, 101, 50000);
    const health = retainedCapacity(capacity,design) ?? retainedCapacity(n.sourceMax,n.sourceDesign);
    const cycles = int(n.cycles,0,50000) ? n.cycles : null;
    const cycleLimit = int(n.cycleLimit,1,10000) ? n.cycleLimit : null;
    const condition = ['good','fair','poor','check','replace'].includes(n.condition)?n.condition:null;
    const readings = electric(n);
    return {
      present, ready: present && percent != null,
      percent: percent == null ? null : Math.min(100, Math.round(percent)),
      plugged, charging: flag(n.charging), full: flag(n.full),
      capacity, design, nominal:clean(n.nominal,101,50000), condition,
      lowPower:typeof n.lowPower==='boolean'?n.lowPower:null,
      adapterV:plugged && number(n.ratedMV,1000,60000)?n.ratedMV/1000:null,
      adapterA:plugged && number(n.ratedMA,1,20000)?n.ratedMA/1000:null,
      remaining: clean(n.rawCurrent, 0, 50000),
      health, cycles, cycleLimit, rating:healthRating(health,cycles,cycleLimit,condition),
      ...readings,
      drainMinutes: percent > 60 ? 30 : percent > 35 ? 15 : 5,
      adapter: plugged ? clean(n.adapter, 1, 400) : null,
      minutes: clean(n.minutes, 1, 1440),
      lidClosed: flag(n.lidClosed)
    };
  }

  function isRule(rule) {
    return !!rule && int(rule.id, 1, 1e9) && typeof rule.enabled === 'boolean'
      && int(rule.days, 1, 127) && int(rule.minute, 0, 1439)
      && (rule.limit === 'full' || int(rule.limit, 30, 100));
  }
  function validPref(key, value) {
    switch (key) {
      case 'appearance': return ['auto','light','dark'].includes(value);
      case 'language': return ['auto','zh','en','ja'].includes(value);
      case 'statusStyle': return ['live','battery','adapter','voltage','load','power','inputVoltage','input','both','icon','percent'].includes(value);
      case 'meterInterval': return [1,2,5].includes(value);
      case 'showLevel': case 'showApps': case 'motion': case 'popoverFlow': case 'popoverReadings':
        return typeof value === 'boolean';
      case 'drawAlert': return [0,10,15,20,25,30,40,50,60,80,100].includes(value);
      case 'notifications': case 'heat': case 'record': return typeof value === 'boolean';
      case 'threshold': return int(value, 32, 45);
      case 'low': return int(value, 10, 40);
      case 'reminder': return int(value, 50, 95);
      case 'schedules': return Array.isArray(value) && value.length <= 8 && value.every(isRule)
        && new Set(value.map(r => r.id)).size === value.length
        && value.every((r,i) => !value.slice(0,i).some(prev => prev.minute === r.minute && (prev.days & r.days)));
      default: return false;
    }
  }

  function restore(source, edition = 'zh') {
    const m = defaults();
    // Each signed download identifies its edition. A different edition is an
    // explicit language choice. Legacy automatic settings adopt the package.
    m.edition = ['zh','en','ja'].includes(edition) ? edition : 'zh';
    m.prefs.language = m.edition;
    if (!source || typeof source !== 'object') return m;
    for (const key of Object.keys(basePrefs)) {
      if (validPref(key, source.prefs?.[key])) m.prefs[key] = source.prefs[key];
    }
    if (source.edition !== m.edition && (source.edition || m.edition !== 'zh' || m.prefs.language === 'auto'))
      m.prefs.language = m.edition;
    // Previous releases saved their factory defaults. Migrate once, keeping
    // all compact selections and any later explicit system-watts selection.
    if (!source.edition && (source.prefs?.statusStyle === 'live' ||
        (source.prefs?.statusStyle === 'both' && source.prefs?.meterInterval == null)))
      m.prefs.statusStyle = 'battery';
    if (Array.isArray(source.history))
      m.history = source.history.slice(-2017).filter(row => Array.isArray(row) && [7,12].includes(row.length)
        && row.every(v => v == null || Number.isFinite(v)) && int(row[1], 0, 100) && row[0] > 0)
        .map(row => row.length===7 ? [...row,null,null,null,null,null] : row);
    if (Array.isArray(source.log)) m.log = source.log.slice(0, 60)
      .filter(entry => entry && Number.isFinite(entry.time) && typeof entry.code === 'string');
    if (source.runs && typeof source.runs === 'object') m.runs = { ...source.runs };
    const {hold, drain} = source;
    if (hold && int(hold.prior, 10, 100) && int(hold.cap, 11, 99)
        && ['external','managed'].includes(hold.service)) m.hold = hold;
    if (drain && int(drain.target, 20, 99) && Number.isFinite(drain.until)
        && ['external','managed'].includes(drain.service)) m.drain = drain;
    if (['external','managed'].includes(source.owner)) m.owner = source.owner;
    m.heatOwner = ['external','managed'].includes(source.heatOwner) ? source.heatOwner : m.owner;
    return m;
  }

  function snapshot(read) {
    const version = read('/version');
    check(typeof version === 'string' && /^v?0\.10\.\d+$/.test(version), 'version');
    const caps = read('/compatibility');
    check(caps?.chargingControl === true && ['legacy','native','firmware','adapter'].includes(caps.chargeControlMode), 'unsupported');
    const cfg = read('/config');
    check(cfg && int(cfg.limit, 10, 100) && int(cfg.lowerLimitDelta, 0, 99), 'protocol');
    const native = caps.chargeControlMode === 'native';
    const osState = native ? read('/battery-info') : null;
    check(!native || (osState && typeof osState === 'object'), 'protocol');
    const limits = caps.supportedLimits || [];
    check(Array.isArray(limits) && limits.length <= 91 && limits.every(n => int(n,10,100)), 'protocol');
    check(cfg.chargeOnceTarget == null || int(cfg.chargeOnceTarget,0,100), 'protocol');
    const cal = caps.calibration ? read('/telemetry?power=0')?.calibration : null;
    check(!caps.calibration || typeof cal?.phase === 'string', 'protocol');
    const adapterOn = caps.adapterControl ? read('/adapter') : null;
    check(!caps.adapterControl || typeof adapterOn === 'boolean', 'protocol');
    return {
      version, mode: caps.chargeControlMode, limits, limit: cfg.limit,
      pending: osState?.ChargeLimitPending === true,
      systemTopUp: osState?.ChargingToFullOverride === true,
      delta: native ? null : cfg.lowerLimitDelta, once: cfg.chargeOnceTarget || 0,
      sleep: !!caps.sleepHooks, beforeSleep: !!cfg.disableChargingPreSleep,
      idle: !!cfg.preventIdleSleep, lightManaged: !!caps.magSafeLED && ['enabled','always-off'].includes(cfg.controlMagSafeLED),
      adapterOn, unsafeSleep: cfg.preventSleepOnAdapterDisable === true,
      adapterUntil: Date.parse(cfg.adapterDisableUntil) || null,
      disabledUntil: Date.parse(cfg.disableUntil) || null,
      calibration: cal ? { phase: cal.phase, paused: !!cal.paused, canPause: !!cal.canPause,
        canCancel: !!cal.canCancel, remaining: cal.remainingHoldSeconds || 0,
        scheduled: cfg.cron || '', next: Date.parse(cal.scheduledAt) || null } : null,
      calibrating: !!cal && cal.phase !== 'Idle',
    };
  }
  function accepts(c, limit) {
    return !!c && int(limit, 30, 100) && (limit === 100 || !c.limits.length || c.limits.includes(limit))
      && (c.delta == null || limit - c.delta >= 11);
  }

  function create(source, send, save, edition = 'zh') {
    const m = restore(source,edition);
    let previous = null, lastError = null, lastErrorAt = 0, draw = null, warned = -Infinity;
    let sawBattery = false, missingSince = null;
    let migrate = !!source && source.edition !== m.edition;
    return function step(input) {
      const now = input.now, action = input.action || { type:'tick' };
      const b = battery(input.hardware), service = input.service, prefs = m.prefs;
      // Let the native host retry a short gap. Retain only evidence of prior
      // presence. Never carry a percentage, watts or control permission over.
      sawBattery ||= b.present;
      if (b.ready) missingSince = null;
      else if (missingSince == null || now < missingSince || action.type === 'wake' || action.type === 'refresh')
        missingSince = now;
      const portable = input.host?.device?.startsWith('MacBook') || input.host?.model?.startsWith('MacBook');
      b.checking = !b.ready && (sawBattery || !!portable) && now - missingSince < 6000;
      const events = [];
      let c = null, dirty = migrate, error = null, connection = service;
      const activeService = ['managed','external'].includes(service);
      const stopping = action.type === 'quit' || action.type === 'sleep';
      function log(code, value = null, notify = true) {
        if (notify) events.push({ code, value });
        m.log.unshift({ time: now, code, value });
        m.log.length = Math.min(60, m.log.length);
        dirty = true;
      }
      function flush() {
        if (!dirty) return;
        check(save(m) === true, 'storage');
        dirty = migrate = false;
      }
      function request(method, path, value) {
        const response = send(method, path, value);
        check(response?.ok === true, response?.error || 'connection');
        return response.data;
      }
      function refresh() {
        c = null;
        try {
          c = snapshot(path => request('GET', path));
          connection = service;
        } catch (e) { connection = e.message; }
      }
      function write(path, value, method = 'PUT') {
        check(c, 'connection');
        let caught;
        try { request(method, path, value); } catch (e) { caught = e; }
        // Always read the new state, including after a timeout or daemon refusal.
        refresh();
        if (caught) throw caught;
        check(c, 'unconfirmed');
      }
      function idle() {
        check(c && b.ready, 'noControl');
        check(!c.calibrating && !m.hold && !m.drain && c.adapterOn !== false, 'busy');
      }
      function setLimit(n, routine = false) {
        idle();
        check(accepts(c, n), 'unsupported');
        check(!prefs.heat || m.heatOwner !== service || c.mode !== 'legacy' || !b.plugged ||
          b.temperature == null || b.temperature < prefs.threshold || n <= b.percent, 'tooHot');
        if (routine) check(!c.once && !c.disabledUntil, 'busy');
        write('/limit', n);
        check(c.limit === n && !c.once, 'unconfirmed');
        log(routine ? 'scheduledLimit' : 'limit', n, routine);
      }
      function once(target, routine = false) {
        idle();
        check(!c.once && !c.disabledUntil && !c.adapterUntil && !c.systemTopUp && b.plugged && c.limit < 100, 'unavailable');
        check(target === 'full' || (target === 'limit' && c.mode !== 'native'), 'unsupported');
        check(b.percent < (target === 'full' ? 100 : c.limit), 'already');
        check(!prefs.heat || m.heatOwner !== service || c.mode !== 'legacy' || b.temperature == null
          || b.temperature < prefs.threshold, 'tooHot');
        const aim = target === 'full' ? 100 : c.limit;
        write('/charge-once/' + target, null, 'POST');
        check(c.once === aim, 'unconfirmed');
        log(routine ? 'scheduledTopUp' : 'once', aim, routine);
      }
      function stopDrain() {
        check(c && !c.calibrating && c.adapterOn !== null, 'unavailable');
        if (c.adapterOn === false || c.adapterUntil) write('/adapter', true);
        check(c.adapterOn === true && !c.adapterUntil, 'unconfirmed');
        m.drain = null;
        log('powerRestored');
      }
      function protectDrain() {
        if (!m.drain || !c || m.drain.service !== service) return;
        if (c.calibrating || c.adapterOn === null || !c.adapterUntil
            || Math.abs(c.adapterUntil - m.drain.until) > 15000) {
          // A different controller took over. Never undo an unrelated session.
          m.drain = null; dirty = true; return;
        }
        if (!b.ready || b.lidClosed || stopping || now >= m.drain.until || b.percent <= m.drain.target
            || (b.temperature != null && b.temperature >= prefs.threshold)) stopDrain();
      }
      function thermal() {
        const hold = m.hold;
        if (hold && c && service === hold.service) {
          if (c.limit !== hold.cap || c.once || c.disabledUntil || c.calibrating || c.mode !== 'legacy') {
            m.hold = null; dirty = true;
          } else if (action.type === 'quit' || !b.ready || !b.plugged || !prefs.heat
              || b.temperature == null || b.temperature <= prefs.threshold - 3) {
            write('/limit', hold.prior);
            check(c.limit === hold.prior, 'unconfirmed');
            m.hold = null; log('cooled', hold.prior);
          }
          return;
        }
        if (stopping || !c || !b.ready || !prefs.heat || m.heatOwner !== service || hold || m.drain || c.calibrating
            || c.mode !== 'legacy' || !b.plugged || c.adapterOn === false || c.adapterUntil || c.disabledUntil
            || b.temperature == null || b.temperature < prefs.threshold || b.percent < 20
            || b.percent >= 100 || b.percent - c.delta < 11 || (!c.once && b.percent >= c.limit)) return;
        // Never cut wall power as a way of stopping charging. Thermal overrides
        // are limited to the backend that can pause at the current charge.
        m.hold = { service, prior: c.limit, cap: b.percent };
        dirty = true; flush(); // write the recovery record before touching hardware
        write('/limit', b.percent);
        check(c.limit === b.percent && !c.once, 'unconfirmed');
        log('heatHold', b.temperature);
      }
      function applyAction() {
        const v = action.value;
        switch (action.type) {
          case 'tick': case 'refresh': case 'wake': case 'quit': case 'sleep': break;
          case 'pref':
            check(validPref(action.key, v));
            if (action.key === 'schedules') {
              for (const rule of v) {
                const old = prefs.schedules.find(r => r.id === rule.id);
                if (!rule.enabled || (!c && old && old.enabled && old.minute === rule.minute
                  && old.days === rule.days && old.limit === rule.limit)) continue;
                check(c && b.ready && (rule.limit === 'full' || accepts(c, rule.limit)), 'unsupported');
              }
              m.runs = Object.fromEntries(v.filter(r => m.runs[r.id]).map(r => [r.id, m.runs[r.id]]));
              if (c) m.owner = service;
            }
            if (action.key === 'heat' && v) {
              check(c?.mode === 'legacy' && b.temperature != null && b.ready, 'unsupported');
              m.heatOwner = service;
            }
            prefs[action.key] = action.key === 'schedules' ? v.map(rule => ({...rule})) : v;
            dirty = true;
            break;
          case 'erase':
            m.log = []; m.history = []; dirty = true; break;
          case 'detached':
            prefs.heat = false; prefs.schedules = prefs.schedules.map(rule => ({...rule,enabled:false}));
            m.owner = m.heatOwner = m.hold = m.drain = null; dirty = true; break;
          case 'limit': setLimit(v); break;
          case 'once':
            if (v === 'cancel') {
              check(c?.once && !c.calibrating, 'unavailable');
              write('/charge-once/cancel', null, 'POST');
              check(!c.once, 'unconfirmed'); log('cancelOnce', null, false);
            } else once(v);
            break;
          case 'delta':
            idle();
            check(c.delta != null && int(v, c.mode === 'adapter' ? 5 : 1, 20) && c.limit - v >= 11 && c.limit < 100, 'unsupported');
            write('/lower-limit-delta', v);
            check(c.delta === v, 'unconfirmed');
            log('sailing', v, false);
            break;
          case 'drain':
            if (v === 'stop') { stopDrain(); break; }
            idle();
            check(c.adapterOn === true && !c.unsafeSleep && !b.lidClosed && b.plugged
              && !c.once && !c.disabledUntil && !c.adapterUntil && !c.systemTopUp && int(v, 20, b.percent - 1), 'unavailable');
            check(b.temperature == null || b.temperature < prefs.threshold, 'tooHot');
            m.drain = { target: v, until: now + b.drainMinutes * MINUTE, service };
            dirty = true; flush();
            write('/adapter/disable', b.drainMinutes + 'm');
            check(c.adapterUntil && c.adapterOn === false, 'unconfirmed');
            m.drain.until = c.adapterUntil;
            log('discharging', v, false);
            break;
          case 'idle': case 'beforeSleep':
            check(c?.sleep && typeof v === 'boolean', 'unsupported');
            check(b.ready, 'noControl');
            write(action.type === 'idle' ? '/prevent-idle-sleep' : '/disable-charging-pre-sleep', v);
            check(c[action.type] === v, 'unconfirmed');
            break;
          case 'calibration':
            check(c?.calibration && ['start','pause','resume','cancel'].includes(v), 'unsupported');
            if (v === 'start') {
              idle();
              check(!c.once && !c.disabledUntil && !c.adapterUntil && !c.systemTopUp && b.plugged && !b.lidClosed && !c.unsafeSleep, 'unavailable');
              check(b.temperature == null || b.temperature < prefs.threshold, 'tooHot');
            } else if (v === 'pause') check(c.calibration.canPause, 'busy');
            else if (v === 'resume') {
              check(b.ready, 'noControl');
              check(c.calibration.paused, 'busy');
            }
            else check(c.calibration.canCancel, 'busy');
            write('/calibration/' + v, null, 'POST');
            check(c.calibration && (v === 'cancel' ? !c.calibrating :
              v === 'start' ? c.calibrating : c.calibrating && c.calibration.paused === (v === 'pause')), 'unconfirmed');
            log('cal_' + v, null, false);
            break;
          default: check(false);
        }
      }

      function routines() {
        if (action.type !== 'tick' && action.type !== 'wake') return;
        if (!c || !b.ready || service !== m.owner) return;
        const date = new Date(now);
        const stamp = [date.getFullYear(), date.getMonth()+1, date.getDate()].join('-');
        const min = date.getHours() * 60 + date.getMinutes();
        const due = prefs.schedules.filter(r => r.enabled && (r.days & (1 << date.getDay()))
          && min >= r.minute && min < r.minute + 5 && m.runs[r.id] !== stamp);
        if (!due.length) return;
        // A wake can land in several windows. Apply only the latest intent.
        due.sort((a,b) => b.minute - a.minute);
        for (const rule of due) m.runs[rule.id] = stamp;
        dirty = true; flush();
        if (m.hold || m.drain || c.once || c.systemTopUp || c.disabledUntil || c.adapterUntil || c.calibrating || c.adapterOn === false
            || (due[0].limit === 'full' && (!b.plugged || b.percent >= 100 || c.limit === 100))) {
          log('skipped'); return;
        }
        if (due[0].limit === 'full') once('full', true);
        else setLimit(due[0].limit, true);
      }

      if (activeService) refresh();
      // Never carry privileged decisions over to a different daemon. A missing
      // socket alone can be transient, so keep recovery records until confirmed.
      if (c) {
        if (m.hold && m.hold.service !== service) { m.hold = null; dirty = true; }
        if (m.drain && m.drain.service !== service) { m.drain = null; dirty = true; }
        if (prefs.heat && m.heatOwner !== service) { prefs.heat = false; dirty = true; }
        if (m.owner && m.owner !== service && prefs.schedules.some(r => r.enabled)) {
          prefs.schedules = prefs.schedules.map(rule => ({...rule,enabled:false}));
          dirty = true;
        }
      }
      if (m.history.length && (m.history[0][0] < now - 7 * DAY || m.history.at(-1)[0] > now)) {
        m.history = m.history.filter(row => row[0] >= now - 7 * DAY && row[0] <= now);
        dirty = true;
      }
      try {
        protectDrain();
        if (action.type !== 'pref' || !['threshold','heat'].includes(action.key)) thermal();
        applyAction();
        if (action.type === 'pref' && ['threshold','heat'].includes(action.key)) thermal();
        routines();
      } catch (e) {
        error = e.message;
        // A recovery record is written before a request. A failed request is
        // not an active override if the daemon confirms its previous state.
        if (c && m.hold?.service === service && (c.limit !== m.hold.cap || c.once)) {
          m.hold = null; dirty = true;
        }
        if (c && m.drain?.service === service && c.adapterOn === true && !c.adapterUntil) {
          m.drain = null; dirty = true;
        }
        if (error !== lastError || now - lastErrorAt > 30 * MINUTE) {
          log('failure', error, ['tick','wake','quit','sleep'].includes(action.type));
          lastError = error; lastErrorAt = now;
        }
      }
      // Discharge notifications are advisory only. Never accumulate stale
      // observations through sleep, a missing sensor or a clock jump.
      if (!prefs.notifications || !prefs.drawAlert || stopping || !b.ready || b.plugged ||
          b.watts == null || -b.watts < prefs.drawAlert || action.type === 'erase' ||
          (action.type === 'pref' && action.key === 'drawAlert')) {
        draw = null;
      } else if (action.type === 'tick' || action.type === 'wake') {
        if (!draw || now-draw.last > 35000 || now < draw.last) draw = {start:now, fired:false};
        draw.last = now;
        if (warned > now) warned = -Infinity;
        if (!draw.fired && now-draw.start >= 2*MINUTE && now-warned >= 15*MINUTE) {
          draw.fired = true;
          warned = now;
          log('highDraw',prefs.drawAlert);
        }
      }
      if (!stopping && b.ready && action.type !== 'erase') {
        if (previous?.present) {
          if (b.plugged !== previous.plugged && !m.drain) log(b.plugged ? 'connected' : 'unplugged', null, false);
          if (b.percent <= prefs.low && previous.percent > prefs.low && !b.plugged) log('low', b.percent);
          if (b.percent === 100 && previous.percent < 100) log('full');
          if (!c && b.plugged && b.percent >= prefs.reminder && previous.percent < prefs.reminder)
            log('reminder', prefs.reminder);
          if (c?.limit < 100 && !c.once && !c.systemTopUp && !c.pending && !m.hold && !c.calibrating && b.plugged
              && b.percent >= c.limit && previous.percent < c.limit) log('reached', c.limit);
          if (previous.temperature != null && b.temperature >= prefs.threshold && previous.temperature < prefs.threshold && !m.hold)
            log('hot', b.temperature);
        }
        if (prefs.record) {
          const last = m.history[m.history.length-1];
          if (!last || now - last[0] >= 5 * MINUTE) {
            m.history.push([now,b.percent,b.temperature,b.watts,+b.plugged,b.health,b.cycles,
              b.voltage,b.load,b.input,b.inputVoltage,b.current]);
            dirty = true;
          }
        }
        previous = b;
      } else if (!b.ready) previous = null;
      try { flush(); } catch (_) { error = 'storage'; }
      return { now, b, c, connection, service, host: input.host || {}, prefs, events, error,
        history: m.history, log: m.log, hold: m.hold, drain: m.drain,
        heatActive: !!(c?.mode === 'legacy' && m.heatOwner === service && prefs.heat && b.temperature != null) };
    };
  }
  const api = {create, battery, electric, accepts, validPref, snapshot, restore};
  root.Voltide = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
