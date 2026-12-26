/**
 * The Lying Castle — 1280×720 Reactive Puzzle-Platformer Engine
 * Features textured offscreen sprites (TLCSprites), multi-layer gothic parallax,
 * full event/trigger scripting system, Time-Echo previous-run ghost, fleeing keys,
 * legging/winged fleeing doors, gargoyle crushers (standable!), lever bridges,
 * shy ghosts, mimic chests, HUD physics blocks, Settings-menu hacks, and Boss arena.
 */
window.TLCEngine = (function () {
  const VW = 1280;
  const VH = 720;
  const TILE = 40;

  const PHYS = {
    playerW: 28,
    playerH: 42,
    smallW: 16,
    smallH: 24,
    moveSpeed: 285,
    accelGround: 2650,
    accelAir: 1950,
    frictionGround: 2700,
    frictionIce: 220,
    gravity: 1620,
    fallMult: 1.16,
    maxFall: 760,
    jumpVel: -655,
    jumpCut: 0.50,
    coyoteMax: 0.110,
    jumpBufferMax: 0.110,
    respawnDelay: 0.40
  };

  let canvas = null;
  let ctx = null;
  let running = false;
  let paused = false;
  let rafId = null;
  let lastTime = 0;

  let hooks = {
    onStageClear: null,
    onDeath: null,
    onGem: null,
    onNarrator: null,
    onStats: null,
    onMissingGearState: null,
    onFakeDeath: null
  };

  let stageDef = null;
  let castleDef = null;
  let state = null;
  let globalTime = 0;
  let screenShake = 0;
  let hitStop = 0;
  let flashAlpha = 0;
  let flashColor = '#ffffff';
  let particles = [];
  let bats = [];
  let floatingTexts = [];
  let bgMotes = [];
  let footstepTimer = 0;
  let gearBorrowed = false;
  let gearPlaced = false;
  let portalCooldown = 0;

  // Time-Echo recording across deaths in the same stage
  let echoCacheKey = '';
  let lastEchoFrames = [];
  let currentEchoFrames = [];
  let echoSampleTimer = 0;

  for (let i = 0; i < 48; i++) {
    bgMotes.push({
      x: Math.random() * VW,
      y: Math.random() * VH,
      r: 1.1 + Math.random() * 2.5,
      sp: 10 + Math.random() * 22,
      ph: Math.random() * Math.PI * 2,
      gold: Math.random() > 0.42
    });
  }

  function clone(o) { return o ? JSON.parse(JSON.stringify(o)) : o; }
  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  function vibrate(ms) {
    try { window.AndroidBridge && window.AndroidBridge.vibrate && window.AndroidBridge.vibrate(ms); } catch (e) {}
  }

  function init(canvasEl, callbacks) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    if (window.TLCSprites) window.TLCSprites.init();
    if (callbacks) Object.assign(hooks, callbacks);
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = canvas.parentElement || document.body;
    const pw = parent.clientWidth || window.innerWidth;
    const ph = parent.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(pw * dpr));
    canvas.height = Math.max(1, Math.floor(ph * dpr));
    canvas.style.width = pw + 'px';
    canvas.style.height = ph + 'px';
  }

  function loadStage(castle, def, opts) {
    castleDef = castle;
    stageDef = def;
    const isRetry = Boolean(opts && opts.keepDeaths && state);
    const keepDeaths = isRetry ? state.deathsThisRun : 0;
    const keepElapsed = isRetry ? state.elapsed : 0;
    const gemAlreadyCollected = window.TLCStorage && window.TLCStorage.hasGem(castle.id, def.stage);

    // Save Time-Echo trace for Time-Echo stages when retrying!
    const key = castle.id + '-' + def.stage;
    if (key !== echoCacheKey) {
      echoCacheKey = key;
      lastEchoFrames = [];
      currentEchoFrames = [];
    } else if (isRetry && currentEchoFrames.length > 8) {
      lastEchoFrames = currentEchoFrames.slice(0, 1200);
      currentEchoFrames = [];
    }
    echoSampleTimer = 0;

    gearBorrowed = false;
    gearPlaced = false;
    portalCooldown = 0;
    particles = [];
    bats = [];
    floatingTexts = [];
    screenShake = 0;
    hitStop = 0;
    flashAlpha = 0;

    const solids = (def.solids || []).map((s, i) => ({
      ...clone(s),
      _idx: i,
      _baseX: s.x,
      _baseY: s.y,
      active: s.active !== false,
      _wpIdx: 0,
      _waitTimer: 0,
      _dx: 0,
      _dy: 0,
      _targetX: s.x,
      _targetY: s.y,
      _sliding: false,
      _collapsing: false,
      _collapseTimer: 0,
      _vy: 0
    }));

    const crumble = (def.crumble || []).map(c => ({
      ...clone(c),
      state: 'solid',
      timer: 0,
      delay: c.delay != null ? c.delay : 0.42,
      respawn: c.respawn != null ? c.respawn : 2.6
    }));

    const fakeFloors = (def.fakeFloors || []).map(f => ({
      ...clone(f),
      dropped: false,
      triggered: false,
      delay: f.delay != null ? f.delay : 0.14,
      timer: 0
    }));

    const falseWalls = (def.falseWalls || []).map(w => ({
      ...clone(w),
      alpha: 1,
      revealed: false
    }));

    const spikes = (def.spikes || []).map(sp => ({
      ...clone(sp),
      _baseX: sp.x,
      _baseY: sp.y,
      active: sp.active !== false,
      decoy: Boolean(sp.decoy),
      _wobble: Math.random() * Math.PI * 2,
      _dropping: false,
      _dropped: false,
      _dropTimer: 0,
      _vy: 0,
      _bounced: 0,
      _popScale: sp.active === false ? 0 : 1
    }));

    const crushers = (def.crushers || []).map(cr => ({
      ...clone(cr),
      w: cr.w || 80,
      h: cr.h || 64,
      _baseY: cr.y,
      state: 'idle', // idle | rattle | slam | rested | rising
      timer: 0,
      vy: 0,
      targetY: cr.targetY != null ? cr.targetY : 600,
      triggerDist: cr.triggerDist || 95,
      autoReturn: Boolean(cr.autoReturn)
    }));

    const plates = (def.plates || []).map(p => ({
      ...clone(p),
      pressed: false,
      wasPressed: false,
      latched: false
    }));

    const buttons = (def.buttons || []).map(b => ({
      ...clone(b),
      pressed: false,
      cooldownTime: b.cooldown != null ? b.cooldown : 0.55,
      _cd: 0,
      _shake: 0
    }));

    const levers = (def.levers || []).map(lv => ({
      ...clone(lv),
      pulled: Boolean(lv.pulled),
      _cd: 0
    }));

    const boxes = (def.boxes || []).map(bx => ({
      ...clone(bx),
      w: bx.w || 44,
      h: bx.h || 44,
      vx: 0,
      vy: 0,
      onGround: false
    }));

    const shooters = (def.shooters || []).map(sh => ({
      ...clone(sh),
      active: sh.active !== false,
      timer: sh.delay != null ? sh.delay : (sh.interval || 2.3) * 0.5,
      warnTimer: 0,
      recoil: 0,
      firedOnce: false
    }));

    const ghosts = (def.ghosts || []).map(g => ({
      ...clone(g),
      _baseX: g.x,
      _baseY: g.y,
      active: g.active !== false,
      shy: false,
      _whisperCd: 0,
      _phase: Math.random() * Math.PI * 2,
      _said: false
    }));

    const mimics = (def.mimics || []).map(m => ({
      ...clone(m),
      w: 44,
      h: 34,
      vx: 0,
      vy: 0,
      opened: false,
      _phase: Math.random() * Math.PI * 2
    }));

    const springs = (def.springs || []).map(s => ({
      ...clone(s),
      _compress: 0
    }));

    const keys = (def.keys || []).map(k => ({
      ...clone(k),
      _baseX: k.x,
      _baseY: k.y,
      collected: false,
      _phase: Math.random() * Math.PI * 2,
      _wpIdx: 0,
      _targetX: k.x,
      _targetY: k.y,
      _fleeCd: 0
    }));

    const doors = (def.doors || []).map(d => ({
      ...clone(d),
      w: d.w || 64,
      h: d.h || 86,
      _baseX: d.x,
      _baseY: d.y,
      locked: Boolean(d.locked),
      hidden: Boolean(d.hidden),
      _ran: false,
      _runningAnim: 0,
      _targetX: d.x,
      _targetY: d.y,
      _exploded: false
    }));

    const signs = (def.signs || []).map(sg => ({ ...clone(sg), _said: false }));

    const triggers = (def.triggers || []).map(tr => ({
      ...clone(tr),
      fired: false,
      _pending: false,
      _timer: 0
    }));

    const hudBlocks = (def.hudBlocks || []).map(hb => ({
      ...clone(hb),
      active: hb.active !== false,
      _hit: false,
      _vy: 0,
      _falling: false
    }));

    const settingsTricks = (def.settingsTricks || []).map(st => ({
      ...clone(st),
      sleeping: false,
      resolved: false
    }));

    const boss = def.boss ? {
      ...clone(def.boss),
      w: 98,
      h: 108,
      _baseX: def.boss.x,
      _baseY: def.boss.y,
      hp: def.boss.hp || 3,
      maxHp: def.boss.hp || 3,
      phase: 'intro',
      timer: 1.2,
      vx: 115,
      vy: 0,
      hurtTimer: 0,
      facing: -1,
      waveFired: false
    } : null;

    const crystals = (def.crystals || []).map(cr => ({
      ...clone(cr),
      broken: false,
      _phase: Math.random() * Math.PI * 2
    }));

    state = {
      player: {
        x: def.spawn ? def.spawn.x : 80,
        y: def.spawn ? def.spawn.y : 520,
        w: PHYS.playerW,
        h: PHYS.playerH,
        vx: 0, vy: 0,
        facing: 1,
        onGround: false,
        onIce: false,
        coyote: 0,
        jumpBuffer: 0,
        scaleX: 1,
        scaleY: 1,
        dead: false,
        respawnTimer: 0,
        clearing: false,
        clearTimer: 0,
        lanternOn: def.lanternDefault !== false,
        hasKey: false,
        invuln: 0,
        runCycle: 0,
        panic: false,
        small: false,
        invertControls: Boolean(def.invertControls),
        jumpCount: 0,
        standStillTime: 0,
        deathHat: null
      },
      gravityDir: def.gravity || 1,
      baseGravityDir: def.gravity || 1,
      solids,
      crumble,
      fakeFloors,
      falseWalls,
      spikes,
      crushers,
      plates,
      buttons,
      levers,
      boxes,
      shooters,
      arrows: [],
      ghosts,
      mimics,
      springs,
      winds: clone(def.winds || []),
      gravityZones: clone(def.gravityZones || []),
      portals: clone(def.portals || []),
      lanternSecrets: clone(def.lanternSecrets || []),
      mirrorClones: (def.mirrorClones || []).map(mc => ({ ...clone(mc), x: 600, y: 500, w: PHYS.playerW, h: PHYS.playerH, facing: -1 })),
      keys,
      doors,
      signs,
      triggers,
      hudBlocks,
      settingsTricks,
      banners: clone(def.banners || []),
      chains: clone(def.chains || []),
      torches: clone(def.torches || []),
      gem: def.gem ? { x: def.gem.x, y: def.gem.y, collected: gemAlreadyCollected, _phase: 0 } : null,
      boss,
      crystals,
      hasEcho: Boolean(def.timeEcho),
      echoActive: lastEchoFrames.length > 8,
      echoCursor: 0,
      echoEntity: { x: 0, y: 0, w: PHYS.playerW, h: PHYS.playerH },
      darkness: def.darkness != null ? def.darkness : 0.14,
      brightnessMod: 1.0,
      elapsed: keepElapsed,
      deathsThisRun: keepDeaths,
      hasSettingsGear: settingsTricks.some(t => t.kind === 'missingGear'),
      hasMuteGuard: settingsTricks.some(t => t.kind === 'muteGuard'),
      hasSettingsGravity: settingsTricks.some(t => t.kind === 'settingsGravity'),
      hasSettingsBrightness: settingsTricks.some(t => t.kind === 'settingsBrightness'),
      fakeDeathTriggered: false
    };

    if (window.TLCStorage) {
      applySettings(window.TLCStorage.getState().settings);
    }

    if (hooks.onMissingGearState) {
      hooks.onMissingGearState({
        needed: state.hasSettingsGear && !gearBorrowed && !gearPlaced,
        borrowed: gearBorrowed,
        placed: gearPlaced
      });
    }

    if (def.narrator && !(opts && opts.silent)) say(def.narrator, 4.4);
    if (window.TLCAudio) {
      const theme = def.theme || (def.boss ? 'boss' : (castle.music || 'adventure'));
      window.TLCAudio.playMusic(theme);
    }
    if (hooks.onStats) {
      hooks.onStats({
        castleId: castle.id,
        stage: def.stage,
        title: def.title,
        deaths: state.deathsThisRun,
        hasGem: state.gem ? state.gem.collected : false
      });
    }

    // Fire onDeathCount triggers if retrying!
    if (isRetry) {
      runScriptTriggers('onDeathCount', { deaths: state.deathsThisRun });
    }
  }

  function applySettings(settings) {
    if (!state || !settings) return;
    state.brightnessMod = settings.brightness != null ? settings.brightness : 1.0;

    for (const st of state.settingsTricks) {
      if (st.kind === 'muteGuard') {
        const vol = settings.sfxVolume != null ? settings.sfxVolume : 1;
        const mvol = settings.musicVolume != null ? settings.musicVolume : 1;
        const shouldSleep = vol <= 0.04 || mvol <= 0.04;
        if (shouldSleep && !st.sleeping) {
          st.sleeping = true;
          st.resolved = true;
          say('Zzz... bless this silence. Sneak right past!', 3.2);
          spawnParticles(st.x + 28, st.y, '#88d8ff', 14, 70);
          if (st.targetId) execAction({ type: 'open', targetId: st.targetId });
        } else if (!shouldSleep && st.sleeping) {
          st.sleeping = false;
        }
      }
      if (st.kind === 'settingsGravity') {
        const nextDir = settings.gravityInverted ? -1 : state.baseGravityDir;
        if (nextDir !== state.gravityDir) {
          state.gravityDir = nextDir;
          say(nextDir < 0 ? 'Who twisted my Settings gravity?!' : 'Ah, floor is floor again.', 2.6);
          window.TLCAudio && window.TLCAudio.playSfx('portal');
        }
      }
      if (st.kind === 'settingsBrightness') {
        if ((settings.brightness || 1) >= 1.2 || (settings.brightness || 1) <= 0.55) {
          if (!st.resolved) {
            st.resolved = true;
            say('Ooh! Secret ink revealed!', 2.8);
            if (st.targetId) execAction({ type: 'showPlatform', targetId: st.targetId });
            window.TLCAudio && window.TLCAudio.playSfx('gem');
          }
        }
      }
    }
    runScriptTriggers('onSettingsChange', { settings });
  }

  function borrowSettingsGear() {
    if (!state || !state.hasSettingsGear || gearBorrowed || gearPlaced) return false;
    gearBorrowed = true;
    say('You stole my Settings gear?! Plug it into the bridge socket!', 3.6);
    window.TLCAudio && window.TLCAudio.playSfx('keySparkle');
    if (hooks.onMissingGearState) hooks.onMissingGearState({ needed: false, borrowed: true, placed: false });
    return true;
  }

  function completeFakeDeathEscape() {
    if (!state || state.player.clearing) return;
    state.player.clearing = true;
    state.player.clearTimer = 0.25;
    window.TLCAudio && window.TLCAudio.playSfx('victory');
  }

  function say(text, dur = 3.6) {
    if (hooks.onNarrator) hooks.onNarrator(text, dur);
  }

  function spawnParticles(x, y, color, count = 10, speed = 150, upBias = 0) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.8) * speed;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + upBias,
        r: 2.2 + Math.random() * 3.8,
        color,
        life: 0.25 + Math.random() * 0.38,
        maxLife: 0.63
      });
    }
  }

  function spawnBats(x, y, count = 7) {
    for (let i = 0; i < count; i++) {
      bats.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 260,
        vy: -120 - Math.random() * 140,
        ph: Math.random() * Math.PI * 2,
        life: 1.6 + Math.random() * 0.8
      });
    }
  }

  function addFloatingText(x, y, text, color = '#ffd166', life = 1.25) {
    floatingTexts.push({ x, y, text, color, life, maxLife: life });
  }

  // ==================== REACTIVE TRIGGER & SCRIPTING ENGINE ====================
  function runScriptTriggers(eventType, payload) {
    if (!state) return;
    for (const tr of state.triggers) {
      if (tr.fired && tr.once !== false) continue;
      if (tr.on !== eventType) continue;
      if (eventType === 'onButtonPress' && tr.id && payload.id !== tr.id) continue;
      if (eventType === 'onLeverPull' && tr.id && payload.id !== tr.id) continue;
      if (eventType === 'onJumpCount' && payload.count < (tr.count || 1)) continue;
      if (eventType === 'onStandStill' && payload.time < (tr.sec || 3.0)) continue;
      if (eventType === 'onDeathCount' && payload.deaths < (tr.count || 1)) continue;

      tr.fired = true;
      if (tr.text) say(tr.text, tr.dur || 3.2);
      const actions = tr.actions || (tr.action ? [tr] : []);
      for (const a of actions) execAction(a);
    }
  }

  function execAction(a) {
    if (!a || !state) return;
    const type = a.type || a.action;
    const tid = a.targetId;

    if (type === 'say' && a.text) { say(a.text, a.dur || 3.0); return; }
    if (type === 'gotcha') { window.TLCAudio && window.TLCAudio.playSfx('gotcha'); if (a.text) say(a.text, 3.0); return; }

    if (type === 'collapseFloor') {
      for (const s of state.solids) {
        if (s.id === tid) {
          s._collapsing = true;
          s._collapseTimer = a.delay != null ? a.delay : 0.35;
          window.TLCAudio && window.TLCAudio.playSfx('trapdoorCreak');
          screenShake = 6;
        }
      }
      return;
    }

    if (type === 'slidePlatform') {
      for (const s of state.solids) {
        if (s.id === tid) {
          s._sliding = true;
          s._targetX = a.toX != null ? a.toX : s.x + (a.dx || 0);
          s._targetY = a.toY != null ? a.toY : s.y + (a.dy || 0);
          s.speed = a.speed || s.speed || 260;
          window.TLCAudio && window.TLCAudio.playSfx('leverClank');
        }
      }
      return;
    }

    if (type === 'open' || type === 'hidePlatform' || type === 'disable') {
      for (const s of state.solids) if (s.id === tid) { s.active = false; spawnParticles(s.x + s.w / 2, s.y + s.h / 2, '#f2b84b', 10, 90); }
      for (const sp of state.spikes) if (sp.id === tid) sp.active = false;
      for (const sh of state.shooters) if (sh.id === tid) sh.active = false;
      for (const d of state.doors) if (d.id === tid) { d.locked = false; d.hidden = false; window.TLCAudio && window.TLCAudio.playSfx('doorOpen'); }
      return;
    }

    if (type === 'close' || type === 'showPlatform' || type === 'enable') {
      for (const s of state.solids) if (s.id === tid) { s.active = true; spawnParticles(s.x + s.w / 2, s.y + s.h / 2, '#72efdd', 10, 90); }
      for (const sp of state.spikes) if (sp.id === tid) sp.active = true;
      for (const sh of state.shooters) if (sh.id === tid) sh.active = true;
      for (const d of state.doors) if (d.id === tid) d.hidden = false;
      return;
    }

    if (type === 'togglePlatform' || type === 'toggle') {
      for (const s of state.solids) if (s.id === tid) s.active = !s.active;
      for (const sp of state.spikes) if (sp.id === tid) sp.active = !sp.active;
      for (const sh of state.shooters) if (sh.id === tid) sh.active = !sh.active;
      return;
    }

    if (type === 'popSpikes') {
      for (const sp of state.spikes) {
        if (sp.id === tid) {
          sp.active = true;
          sp._popScale = 0.1;
          window.TLCAudio && window.TLCAudio.playSfx('spikePop');
          screenShake = 4;
        }
      }
      return;
    }

    if (type === 'retractSpikes') {
      for (const sp of state.spikes) if (sp.id === tid) sp.active = false;
      return;
    }

    if (type === 'fireArrowVolley') {
      for (const sh of state.shooters) {
        if (!tid || sh.id === tid) {
          sh.warnTimer = 0.25;
        }
      }
      window.TLCAudio && window.TLCAudio.playSfx('gotcha');
      return;
    }

    if (type === 'doorFlees') {
      for (const d of state.doors) {
        if (!tid || d.id === tid) {
          d._ran = true;
          d._targetX = a.toX != null ? a.toX : d.x + (a.dx || 520);
          d._targetY = a.toY != null ? a.toY : d.y + (a.dy || 0);
          window.TLCAudio && window.TLCAudio.playSfx('doorFlee');
          say(a.text || 'Nope! Legs engaged — catch me!', 2.9);
          spawnParticles(d.x + d.w / 2, d.y + d.h, '#ffd166', 14, 120, -60);
        }
      }
      return;
    }

    if (type === 'swapFakeDoor') {
      for (const d of state.doors) {
        if (d.id === a.fakeId || (d.decoy && !a.fakeId)) {
          d._exploded = true;
          d.hidden = true;
          spawnBats(d.x + d.w / 2, d.y + d.h / 2, 9);
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#ff6b9d', 22, 180, -80);
        }
        if (d.id === a.realId || (!d.decoy && !a.realId)) {
          d.hidden = false;
          d.locked = false;
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#ffd166', 18, 130);
        }
      }
      window.TLCAudio && window.TLCAudio.playSfx('gotcha');
      window.TLCAudio && window.TLCAudio.playSfx('doorOpen');
      return;
    }

    if (type === 'wakeGhosts') {
      for (const g of state.ghosts) if (!tid || g.id === tid) { g.active = true; g.radius = 9999; }
      window.TLCAudio && window.TLCAudio.playSfx('ghostLaugh');
      return;
    }

    if (type === 'dropCrusher') {
      for (const cr of state.crushers) if (!tid || cr.id === tid) {
        if (cr.state === 'idle') { cr.state = 'rattle'; cr.timer = 0.28; }
      }
      return;
    }

    if (type === 'flipGravity') {
      state.gravityDir *= -1;
      screenShake = 5;
      window.TLCAudio && window.TLCAudio.playSfx('portal');
      return;
    }

    if (type === 'invertControls') {
      state.player.invertControls = !state.player.invertControls;
      window.TLCAudio && window.TLCAudio.playSfx('gotcha');
      addFloatingText(state.player.x + 14, state.player.y - 16, state.player.invertControls ? 'CONTROLS FLIPPED!' : 'NORMAL!', '#ff99c8', 1.5);
      return;
    }

    if (type === 'shrinkPlayer') {
      const p = state.player;
      p.small = !p.small;
      p.w = p.small ? PHYS.smallW : PHYS.playerW;
      p.h = p.small ? PHYS.smallH : PHYS.playerH;
      spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#a78bfa', 14, 100);
      window.TLCAudio && window.TLCAudio.playSfx('portal');
      addFloatingText(p.x + 10, p.y - 14, p.small ? 'TINY!' : 'BIG!', '#c4b5fd', 1.2);
      return;
    }

    if (type === 'spawnMimicChest') {
      state.mimics.push({ x: a.x || 560, y: a.y || 520, w: 44, h: 34, vx: 0, vy: 0, mimic: true, opened: false, _phase: 0 });
      window.TLCAudio && window.TLCAudio.playSfx('gotcha');
      return;
    }

    if (type === 'unlockDoor') {
      for (const d of state.doors) if (!tid || d.id === tid) {
        d.locked = false; d.hidden = false;
        window.TLCAudio && window.TLCAudio.playSfx('doorOpen');
        spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#ffd166', 18, 120);
      }
      return;
    }

    if (type === 'hudInteract') {
      for (const hb of state.hudBlocks) if (!tid || hb.id === tid) {
        hb.active = true;
        hb._falling = Boolean(a.drop);
      }
      window.TLCAudio && window.TLCAudio.playSfx('gotcha');
      return;
    }

    if (type === 'hurtBoss') {
      damageBoss();
      return;
    }

    if (type === 'fakeDeath' && !state.fakeDeathTriggered) {
      state.fakeDeathTriggered = true;
      window.TLCAudio && window.TLCAudio.playSfx('gotcha');
      if (hooks.onFakeDeath) hooks.onFakeDeath();
      return;
    }

    if (type === 'shiftPortals') {
      for (const pt of state.portals) {
        if (pt.altX != null) {
          const ox = pt.x, oy = pt.y;
          pt.x = pt.altX; pt.y = pt.altY;
          pt.altX = ox; pt.altY = oy;
          spawnParticles(pt.x + pt.w / 2, pt.y + pt.h / 2, pt.color || '#a78bfa', 8, 70);
        }
      }
      return;
    }

    if (type === 'sleepGuard') {
      for (const st of state.settingsTricks) if (st.kind === 'muteGuard') {
        st.sleeping = true; st.resolved = true;
        say('Shh! Standing still made him nod off!', 3.0);
        if (st.targetId) execAction({ type: 'open', targetId: st.targetId });
      }
    }
  }

  function damageBoss() {
    const b = state.boss;
    if (!b || b.hurtTimer > 0 || b.phase === 'defeated') return;
    b.hp--;
    b.hurtTimer = 1.0;
    hitStop = 0.055;
    screenShake = 14;
    flashColor = '#ffd166';
    flashAlpha = 0.34;
    window.TLCAudio && window.TLCAudio.playSfx('bossHit');
    vibrate(80);
    spawnParticles(b.x + b.w / 2, b.y + b.h / 2, '#ffd166', 28, 280, -80);
    if (b.hp <= 0) {
      b.phase = 'defeated';
      spawnBats(b.x + b.w / 2, b.y + b.h / 2, 12);
      say('My THREE Lie Crystals! Fine, you earned Castle 2... for now!', 4.8);
      addFloatingText(b.x + b.w / 2, b.y - 18, 'DEFEATED!', '#6ef2b4', 2.2);
      execAction({ type: 'unlockDoor' });
    } else {
      b.phase = 'stunned';
      b.timer = 1.4;
      say(['Ow! That was a genuine crystal!', 'Stop dropping MY crushers on me!'][b.hp % 2], 3.0);
      addFloatingText(b.x + b.w / 2, b.y - 16, b.hp + ' CRYSTALS LEFT', '#ffd166', 1.5);
    }
  }

  function fireShooter(sh) {
    if (sh.decoy) {
      window.TLCAudio && window.TLCAudio.playSfx('gotcha');
      addFloatingText(sh.x + 18, sh.y, 'poof!', '#9ad9ea', 0.9);
      spawnParticles(sh.x + 18, sh.y + 18, '#ccc', 6, 70);
      return;
    }
    const spd = sh.speed || 460;
    let vx = 0, vy = 0, w = 32, h = 8;
    if (sh.dir === 'left') vx = -spd;
    else if (sh.dir === 'right') vx = spd;
    else if (sh.dir === 'down') { vy = spd; w = 8; h = 32; }
    else if (sh.dir === 'up') { vy = -spd; w = 8; h = 32; }
    state.arrows.push({
      x: sh.x + (sh.dir === 'right' ? 28 : sh.dir === 'left' ? -22 : 14),
      y: sh.y + (sh.dir === 'down' ? 28 : sh.dir === 'up' ? -22 : 14),
      w, h, vx, vy, dir: sh.dir, stuck: false, life: 4.0
    });
    sh.recoil = 0.22;
    window.TLCAudio && window.TLCAudio.playSfx('arrowFire');
  }

  function killPlayer(reason) {
    const p = state.player;
    if (p.dead || p.clearing || p.invuln > 0) return;
    p.dead = true;
    p.respawnTimer = PHYS.respawnDelay;
    p.deathHat = { x: p.x + p.w / 2, y: p.y + 10, vx: -p.facing * 95, vy: -320, rot: 0 };
    state.deathsThisRun++;
    hitStop = 0.05;
    screenShake = 11;
    flashColor = '#ff5a6e';
    flashAlpha = 0.28;
    spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#f7b24b', 20, 230, -80);
    spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#ff5a6e', 12, 160, -40);
    window.TLCAudio && window.TLCAudio.playSfx('death');
    vibrate(48);
    if (reason) addFloatingText(p.x + p.w / 2, p.y - 12, reason, '#ff8596', 1.0);
    if (hooks.onDeath) hooks.onDeath(state.deathsThisRun, reason);
  }

  function start() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }
  function setPaused(p) {
    paused = Boolean(p);
    if (!paused) lastTime = performance.now();
  }
  function restartStage() {
    if (!castleDef || !stageDef) return;
    loadStage(castleDef, stageDef, { keepDeaths: true, silent: true });
    window.TLCAudio && window.TLCAudio.playSfx('uiClick');
  }

  function getSolidRects() {
    const out = [];
    for (const s of state.solids) {
      if (s.active) out.push({ ref: s, x: s.x, y: s.y, w: s.w, h: s.h, ice: s.ice, oneWay: s.oneWay, _dx: s._dx || 0 });
    }
    for (const c of state.crumble) {
      if (c.state !== 'gone') out.push({ ref: c, x: c.x, y: c.y, w: c.w, h: c.h, crumble: true });
    }
    for (const f of state.fakeFloors) {
      if (!f.dropped) out.push({ ref: f, x: f.x, y: f.y, w: f.w, h: f.h, fakeFloor: true });
    }
    // Standable gargoyle crushers!
    for (const cr of state.crushers) {
      out.push({ ref: cr, x: cr.x, y: cr.y, w: cr.w, h: cr.h, crusher: true });
    }
    for (const ls of state.lanternSecrets) {
      const on = state.player.lanternOn;
      if ((ls.kind === 'solidWhenOff' && !on) || (ls.kind === 'solidWhenOn' && on)) {
        out.push({ ref: ls, x: ls.x, y: ls.y, w: ls.w, h: ls.h, lanternSolid: true });
      }
    }
    for (const hb of state.hudBlocks) {
      if (hb.active && hb.solid !== false) out.push({ ref: hb, x: hb.x, y: hb.y, w: hb.w, h: hb.h, hud: true });
    }
    return out;
  }

  function moveAndCollide(ent, dt, solidRects, includeBoxes, isBox) {
    const prevY = ent.y;
    const prevBottom = ent.y + ent.h;
    const gDir = state.gravityDir;

    ent.x += ent.vx * dt;
    if (ent.x < 0) { ent.x = 0; ent.vx = 0; }
    if (ent.x + ent.w > VW) { ent.x = VW - ent.w; ent.vx = 0; }

    for (const s of solidRects) {
      if (s.oneWay) continue;
      if (overlap(ent, s)) {
        if (ent.vx > 0) ent.x = s.x - ent.w;
        else if (ent.vx < 0) ent.x = s.x + s.w;
        ent.vx = 0;
      }
    }
    if (includeBoxes) {
      const pushables = state.boxes.concat(state.mimics.filter(m => m.pushable));
      for (const bx of pushables) {
        if (bx === ent) continue;
        if (overlap(ent, bx)) {
          if (!isBox && bx.pushable !== false) {
            const pushDir = ent.vx >= 0 ? 1 : -1;
            const prevBx = bx.x;
            bx.x += pushDir * Math.min(Math.abs(ent.vx) * dt, 185 * dt);
            bx.x = Math.max(0, Math.min(VW - bx.w, bx.x));
            for (const s of solidRects) {
              if (!s.oneWay && overlap(bx, s)) bx.x = pushDir > 0 ? s.x - bx.w : s.x + s.w;
            }
            for (const ob of pushables) {
              if (ob !== bx && overlap(bx, ob)) bx.x = pushDir > 0 ? ob.x - bx.w : ob.x + ob.w;
            }
            ent.x = pushDir > 0 ? bx.x - ent.w : bx.x + bx.w;
            if (Math.abs(bx.x - prevBx) < 0.1) ent.vx = 0;
          } else {
            ent.x = ent.vx > 0 ? bx.x - ent.w : bx.x + bx.w;
            ent.vx = 0;
          }
        }
      }
    }

    const wasGround = ent.onGround;
    ent.onGround = false;
    ent.onIce = false;
    ent.y += ent.vy * dt;

    for (const s of solidRects) {
      if (s.oneWay) {
        if (gDir > 0 && ent.vy >= 0 && prevBottom <= s.y + 12 && overlap(ent, s)) {
          ent.y = s.y - ent.h; ent.vy = 0; ent.onGround = true; ent.onIce = Boolean(s.ice);
          if (s._dx) ent.x += s._dx;
        }
        continue;
      }
      if (overlap(ent, s)) {
        if (ent.vy > 0) {
          ent.y = s.y - ent.h; ent.vy = 0;
          if (gDir > 0) {
            ent.onGround = true; ent.onIce = Boolean(s.ice);
            if (s._dx) ent.x += s._dx;
            if (s.crumble && !isBox && s.ref.state === 'solid') {
              s.ref.state = 'shaking'; s.ref.timer = s.ref.delay;
              window.TLCAudio && window.TLCAudio.playSfx('crumble');
            }
            if (s.fakeFloor && !isBox && !s.ref.triggered) {
              s.ref.triggered = true; s.ref.timer = s.ref.delay;
            }
          }
        } else if (ent.vy < 0) {
          ent.y = s.y + s.h; ent.vy = 0;
          if (gDir < 0) { ent.onGround = true; ent.onIce = Boolean(s.ice); if (s._dx) ent.x += s._dx; }
        }
      }
    }

    if (includeBoxes) {
      for (const bx of state.boxes.concat(state.mimics.filter(m => m.pushable))) {
        if (bx === ent) continue;
        if (overlap(ent, bx)) {
          if (ent.vy > 0 && prevY + ent.h <= bx.y + 18) {
            ent.y = bx.y - ent.h; ent.vy = 0;
            if (gDir > 0) ent.onGround = true;
          } else if (ent.vy < 0 && prevY >= bx.y + bx.h - 18) {
            ent.y = bx.y + bx.h; ent.vy = 0;
            if (gDir < 0) ent.onGround = true;
          }
        }
      }
    }

    if (!isBox && !wasGround && ent.onGround) {
      ent.scaleX = 1.28; ent.scaleY = 0.74;
      spawnParticles(ent.x + ent.w / 2, gDir > 0 ? ent.y + ent.h : ent.y, '#c8bdd9', 6, 80, -35 * gDir);
      window.TLCAudio && window.TLCAudio.playSfx('land');
    }
  }

  function update(dt) {
    globalTime += dt;
    if (!state || paused) return;

    window.TLCInput && window.TLCInput.pollGamepads();

    if (hitStop > 0) { hitStop -= dt; return; }
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 32);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.6);
    if (portalCooldown > 0) portalCooldown -= dt;

    for (const m of bgMotes) {
      m.y -= m.sp * dt * 0.45 * state.gravityDir;
      m.x += Math.sin(globalTime * 0.8 + m.ph) * 9 * dt;
      if (m.y < -12) m.y = VH + 12;
      if (m.y > VH + 12) m.y = -12;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      pt.vy += 320 * dt * state.gravityDir;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = bats.length - 1; i >= 0; i--) {
      const b = bats[i];
      b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(globalTime * 16 + b.ph) * 35 * dt;
      b.life -= dt;
      if (b.life <= 0) bats.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 32 * dt; ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    const p = state.player;
    state.elapsed += dt;

    if (p.dead) {
      if (p.deathHat) {
        p.deathHat.x += p.deathHat.vx * dt;
        p.deathHat.y += p.deathHat.vy * dt;
        p.deathHat.vy += 880 * dt;
        p.deathHat.rot += 9 * dt;
      }
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) loadStage(castleDef, stageDef, { keepDeaths: true, silent: true });
      return;
    }
    if (p.clearing) {
      p.clearTimer -= dt;
      if (p.clearTimer <= 0 && hooks.onStageClear) {
        hooks.onStageClear({ castleId: castleDef.id, stage: stageDef.stage, time: state.elapsed, deaths: state.deathsThisRun });
      }
      return;
    }
    if (p.invuln > 0) p.invuln -= dt;

    // Collapsing / sliding / moving solids
    for (const s of state.solids) {
      s._dx = 0;
      if (s._collapsing && s.active) {
        s._collapseTimer -= dt;
        if (s._collapseTimer <= 0) {
          s._vy += 960 * dt;
          s.y += s._vy * dt;
          if (s.y > VH + 80) s.active = false;
        }
      }
      if (s._sliding && s.active) {
        const dx = s._targetX - s.x, dy = s._targetY - s.y;
        const dist = Math.hypot(dx, dy);
        const spd = s.speed || 260;
        if (dist <= spd * dt + 1) {
          s._dx = dx; s.x = s._targetX; s.y = s._targetY; s._sliding = false;
        } else {
          s._dx = (dx / dist) * spd * dt;
          s.x += s._dx; s.y += (dy / dist) * spd * dt;
        }
      }
      if (s.moving && s.path && s.path.length >= 2 && s.active) {
        if (s.waitTrigger && !s._moveTriggered) continue;
        if (s._waitTimer > 0) { s._waitTimer -= dt; continue; }
        const target = s.path[(s._wpIdx + 1) % s.path.length];
        const dx = target.x - s.x, dy = target.y - s.y;
        const dist = Math.hypot(dx, dy);
        const spd = (s.speed || 120) * (s._reverse ? -1 : 1);
        const absSpd = Math.abs(spd);
        if (dist <= absSpd * dt + 1) {
          s._dx = target.x - s.x; s.x = target.x; s.y = target.y;
          s._wpIdx = (s._wpIdx + 1) % s.path.length;
          s._waitTimer = s.wait || 0.35;
        } else {
          s._dx = (dx / dist) * absSpd * dt;
          s.x += s._dx; s.y += (dy / dist) * absSpd * dt;
        }
      }
    }

    // Crumble & fake floors
    for (const c of state.crumble) {
      if (c.state === 'shaking') {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.state = 'gone'; c.timer = c.respawn;
          spawnParticles(c.x + c.w / 2, c.y + c.h / 2, '#9a8c9e', 14, 130, 40);
        }
      } else if (c.state === 'gone') {
        c.timer -= dt;
        if (c.timer <= 0) c.state = 'solid';
      }
    }
    for (const f of state.fakeFloors) {
      if (f.triggered && !f.dropped) {
        f.timer -= dt;
        if (f.timer <= 0) {
          f.dropped = true;
          spawnParticles(f.x + f.w / 2, f.y + f.h / 2, '#b09cb8', 12, 110);
          window.TLCAudio && window.TLCAudio.playSfx('trapdoorCreak');
        }
      }
    }

    // Input
    const inp = window.TLCInput;
    let moveL = inp ? inp.held.left : false;
    let moveR = inp ? inp.held.right : false;
    if (p.invertControls) { const tmp = moveL; moveL = moveR; moveR = tmp; }
    const wantJump = inp ? inp.consumePress('jump') : false;
    const jumpHeld = inp ? inp.held.jump : false;
    const wantLantern = inp ? inp.consumePress('lantern') : false;
    const wantRestart = inp ? inp.consumePress('restart') : false;
    if (wantRestart) { restartStage(); return; }

    if (wantLantern) {
      p.lanternOn = !p.lanternOn;
      window.TLCAudio && window.TLCAudio.playSfx('lantern', p.lanternOn);
      spawnParticles(p.x + p.w / 2, p.y + 18, p.lanternOn ? '#ffd166' : '#8f84a8', 10, 90);
      // Also pull nearby lever on interact press!
      for (const lv of state.levers) {
        if (Math.hypot((p.x + p.w / 2) - lv.x, (p.y + p.h / 2) - lv.y) < 58 && lv._cd <= 0) {
          pullLever(lv);
        }
      }
    }

    if (p.onGround) p.coyote = PHYS.coyoteMax;
    else p.coyote = Math.max(0, p.coyote - dt);
    if (wantJump) p.jumpBuffer = PHYS.jumpBufferMax;
    else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    const moveDir = (moveR ? 1 : 0) - (moveL ? 1 : 0);
    if (moveDir !== 0) {
      p.facing = moveDir;
      p.standStillTime = 0;
      const accel = p.onGround ? (p.onIce ? 620 : PHYS.accelGround) : PHYS.accelAir;
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > PHYS.moveSpeed) p.vx = Math.sign(p.vx) * PHYS.moveSpeed;
      if (p.onGround) {
        p.runCycle += dt * 12;
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          footstepTimer = 0.23;
          window.TLCAudio && window.TLCAudio.playSfx('footstep');
          spawnParticles(p.x + p.w / 2, state.gravityDir > 0 ? p.y + p.h : p.y, '#9f93b0', 2, 42, -20 * state.gravityDir);
        }
      }
    } else {
      const fric = p.onGround ? (p.onIce ? PHYS.frictionIce : PHYS.frictionGround) : 1050;
      if (Math.abs(p.vx) <= fric * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * fric * dt;
      if (p.onGround && Math.abs(p.vx) < 8) {
        p.standStillTime += dt;
        runScriptTriggers('onStandStill', { time: p.standStillTime });
      }
    }

    // Wind & Gravity zones
    for (const wz of state.winds) {
      if (overlap(p, wz)) { p.vx += (wz.fx || 0) * dt; p.vy += (wz.fy || 0) * dt; }
    }
    for (const gz of state.gravityZones) {
      if (overlap(p, gz) && gz.dir && state.gravityDir !== gz.dir) {
        state.gravityDir = gz.dir; p.onGround = false;
        window.TLCAudio && window.TLCAudio.playSfx('portal');
      }
    }

    // Jump execution
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = PHYS.jumpVel * state.gravityDir;
      p.onGround = false; p.coyote = 0; p.jumpBuffer = 0;
      p.scaleX = 0.72; p.scaleY = 1.32;
      p.jumpCount++;
      p.standStillTime = 0;
      window.TLCAudio && window.TLCAudio.playSfx('jump');
      spawnParticles(p.x + p.w / 2, state.gravityDir > 0 ? p.y + p.h : p.y, '#f5d796', 8, 100, -25 * state.gravityDir);
      runScriptTriggers('onJumpCount', { count: p.jumpCount });
      // Toggle any reverseOnJump moving platforms!
      for (const s of state.solids) {
        if (s.reverseOnJump && s.moving) {
          s._wpIdx = (s._wpIdx + 1) % s.path.length;
        }
      }
      // Shift portals that jump-shift!
      for (const tr of state.triggers) {
        if (tr.on === 'onEachJump') execAction(tr);
      }
    }

    if (!jumpHeld && (p.vy * state.gravityDir < -120)) {
      p.vy *= Math.pow(PHYS.jumpCut, dt * 16);
    }

    const gMult = (p.vy * state.gravityDir > 0) ? PHYS.fallMult : 1.0;
    p.vy += PHYS.gravity * gMult * state.gravityDir * dt;
    if (Math.abs(p.vy) > PHYS.maxFall) p.vy = Math.sign(p.vy) * PHYS.maxFall;

    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    // Record Time-Echo trace
    if (state.hasEcho) {
      echoSampleTimer += dt;
      if (echoSampleTimer >= 0.05 && currentEchoFrames.length < 1200) {
        echoSampleTimer = 0;
        currentEchoFrames.push({ x: Math.round(p.x), y: Math.round(p.y) });
      }
      if (state.echoActive && lastEchoFrames.length > 0) {
        state.echoCursor = Math.min(lastEchoFrames.length - 1, Math.floor(state.elapsed / 0.05));
        const ef = lastEchoFrames[state.echoCursor];
        state.echoEntity.x = ef.x;
        state.echoEntity.y = ef.y;
      }
    }

    const solidRects = getSolidRects();

    // Boxes & pushable mimics physics
    for (const bx of state.boxes.concat(state.mimics.filter(m => m.pushable))) {
      bx.vy += PHYS.gravity * 0.9 * state.gravityDir * dt;
      if (Math.abs(bx.vy) > 650) bx.vy = Math.sign(bx.vy) * 650;
      bx.vx *= Math.pow(0.05, dt);
      moveAndCollide(bx, dt, solidRects, false, true);
    }

    // Move player
    moveAndCollide(p, dt, solidRects, true, false);

    // Fall into abyss
    if (p.y > VH + 64 || p.y < -120) { killPlayer('Long drop!'); return; }

    // HUD blocks (knock keys out of Stage Banner / falling Pause platform!)
    for (const hb of state.hudBlocks) {
      if (hb._falling && hb.y < (hb.stopY || 480)) {
        hb._vy += 900 * dt; hb.y += hb._vy * dt;
        if (hb.y >= (hb.stopY || 480)) { hb.y = hb.stopY || 480; hb._falling = false; screenShake = 5; }
      }
      // Head-bonk from below releases hidden key/gem!
      if (hb.dropsKey && !hb._hit && p.vy < 0 && overlap({ x: p.x, y: p.y - 8, w: p.w, h: 12 }, hb)) {
        hb._hit = true;
        screenShake = 6;
        window.TLCAudio && window.TLCAudio.playSfx('keySparkle');
        state.keys.push({
          x: hb.x + hb.w / 2, y: hb.y + hb.h + 24, _baseX: hb.x + hb.w / 2, _baseY: hb.y + hb.h + 24,
          collected: false, _phase: 0, _wpIdx: 0, _fleeCd: 0
        });
        addFloatingText(hb.x + hb.w / 2, hb.y - 8, 'HEY! MY KEY!', '#ffd166', 1.4);
        say('Ouch! You knocked a key straight out of the UI!', 3.2);
      }
    }

    // Zone triggers
    for (const tr of state.triggers) {
      if (tr.on === 'onEnterZone' && (!tr.fired || tr.once === false) && tr.rect && overlap(p, tr.rect)) {
        tr.fired = true;
        if (tr.text) say(tr.text, tr.dur || 3.2);
        const actions = tr.actions || (tr.action ? [tr] : []);
        for (const a of actions) execAction(a);
      }
    }

    // Mirror clones
    for (const mc of state.mirrorClones) {
      mc.x = mc.axisX * 2 - p.x - p.w;
      mc.y = mc.invertY ? (VH - p.y - p.h) : p.y;
      mc.facing = -p.facing;
    }

    // False walls
    for (const fw of state.falseWalls) {
      const near = overlap(p, fw);
      fw.alpha += ((near ? 0.22 : 1) - fw.alpha) * Math.min(1, dt * 10);
      if (near && !fw.revealed) {
        fw.revealed = true;
        spawnParticles(fw.x + fw.w / 2, fw.y + fw.h / 2, '#f2b84b', 10, 80);
        window.TLCAudio && window.TLCAudio.playSfx('lantern', true);
      }
    }

    // Crushers (giant gargoyle stone blocks!)
    p.panic = false;
    for (const cr of state.crushers) {
      if (cr.state === 'idle') {
        const horiz = Math.abs((p.x + p.w / 2) - (cr.x + cr.w / 2)) < cr.triggerDist;
        if (horiz && p.y > cr.y + cr.h - 20 && !cr.manualOnly) {
          cr.state = 'rattle'; cr.timer = 0.26;
          window.TLCAudio && window.TLCAudio.playSfx('crumble');
        }
      } else if (cr.state === 'rattle') {
        p.panic = true;
        cr.timer -= dt;
        if (cr.timer <= 0) { cr.state = 'slam'; cr.vy = 180; }
      } else if (cr.state === 'slam') {
        p.panic = true;
        cr.vy += 2200 * dt;
        cr.y += cr.vy * dt;
        // Check boss Lie Crystals crushed by this crusher!
        for (const cryst of state.crystals) {
          if (!cryst.broken && overlap(cr, { x: cryst.x - 18, y: cryst.y - 26, w: 36, h: 52 })) {
            cryst.broken = true;
            damageBoss();
          }
        }
        // Check player crushed underneath!
        if (overlap(p, { x: cr.x + 6, y: cr.y + cr.h - 14, w: cr.w - 12, h: 18 }) && p.y > cr.y + cr.h - 24) {
          killPlayer('SQUASHED!');
          return;
        }
        if (cr.y >= cr.targetY) {
          cr.y = cr.targetY; cr.vy = 0; cr.state = 'rested'; cr.timer = cr.restTime || 2.0;
          screenShake = 10; hitStop = 0.035;
          window.TLCAudio && window.TLCAudio.playSfx('crusherSlam');
          spawnParticles(cr.x + cr.w / 2, cr.y + cr.h, '#c4b8d4', 16, 170, -60);
        }
      } else if (cr.state === 'rested' && cr.autoReturn) {
        cr.timer -= dt;
        if (cr.timer <= 0) cr.state = 'rising';
      } else if (cr.state === 'rising') {
        cr.y -= 130 * dt;
        if (cr.y <= cr._baseY) { cr.y = cr._baseY; cr.state = 'idle'; }
      }
    }

    // Springs
    for (const sp of state.springs) {
      if (sp._compress > 0) sp._compress = Math.max(0, sp._compress - dt * 5);
      if (overlap(p, sp)) {
        if (sp.decoy) {
          sp._compress = 1; p.vy = -240 * state.gravityDir;
          window.TLCAudio && window.TLCAudio.playSfx('gotcha');
          addFloatingText(sp.x + sp.w / 2, sp.y - 10, 'squeak!', '#a5d8ff', 1.0);
        } else {
          sp._compress = 1;
          const pow = sp.power || 860;
          if (sp.dir === 'right') { p.vx = pow; p.vy = -260 * state.gravityDir; }
          else if (sp.dir === 'left') { p.vx = -pow; p.vy = -260 * state.gravityDir; }
          else p.vy = -pow * state.gravityDir;
          p.onGround = false; p.scaleX = 0.66; p.scaleY = 1.4;
          window.TLCAudio && window.TLCAudio.playSfx('spring');
          spawnParticles(sp.x + sp.w / 2, sp.y, '#72efdd', 10, 140, -70);
        }
      }
    }

    // Spikes
    for (const sp of state.spikes) {
      if (!sp.active || sp._dropped) continue;
      sp._wobble += dt * (sp.decoy ? 8.2 : 1.0);
      if (sp._popScale < 1) sp._popScale = Math.min(1, sp._popScale + dt * 10);
      if (sp._bounced > 0) sp._bounced -= dt;
      const hb = { x: sp.x + 5, y: sp.y + 6, w: Math.max(6, sp.w - 10), h: Math.max(6, sp.h - 8) };
      if (overlap(p, hb)) {
        if (sp.decoy) {
          if (sp._bounced <= 0) {
            sp._bounced = 0.35; p.vy = -290 * state.gravityDir;
            window.TLCAudio && window.TLCAudio.playSfx('gotcha');
            addFloatingText(sp.x + sp.w / 2, sp.y - 10, 'FOAM!', '#8ce99a', 1.0);
          }
        } else { killPlayer('Skewered!'); return; }
      }
    }

    // Lantern secret spikes
    for (const ls of state.lanternSecrets) {
      if (ls.kind === 'spikeWhenOff' && !p.lanternOn && overlap(p, ls)) { killPlayer('Dark spikes!'); return; }
      if (ls.kind === 'spikeWhenOn' && p.lanternOn && overlap(p, ls)) { killPlayer('Too bright!'); return; }
    }

    // Levers (touch-friendly auto-pull!)
    for (const lv of state.levers) {
      if (lv._cd > 0) lv._cd -= dt;
      if (lv._cd <= 0 && (!lv.pulled || lv.repeatable) && Math.hypot((p.x + p.w / 2) - lv.x, (p.y + p.h / 2) - lv.y) < 38) {
        pullLever(lv);
      }
    }

    // Pressure plates (player, boxes, pushable mimics, mirror clones, AND Time-Echo!)
    for (const pl of state.plates) {
      pl.wasPressed = pl.pressed;
      const zone = { x: pl.x - 4, y: pl.y - 6, w: pl.w + 8, h: pl.h + 10 };
      let hit = overlap(p, zone);
      if (!hit) hit = state.boxes.some(bx => overlap(bx, zone));
      if (!hit) hit = state.mimics.some(m => overlap(m, zone));
      if (!hit) hit = state.mirrorClones.some(mc => overlap(mc, zone));
      if (!hit && state.echoActive) hit = overlap(state.echoEntity, zone);
      pl.pressed = pl.latched ? true : hit;
      if (pl.pressed && !pl.wasPressed) {
        if (pl.latch) pl.latched = true;
        window.TLCAudio && window.TLCAudio.playSfx('buttonClick');
        if (pl.text) say(pl.text, 2.9);
        if (pl.action || pl.targetId) execAction({ type: pl.action || 'open', targetId: pl.targetId, toX: pl.toX, toY: pl.toY, dx: pl.dx, dy: pl.dy });
      } else if (!pl.pressed && pl.wasPressed && !pl.latch && pl.holdOnly) {
        execAction({ type: pl.releaseAction || 'close', targetId: pl.targetId });
      }
    }

    // Buttons
    for (const b of state.buttons) {
      if (b._cd > 0) b._cd -= dt;
      if (b._shake > 0) b._shake -= dt;
      const hit = overlap(p, b) || state.mirrorClones.some(mc => overlap(mc, b));
      if (hit && b._cd <= 0 && !(b.oneShot && b.pressed)) {
        b._cd = b.cooldownTime || 0.55;
        b.pressed = true;
        runScriptTriggers('onButtonPress', { id: b.id });
        if (b.decoy) {
          b._shake = 0.3;
          window.TLCAudio && window.TLCAudio.playSfx('gotcha');
          addFloatingText(b.x + b.w / 2, b.y - 12, b.fakeText || 'NOPE!', '#ff9e7d', 1.2);
          if (b.say) say(b.say, 2.8);
          if (b.fakeEffect === 'confetti') spawnParticles(b.x + b.w / 2, b.y, '#ff6b9d', 20, 170, -90);
          if (b.fakeEffect === 'arrows') execAction({ type: 'fireArrowVolley' });
        } else {
          window.TLCAudio && window.TLCAudio.playSfx('buttonClick');
          spawnParticles(b.x + b.w / 2, b.y + b.h / 2, '#6ef2b4', 12, 110);
          if (b.say) say(b.say, 2.9);
          if (b.text) addFloatingText(b.x + b.w / 2, b.y - 12, b.text, '#6ef2b4', 1.2);
          if (b.actions) b.actions.forEach(execAction);
          else if (b.targetId || b.action) execAction({ type: b.action || 'open', targetId: b.targetId, toX: b.toX, toY: b.toY });
        }
      }
    }

    // Shooters with 0.25s red-glint warning!
    for (const sh of state.shooters) {
      if (sh.recoil > 0) sh.recoil -= dt;
      if (sh.warnTimer > 0) {
        sh.warnTimer -= dt;
        if (sh.warnTimer <= 0) fireShooter(sh);
        continue;
      }
      if (!sh.active || sh.manualOnly) continue;
      if (sh.once && sh.firedOnce) continue;
      const inRange = !sh.proximity || Math.hypot((p.x + p.w / 2) - sh.x, (p.y + p.h / 2) - sh.y) < (sh.triggerDist || 440);
      if (inRange) {
        sh.timer -= dt;
        if (sh.timer <= 0) {
          sh.warnTimer = 0.25;
          sh.firedOnce = true;
          sh.timer = sh.interval || 2.3;
        }
      }
    }

    // Arrows
    for (let i = state.arrows.length - 1; i >= 0; i--) {
      const a = state.arrows[i];
      a.life -= dt;
      if (a.life <= 0) { state.arrows.splice(i, 1); continue; }
      if (a.stuck) continue;
      a.x += a.vx * dt; a.y += a.vy * dt;
      if (a.x < -40 || a.x > VW + 40 || a.y < -40 || a.y > VH + 40) { state.arrows.splice(i, 1); continue; }
      let hit = solidRects.some(s => !s.oneWay && overlap(a, s));
      if (!hit) hit = state.boxes.some(bx => { if (overlap(a, bx)) { spawnParticles(a.x, a.y, '#ffd166', 6, 90); return true; } return false; });
      if (hit) {
        a.stuck = true; a.vx = 0; a.vy = 0; a.life = Math.min(a.life, 1.3);
        window.TLCAudio && window.TLCAudio.playSfx('arrowThunk');
        continue;
      }
      if (overlap(a, p)) { state.arrows.splice(i, 1); killPlayer('Arrow’d!'); return; }
    }

    // Ghosts (shy & friendly!)
    for (const g of state.ghosts) {
      if (!g.active) continue;
      g._phase += dt * 3.2;
      if (g._whisperCd > 0) g._whisperCd -= dt;
      const dx = (p.x + p.w / 2) - g.x;
      const dy = (p.y + p.h / 2) - g.y;
      const dist = Math.hypot(dx, dy);
      if (g.friendly || g.decoy) {
        if (g.patrol) g.x = g._baseX + Math.sin(globalTime * (g.speed || 1.2)) * g.patrol;
        g.y = g._baseY + Math.sin(g._phase) * 8;
        if (dist < 48 && !g._said) {
          g._said = true;
          window.TLCAudio && window.TLCAudio.playSfx('gem');
          if (g.text) say(g.text, 3.2);
          addFloatingText(g.x, g.y - 28, g.boost ? 'BOOST!' : 'HI!', '#72efdd', 1.3);
          if (g.boost) p.vy = -820 * state.gravityDir;
        }
      } else {
        const looking = (dx > 0 && p.facing > 0) || (dx < 0 && p.facing < 0);
        g.shy = looking && (p.lanternOn || g.shyInDark);
        if (!g.shy && dist > 6 && dist < (g.radius || 520)) {
          p.panic = dist < 140 ? true : p.panic;
          const spd = g.speed || 105;
          g.x += (dx / dist) * spd * dt;
          g.y += (dy / dist) * spd * dt;
          if (g._whisperCd <= 0 && dist < 240) {
            g._whisperCd = 2.8;
            window.TLCAudio && window.TLCAudio.playSfx('ghostLaugh');
          }
        }
        if (dist < 28) { killPlayer('Spooked!'); return; }
      }
    }

    // Mimic chests
    for (const m of state.mimics) {
      m._phase += dt * 4;
      if (m.pushable) continue; // pushable mimic sits harmlessly for heavy plates!
      if (!m.opened && overlap(p, { x: m.x, y: m.y, w: m.w, h: m.h })) {
        m.opened = true;
        if (m.mimic) {
          window.TLCAudio && window.TLCAudio.playSfx('trapSnap');
          killPlayer('CHOMP! Mimic!');
          return;
        } else {
          window.TLCAudio && window.TLCAudio.playSfx('keySparkle');
          spawnParticles(m.x + 22, m.y + 8, '#ffd166', 18, 150, -80);
          if (m.drops === 'key') {
            p.hasKey = true; addFloatingText(m.x + 22, m.y - 12, 'REAL KEY!', '#ffd166', 1.4);
            execAction({ type: 'unlockDoor' });
          } else if (m.drops === 'gem' && state.gem && !state.gem.collected) {
            collectGem(state.gem);
          } else {
            addFloatingText(m.x + 22, m.y - 12, m.text || 'Empty!', '#d5c6e0', 1.4);
          }
          if (m.text) say(m.text, 3.0);
        }
      }
    }

    // Portals
    if (portalCooldown <= 0) {
      for (const pt of state.portals) {
        if (overlap(p, pt)) {
          const dest = state.portals.find(o => o.pairId === pt.pairId && o !== pt);
          if (dest) {
            p.x = dest.x + (dest.w - p.w) / 2; p.y = dest.y + (dest.h - p.h) / 2;
            portalCooldown = 0.5;
            window.TLCAudio && window.TLCAudio.playSfx('portal');
            spawnParticles(dest.x + dest.w / 2, dest.y + dest.h / 2, pt.color || '#a78bfa', 18, 140);
            break;
          }
        }
      }
    }

    // Settings tricks (gear socket & noisy guard)
    for (const st of state.settingsTricks) {
      if (st.kind === 'missingGear' && !gearPlaced) {
        if (overlap(p, { x: st.x, y: st.y, w: st.w || 52, h: st.h || 52 })) {
          if (gearBorrowed) {
            gearPlaced = true; st.resolved = true;
            window.TLCAudio && window.TLCAudio.playSfx('doorOpen');
            spawnParticles(st.x + 26, st.y + 26, '#ffd166', 24, 160);
            say('Bridge fixed with a stolen Settings gear! Genius!', 3.2);
            if (st.targetId) execAction({ type: 'showPlatform', targetId: st.targetId });
            if (st.unlockDoor) execAction({ type: 'unlockDoor' });
            if (hooks.onMissingGearState) hooks.onMissingGearState({ needed: false, borrowed: false, placed: true });
          } else {
            addFloatingText(st.x + 26, st.y - 12, 'Missing Gear? Check Settings!', '#ffd166', 1.4);
          }
        }
      }
      if (st.kind === 'muteGuard' && !st.sleeping) {
        const range = { x: st.x - 22, y: st.y - 10, w: (st.w || 54) + 44, h: (st.h || 74) + 14 };
        if (overlap(p, range)) {
          p.vx = -Math.sign((st.x + 27) - (p.x + p.w / 2)) * 320;
          p.vy = -250;
          screenShake = 6;
          window.TLCAudio && window.TLCAudio.playSfx('trapSnap');
          say(st.guardText || 'TOO LOUD! Mute SFX or Music in Settings so I can nap!', 3.0);
        }
      }
    }

    // Keys (including Fleeing Key!)
    for (const k of state.keys) {
      if (k.collected) continue;
      k._phase += dt * 4.2;
      if (k._fleeCd > 0) k._fleeCd -= dt;
      if (k.flee && k.waypoints && k.waypoints.length > 0 && k._fleeCd <= 0) {
        const d = Math.hypot((p.x + p.w / 2) - k.x, (p.y + p.h / 2) - k.y);
        if (d < (k.fleeDist || 115)) {
          // Check if blocked by a closed gate solid!
          const next = k.waypoints[k._wpIdx % k.waypoints.length];
          const blocked = state.solids.some(s => s.active && s.id && s.id === k.blockGateId &&
            Math.min(k.x, next.x) < s.x + s.w && Math.max(k.x, next.x) > s.x &&
            Math.min(k.y, next.y) < s.y + s.h && Math.max(k.y, next.y) > s.y);
          if (!blocked) {
            k._targetX = next.x; k._targetY = next.y;
            k._wpIdx++; k._fleeCd = 0.7;
            window.TLCAudio && window.TLCAudio.playSfx('doorFlee');
            addFloatingText(k.x, k.y - 16, 'YOINK!', '#ffd166', 0.9);
          } else {
            addFloatingText(k.x, k.y - 16, 'TRAPPED!', '#6ef2b4', 1.0);
          }
        }
      }
      if (k.flee) {
        k.x += (k._targetX - k.x) * Math.min(1, dt * 11);
        k.y += (k._targetY - k.y) * Math.min(1, dt * 11);
      }
      if (overlap(p, { x: k.x - 16, y: k.y - 16, w: 32, h: 32 })) {
        k.collected = true;
        if (k.decoy) {
          window.TLCAudio && window.TLCAudio.playSfx('gotcha');
          addFloatingText(k.x, k.y - 14, 'FAKE KEY!', '#ff9e7d', 1.3);
          say(k.say || 'Cardboard key! Also enjoy these arrows.', 2.8);
          if (k.onPickupAction) execAction(k.onPickupAction);
        } else {
          p.hasKey = true;
          window.TLCAudio && window.TLCAudio.playSfx('keySparkle');
          spawnParticles(k.x, k.y, '#ffd166', 18, 130);
          addFloatingText(k.x, k.y - 14, 'KEY!', '#ffd166', 1.3);
          runScriptTriggers('onKeyPickup', { id: k.id });
          if (!k.noAutoUnlock) execAction({ type: 'unlockDoor', targetId: k.targetId });
        }
      }
    }

    // Truth Gem
    if (state.gem && !state.gem.collected) {
      state.gem._phase += dt * 3.8;
      if (Math.hypot((p.x + p.w / 2) - state.gem.x, (p.y + p.h / 2) - state.gem.y) < 32) collectGem(state.gem);
    }

    // Signs
    for (const sg of state.signs) {
      if (!sg._said && Math.hypot((p.x + p.w / 2) - sg.x, (p.y + p.h / 2) - sg.y) < (sg.range || 95)) {
        sg._said = true;
        say(sg.text, 3.8);
      }
    }

    // Boss (Stage 36 — The Lying Warden)
    updateBoss(dt, p);

    // Doors
    for (const d of state.doors) {
      if (d.hidden || d._exploded) continue;
      if (d.running && !d._ran && (!d.requireKey || p.hasKey)) {
        const dist = Math.hypot((p.x + p.w / 2) - (d.x + d.w / 2), (p.y + p.h / 2) - (d.y + d.h / 2));
        if (dist < (d.runDist || 125)) {
          d._ran = true;
          d._targetX = d.runToX != null ? d.runToX : d.x + (d.runDx || 420);
          d._targetY = d.runToY != null ? d.runToY : d.y + (d.runDy || 0);
          window.TLCAudio && window.TLCAudio.playSfx('doorFlee');
          say(d.say || 'Nope! Growing legs and running away!', 2.9);
        }
      }
      if (d._ran) {
        d._runningAnim += dt * 18;
        d.x += (d._targetX - d.x) * Math.min(1, dt * 7);
        d.y += (d._targetY - d.y) * Math.min(1, dt * 7);
      }
      if (overlap(p, d)) {
        if (d.decoy) {
          d._exploded = true; d.hidden = true;
          spawnBats(d.x + d.w / 2, d.y + d.h / 2, 8);
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#ff6b9d', 20, 170, -80);
          window.TLCAudio && window.TLCAudio.playSfx('gotcha');
          addFloatingText(d.x + d.w / 2, d.y - 10, d.fakeText || 'FAKE! BATS!', '#ff8596', 1.5);
          say(d.say || 'Wet paint and bats! Look for the real exit!', 3.0);
        } else if (d.locked) {
          if (!d._lockToast || d._lockToast <= 0) {
            d._lockToast = 1.4;
            addFloatingText(d.x + d.w / 2, d.y - 10, d.lockText || 'LOCKED!', '#ffd166', 1.1);
          }
        } else {
          p.clearing = true; p.clearTimer = 0.55; p.vx = 0; p.vy = 0;
          window.TLCAudio && window.TLCAudio.playSfx('victory');
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#ffd166', 32, 240, -90);
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#6ef2b4', 18, 180, -60);
          vibrate(32);
          return;
        }
      }
      if (d._lockToast > 0) d._lockToast -= dt;
    }
  }

  function pullLever(lv) {
    lv.pulled = !lv.pulled;
    lv._cd = 0.55;
    window.TLCAudio && window.TLCAudio.playSfx('leverClank');
    spawnParticles(lv.x, lv.y, '#ffd166', 10, 95);
    if (lv.text) say(lv.text, 2.9);
    runScriptTriggers('onLeverPull', { id: lv.id, pulled: lv.pulled });
    const actions = lv.actions || (lv.targetId ? [{ type: lv.action || 'toggle', targetId: lv.targetId, toX: lv.toX, toY: lv.toY }] : []);
    actions.forEach(execAction);
  }

  function updateBoss(dt, p) {
    const b = state.boss;
    if (!b || b.phase === 'defeated') return;
    if (b.hurtTimer > 0) b.hurtTimer -= dt;
    b.timer -= dt;
    if (b.phase === 'intro' && b.timer <= 0) {
      b.phase = 'patrol'; b.timer = 2.6;
      say('The Lying Warden! Bait the crushers onto his 3 Lie Crystals!', 4.0);
    } else if (b.phase === 'patrol') {
      b.x += b.vx * dt;
      if (b.x < 220) { b.x = 220; b.vx = Math.abs(b.vx); }
      if (b.x > VW - 280) { b.x = VW - 280; b.vx = -Math.abs(b.vx); }
      if (b.timer <= 0) { b.phase = 'windup'; b.timer = 0.8; }
    } else if (b.phase === 'windup' && b.timer <= 0) {
      b.phase = 'slam'; b.vy = -480; b.waveFired = false;
    } else if (b.phase === 'slam') {
      b.vy += 1350 * dt; b.y += b.vy * dt;
      if (b.y >= b._baseY) {
        b.y = b._baseY; b.vy = 0;
        if (!b.waveFired) {
          b.waveFired = true; screenShake = 9;
          window.TLCAudio && window.TLCAudio.playSfx('crusherSlam');
          spawnParticles(b.x + b.w / 2, b.y + b.h, '#ffd166', 18, 200, -70);
          state.arrows.push({ x: b.x - 24, y: b.y + 72, w: 32, h: 8, vx: -340, vy: 0, dir: 'left', stuck: false, life: 3.4 });
          state.arrows.push({ x: b.x + b.w, y: b.y + 72, w: 32, h: 8, vx: 340, vy: 0, dir: 'right', stuck: false, life: 3.4 });
        }
        b.phase = 'patrol'; b.timer = 2.6;
      }
    } else if (b.phase === 'stunned' && b.timer <= 0) {
      b.phase = 'patrol'; b.timer = 2.2;
    }
    const body = { x: b.x + 10, y: b.y + 20, w: b.w - 20, h: b.h - 24 };
    if (b.phase !== 'stunned' && overlap(p, body)) { killPlayer('Crushed by the Warden!'); }
  }

  function collectGem(gem) {
    gem.collected = true;
    window.TLCAudio && window.TLCAudio.playSfx('gem');
    spawnParticles(gem.x, gem.y, '#6ef2b4', 20, 170, -60);
    addFloatingText(gem.x, gem.y - 18, 'TRUTH GEM! +1 HINT', '#6ef2b4', 1.6);
    vibrate(25);
    if (hooks.onGem) hooks.onGem(castleDef.id, stageDef.stage);
  }

  // ==================== RICH SPRITE RENDERER ====================
  function render() {
    if (!ctx || !canvas || !state) return;
    const cw = canvas.width, ch = canvas.height;
    ctx.save();
    ctx.fillStyle = '#0c0814';
    ctx.fillRect(0, 0, cw, ch);

    const scale = Math.min(cw / VW, ch / VH);
    const ox = Math.floor((cw - VW * scale) / 2);
    const oy = Math.floor((ch - VH * scale) / 2);
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.clip();
    if (screenShake > 0.2) ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);

    drawParallaxCastle();
    drawChainsAndBanners();
    drawTorches();
    drawWindsAndGravity();
    drawPortals();
    drawSigns();
    drawLanternSecrets();
    drawFalseWalls();
    drawSolids();
    drawCrumble();
    drawFakeFloors();
    drawHudBlocks();
    drawPlates();
    drawButtons();
    drawLevers();
    drawSettingsTricks();
    drawSprings();
    drawSpikes();
    drawCrushers();
    drawCrystals();
    drawDoors();
    drawMimics();
    drawKeys();
    drawGem();
    drawBoxes();
    drawShooters();
    drawArrows();
    drawEchoGhost();
    drawGhosts();
    drawBoss();
    drawMirrorClones();
    drawPlayer();
    drawParticlesAndBats();
    drawDarknessAndLanternGlow();
    drawFloatingTexts();

    if (flashAlpha > 0.01) {
      ctx.fillStyle = flashColor; ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
    }

    const bm = state.brightnessMod;
    if (bm < 0.96) {
      ctx.fillStyle = 'rgba(8,6,18,' + Math.min(0.68, (1 - bm) * 0.95) + ')';
      ctx.fillRect(0, 0, VW, VH);
    } else if (bm > 1.05) {
      ctx.fillStyle = 'rgba(255,245,210,' + Math.min(0.24, (bm - 1) * 0.4) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
    ctx.restore();
  }

  function drawParallaxCastle() {
    const theme = (stageDef && stageDef.theme) || 'adventure';
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    if (theme === 'arcane' || theme === 'ghost') {
      g.addColorStop(0, '#100c24'); g.addColorStop(0.55, '#1d153b'); g.addColorStop(1, '#0d081a');
    } else if (theme === 'boss') {
      g.addColorStop(0, '#210c1a'); g.addColorStop(0.55, '#301427'); g.addColorStop(1, '#140812');
    } else {
      g.addColorStop(0, '#161129'); g.addColorStop(0.55, '#241b40'); g.addColorStop(1, '#110c1e');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VW, VH);

    // Parallax subtle brick course
    const px = -state.player.x * 0.06;
    ctx.strokeStyle = 'rgba(255,235,200,0.036)';
    ctx.lineWidth = 1;
    for (let y = 0; y < VH; y += 36) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke();
      const off = ((y / 36) % 2 === 0 ? 0 : 40) + (px % 80);
      for (let x = off; x < VW; x += 80) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 36); ctx.stroke();
      }
    }

    // Tall gothic arches + moonlit stained glass windows
    const apx = -state.player.x * 0.12;
    for (let i = 0; i < 6; i++) {
      const x = i * 260 + 50 + (apx % 260);
      ctx.fillStyle = 'rgba(8, 5, 18, 0.48)';
      ctx.beginPath();
      ctx.moveTo(x, VH); ctx.lineTo(x, 195);
      ctx.arc(x + 75, 195, 75, Math.PI, 0, false);
      ctx.lineTo(x + 150, VH); ctx.closePath(); ctx.fill();

      // Moonlight window beam
      const wg = ctx.createLinearGradient(x + 75, 140, x + 75, 420);
      if (theme === 'boss') {
        wg.addColorStop(0, 'rgba(255,100,90,0.22)'); wg.addColorStop(1, 'rgba(255,80,80,0)');
      } else if (theme === 'arcane' || theme === 'ghost') {
        wg.addColorStop(0, 'rgba(130,195,255,0.22)'); wg.addColorStop(1, 'rgba(130,195,255,0)');
      } else {
        wg.addColorStop(0, 'rgba(255,215,130,0.16)'); wg.addColorStop(1, 'rgba(255,195,90,0)');
      }
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(x + 75, 192, 34, Math.PI, 0, false);
      ctx.lineTo(x + 109, 315); ctx.lineTo(x + 41, 315); ctx.closePath(); ctx.fill();

      // Mullion crossbars
      ctx.strokeStyle = 'rgba(15,10,25,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 75, 158); ctx.lineTo(x + 75, 315);
      ctx.moveTo(x + 41, 225); ctx.lineTo(x + 109, 225);
      ctx.stroke();
    }

    // Floating dust motes
    for (const m of bgMotes) {
      ctx.fillStyle = m.gold ? 'rgba(255,214,120,0.24)' : 'rgba(180,170,255,0.20)';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawChainsAndBanners() {
    const chain = window.TLCSprites.get('chain');
    const banner = window.TLCSprites.get('banner');
    for (const ch of state.chains) {
      for (let y = ch.y; y < ch.y + (ch.h || 160); y += 40) {
        ctx.drawImage(chain, ch.x, y, 16, Math.min(40, ch.y + (ch.h || 160) - y));
      }
    }
    for (const bn of state.banners) {
      ctx.drawImage(banner, bn.x, bn.y, 34, 84);
    }
  }

  function drawTorches() {
    for (const tc of state.torches) {
      const flick = Math.sin(globalTime * 12 + tc.x) * 2.6;
      ctx.fillStyle = '#3b3048'; ctx.fillRect(tc.x - 3, tc.y, 6, 22);
      ctx.fillStyle = '#241b2e'; ctx.fillRect(tc.x - 7, tc.y - 3, 14, 5);
      const rg = ctx.createRadialGradient(tc.x, tc.y - 8, 2, tc.x, tc.y - 8, 108 + flick * 4);
      rg.addColorStop(0, 'rgba(255,204,102,0.40)');
      rg.addColorStop(0.5, 'rgba(255,140,50,0.12)');
      rg.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(tc.x, tc.y - 8, 112, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8c2b';
      ctx.beginPath(); ctx.ellipse(tc.x, tc.y - 10, 6, 11 + flick * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff5b0';
      ctx.beginPath(); ctx.ellipse(tc.x, tc.y - 8, 3, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawTiledSprite(s, isMossy) {
    const tiles = window.TLCSprites.get(isMossy ? 'stoneMoss' : 'stone');
    const plain = window.TLCSprites.get('stone');
    for (let dy = 0; dy < s.h; dy += TILE) {
      for (let dx = 0; dx < s.w; dx += TILE) {
        const idx = Math.abs(Math.floor((s.x + dx) / TILE) * 3 + Math.floor((s.y + dy) / TILE) * 7) % 4;
        const img = (dy === 0 && isMossy) ? tiles[idx] : plain[idx];
        const dw = Math.min(TILE, s.w - dx);
        const dh = Math.min(TILE, s.h - dy);
        ctx.drawImage(img, 0, 0, dw, dh, s.x + dx, s.y + dy, dw, dh);
      }
    }
  }

  function drawSolids() {
    const iceImg = window.TLCSprites.get('ice');
    const bridgeImg = window.TLCSprites.get('bridge');
    for (const s of state.solids) {
      if (!s.active) {
        if (s.id) {
          ctx.strokeStyle = 'rgba(242,184,75,0.22)'; ctx.setLineDash([6, 6]);
          ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2); ctx.setLineDash([]);
        }
        continue;
      }
      if (s.oneWay || s.style === 'bridge') {
        for (let dx = 0; dx < s.w; dx += TILE) {
          ctx.drawImage(bridgeImg, 0, 0, Math.min(TILE, s.w - dx), 20, s.x + dx, s.y, Math.min(TILE, s.w - dx), Math.min(20, s.h));
        }
        continue;
      }
      if (s.ice) {
        for (let dy = 0; dy < s.h; dy += TILE) {
          for (let dx = 0; dx < s.w; dx += TILE) {
            ctx.drawImage(iceImg, 0, 0, Math.min(TILE, s.w - dx), Math.min(TILE, s.h - dy), s.x + dx, s.y + dy, Math.min(TILE, s.w - dx), Math.min(TILE, s.h - dy));
          }
        }
        continue;
      }
      if (s.style === 'gate') {
        ctx.fillStyle = '#241e2e';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = '#6c758a';
        for (let bx = s.x + 5; bx < s.x + s.w - 3; bx += 9) ctx.fillRect(bx, s.y, 4, s.h);
        ctx.fillStyle = '#d4a348';
        ctx.fillRect(s.x, s.y, s.w, 6);
        ctx.fillRect(s.x, s.y + s.h - 6, s.w, 6);
        ctx.strokeStyle = '#ffd97d'; ctx.lineWidth = 1.5;
        ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
        continue;
      }
      const isMossy = s.y >= 160 && s.h <= 220;
      drawTiledSprite(s, s.moss !== false && isMossy);
    }
  }

  function drawCrumble() {
    const img = window.TLCSprites.get('crumble');
    for (const c of state.crumble) {
      if (c.state === 'gone') {
        ctx.strokeStyle = 'rgba(200,180,220,0.22)'; ctx.setLineDash([4, 4]);
        ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4); ctx.setLineDash([]);
        continue;
      }
      const ox = c.state === 'shaking' ? (Math.random() - 0.5) * 5 : 0;
      const oy = c.state === 'shaking' ? (Math.random() - 0.5) * 3 : 0;
      for (let dx = 0; dx < c.w; dx += TILE) {
        ctx.drawImage(img, 0, 0, Math.min(TILE, c.w - dx), Math.min(TILE, c.h), c.x + ox + dx, c.y + oy, Math.min(TILE, c.w - dx), Math.min(TILE, c.h));
      }
    }
  }

  function drawFakeFloors() {
    for (const f of state.fakeFloors) {
      if (f.dropped) continue;
      drawTiledSprite(f, false);
      const shim = 0.25 + 0.22 * Math.sin(globalTime * 4.5);
      ctx.strokeStyle = 'rgba(255,215,130,' + shim + ')'; ctx.lineWidth = 2;
      ctx.setLineDash([5, 6]); ctx.strokeRect(f.x + 2, f.y + 2, f.w - 4, f.h - 4); ctx.setLineDash([]);
    }
  }

  function drawFalseWalls() {
    for (const fw of state.falseWalls) {
      ctx.save(); ctx.globalAlpha = fw.alpha;
      drawTiledSprite(fw, false);
      const pulse = 0.14 + 0.18 * Math.sin(globalTime * 4.5 + fw.x * 0.04);
      ctx.fillStyle = 'rgba(255,220,130,' + pulse + ')';
      ctx.fillRect(fw.x, fw.y, fw.w, fw.h);
      ctx.restore();
    }
  }

  function drawLanternSecrets() {
    const on = state.player.lanternOn;
    for (const ls of state.lanternSecrets) {
      const solid = (ls.kind === 'solidWhenOff' && !on) || (ls.kind === 'solidWhenOn' && on);
      if (ls.kind === 'solidWhenOff' || ls.kind === 'solidWhenOn') {
        if (solid) {
          ctx.fillStyle = ls.kind === 'solidWhenOff' ? 'rgba(110,210,255,0.78)' : 'rgba(255,214,100,0.82)';
          ctx.fillRect(ls.x, ls.y, ls.w, ls.h);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(ls.x + 1, ls.y + 1, ls.w - 2, ls.h - 2);
        } else {
          ctx.strokeStyle = ls.kind === 'solidWhenOff' ? 'rgba(110,210,255,0.34)' : 'rgba(255,214,100,0.34)';
          ctx.setLineDash([6, 6]); ctx.strokeRect(ls.x + 1, ls.y + 1, ls.w - 2, ls.h - 2); ctx.setLineDash([]);
        }
      } else if (ls.kind === 'runeWhenOff' && !on) {
        ctx.fillStyle = '#6ef2b4'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(ls.label || 'SECRET!', ls.x + ls.w / 2, ls.y + ls.h / 2 + 6);
      } else if (ls.kind === 'spikeWhenOff') {
        ctx.fillStyle = on ? 'rgba(255,100,120,0.22)' : '#ff556d';
        drawSpikeRow(ls.x, ls.y, ls.w, ls.h, 'up', false, 0);
      }
    }
  }

  function drawHudBlocks() {
    for (const hb of state.hudBlocks) {
      if (!hb.active) continue;
      ctx.fillStyle = '#281d3d';
      ctx.beginPath(); ctx.roundRect(hb.x, hb.y, hb.w, hb.h, 10); ctx.fill();
      ctx.strokeStyle = hb.dropsKey && !hb._hit ? '#ffe07d' : '#f2b84b';
      ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#fff3cf'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(hb.text || 'UI BLOCK', hb.x + hb.w / 2, hb.y + hb.h / 2 + 5);
    }
  }

  function drawWindsAndGravity() {
    for (const wz of state.winds) {
      ctx.fillStyle = 'rgba(130,220,255,0.08)'; ctx.fillRect(wz.x, wz.y, wz.w, wz.h);
      ctx.strokeStyle = 'rgba(180,235,255,0.4)'; ctx.lineWidth = 2;
      const dx = Math.sign(wz.fx || 0), dy = Math.sign(wz.fy || 0);
      for (let i = 0; i < 8; i++) {
        const px = wz.x + (((globalTime * 160 * (dx || 0.2) + i * 49) % wz.w) + wz.w) % wz.w;
        const py = wz.y + (((globalTime * 120 * (dy || 0.1) + i * 57) % wz.h) + wz.h) % wz.h;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + dx * 28, py + dy * 24); ctx.stroke();
      }
    }
    for (const gz of state.gravityZones) {
      ctx.fillStyle = gz.dir < 0 ? 'rgba(180,115,255,0.14)' : 'rgba(115,220,180,0.12)';
      ctx.fillRect(gz.x, gz.y, gz.w, gz.h);
      ctx.fillStyle = gz.dir < 0 ? 'rgba(220,175,255,0.6)' : 'rgba(145,250,205,0.6)';
      ctx.font = 'bold 24px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(gz.dir < 0 ? '▲' : '▼', gz.x + gz.w / 2, gz.y + gz.h / 2 + 8);
    }
  }

  function drawPortals() {
    for (const pt of state.portals) {
      const col = pt.color || '#a78bfa';
      ctx.save(); ctx.translate(pt.x + pt.w / 2, pt.y + pt.h / 2); ctx.rotate(globalTime * 2.8);
      const rg = ctx.createRadialGradient(0, 0, 5, 0, 0, 34);
      rg.addColorStop(0, '#fff'); rg.addColorStop(0.42, col); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawSigns() {
    for (const sg of state.signs) {
      ctx.fillStyle = '#5c3c28'; ctx.fillRect(sg.x - 4, sg.y - 6, 8, 32);
      ctx.fillStyle = sg.lying ? '#8a5236' : '#734d33';
      ctx.beginPath(); ctx.roundRect(sg.x - 24, sg.y - 26, 48, 22, 4); ctx.fill();
      ctx.strokeStyle = '#361f12'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff0cc'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(sg.label || '!', sg.x, sg.y - 11);
    }
  }

  function drawPlates() {
    for (const pl of state.plates) {
      const h = pl.pressed ? 5 : 10;
      ctx.fillStyle = '#2d223b'; ctx.fillRect(pl.x - 4, pl.y + pl.h - 5, pl.w + 8, 7);
      ctx.fillStyle = pl.color || (pl.pressed ? '#6ef2b4' : '#f2b84b');
      ctx.fillRect(pl.x, pl.y + pl.h - h, pl.w, h);
    }
  }

  function drawButtons() {
    for (const b of state.buttons) {
      const ox = b._shake > 0 ? (Math.random() - 0.5) * 5 : 0;
      ctx.fillStyle = '#241b30'; ctx.fillRect(b.x + ox - 3, b.y - 3, b.w + 6, b.h + 6);
      if (b.decoy) {
        ctx.save(); ctx.translate(b.x + b.w / 2 + ox, b.y + b.h / 2); ctx.rotate(0.08);
        ctx.fillStyle = b.color || '#e07a5f'; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      } else {
        ctx.fillStyle = b.pressed ? '#4ad69a' : (b.color || '#ff5e73');
        ctx.fillRect(b.x + ox, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(b.x + ox + 4, b.y + 3, b.w - 8, 4);
      }
      if (b.label) {
        ctx.fillStyle = '#ffeec2'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w / 2, b.y - 7);
      }
    }
  }

  function drawLevers() {
    for (const lv of state.levers) {
      ctx.fillStyle = '#3b2f4d';
      ctx.beginPath(); ctx.roundRect(lv.x - 16, lv.y + 8, 32, 12, 4); ctx.fill();
      ctx.save(); ctx.translate(lv.x, lv.y + 10);
      ctx.rotate(lv.pulled ? 0.58 : -0.58);
      ctx.fillStyle = '#d4a348'; ctx.fillRect(-3, -32, 6, 32);
      ctx.fillStyle = lv.pulled ? '#6ef2b4' : '#ff5e73';
      ctx.beginPath(); ctx.arc(0, -32, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (lv.label) {
        ctx.fillStyle = '#ffeec2'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(lv.label, lv.x, lv.y - 34);
      }
    }
  }

  function drawSettingsTricks() {
    for (const st of state.settingsTricks) {
      if (st.kind === 'missingGear') {
        const cx = st.x + (st.w || 52) / 2, cy = st.y + (st.h || 52) / 2;
        ctx.strokeStyle = gearPlaced ? '#6ef2b4' : '#ffd166';
        ctx.lineWidth = 3; ctx.setLineDash(gearPlaced ? [] : [5, 5]);
        ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = gearPlaced ? '#ffd166' : 'rgba(255,209,102,0.4)';
        ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('⚙', cx, cy + 9);
      } else if (st.kind === 'muteGuard') {
        const w = st.w || 54, h = st.h || 74;
        ctx.fillStyle = st.sleeping ? '#4b556b' : '#b83b5e';
        ctx.beginPath(); ctx.roundRect(st.x, st.y, w, h, 8); ctx.fill();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = st.sleeping ? '#98a6c2' : '#ffe599';
        ctx.fillRect(st.x + 10, st.y + 18, 12, 8);
        ctx.fillRect(st.x + 32, st.y + 18, 12, 8);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(st.sleeping ? 'Zzz' : '🔊 !', st.x + w / 2, st.y - 8);
      }
    }
  }

  function drawSprings() {
    for (const sp of state.springs) {
      const sq = sp._compress * 8;
      ctx.fillStyle = sp.decoy ? '#8ecae6' : '#2ec4b6';
      ctx.fillRect(sp.x, sp.y + sq, sp.w, sp.h - sq);
      ctx.fillStyle = sp.decoy ? '#d4f1f9' : '#cbf3f0';
      ctx.fillRect(sp.x - 3, sp.y + sq, sp.w + 6, 6);
    }
  }

  function drawSpikeRow(x, y, w, h, dir, decoy, wobble) {
    const count = Math.max(1, Math.round(w / 20));
    const sw = w / count;
    for (let i = 0; i < count; i++) {
      const ox = decoy ? Math.sin(wobble + i * 0.9) * 2.2 : 0;
      const sx = x + i * sw + ox;
      ctx.beginPath();
      if (dir === 'down') { ctx.moveTo(sx, y); ctx.lineTo(sx + sw / 2, y + h); ctx.lineTo(sx + sw, y); }
      else { ctx.moveTo(sx, y + h); ctx.lineTo(sx + sw / 2, y); ctx.lineTo(sx + sw, y + h); }
      ctx.closePath(); ctx.fill();
    }
  }

  function drawSpikes() {
    for (const sp of state.spikes) {
      if (!sp.active || sp._dropped) continue;
      ctx.save();
      const sc = sp._popScale != null ? sp._popScale : 1;
      if (sc < 1) { ctx.translate(0, sp.y + sp.h); ctx.scale(1, sc); ctx.translate(0, -(sp.y + sp.h)); }
      if (sp.decoy) {
        ctx.fillStyle = '#96b3a4';
        drawSpikeRow(sp.x, sp.y, sp.w, sp.h, sp.dir || 'up', true, sp._wobble);
      } else {
        ctx.fillStyle = '#d9d4e6';
        drawSpikeRow(sp.x, sp.y, sp.w, sp.h, sp.dir || 'up', false, 0);
        ctx.fillStyle = '#ff5e73';
        const count = Math.max(1, Math.round(sp.w / 20));
        const sw = sp.w / count;
        for (let i = 0; i < count; i++) {
          ctx.fillRect(sp.x + i * sw + sw / 2 - 1.5, sp.dir === 'down' ? sp.y + sp.h - 5 : sp.y + 1, 3, 4);
        }
      }
      ctx.restore();
    }
  }

  function drawCrushers() {
    const img = window.TLCSprites.get('crusher');
    for (const cr of state.crushers) {
      const rx = cr.state === 'rattle' ? (Math.random() - 0.5) * 6 : 0;
      ctx.drawImage(img, cr.x + rx, cr.y, cr.w, cr.h);
      // Chain up to ceiling!
      const chain = window.TLCSprites.get('chain');
      for (let cy = 0; cy < cr.y; cy += 40) {
        ctx.drawImage(chain, cr.x + cr.w / 2 - 8, cy, 16, Math.min(40, cr.y - cy));
      }
    }
  }

  function drawCrystals() {
    for (const cr of state.crystals) {
      if (cr.broken) continue;
      cr._phase += 0.05;
      const by = cr.y + Math.sin(cr._phase) * 4;
      const rg = ctx.createRadialGradient(cr.x, by, 4, cr.x, by, 38);
      rg.addColorStop(0, 'rgba(255,100,150,0.65)'); rg.addColorStop(1, 'rgba(255,100,150,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cr.x, by, 38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5e8e';
      ctx.beginPath();
      ctx.moveTo(cr.x, by - 26); ctx.lineTo(cr.x + 16, by); ctx.lineTo(cr.x, by + 26); ctx.lineTo(cr.x - 16, by);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd6e5';
      ctx.beginPath();
      ctx.moveTo(cr.x, by - 20); ctx.lineTo(cr.x + 6, by - 2); ctx.lineTo(cr.x - 6, by - 2);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawDoors() {
    for (const d of state.doors) {
      if (d.hidden || d._exploded) continue;
      const img = d.decoy
        ? window.TLCSprites.get('doorFake')
        : d.locked
          ? window.TLCSprites.get('doorLocked')
          : window.TLCSprites.get('doorOpen');

      if (!d.decoy && !d.locked) {
        const bg = ctx.createRadialGradient(d.x + d.w / 2, d.y + d.h / 2, 10, d.x + d.w / 2, d.y + d.h / 2, 78);
        bg.addColorStop(0, 'rgba(255,220,120,0.45)'); bg.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y + d.h / 2, 78, 0, Math.PI * 2); ctx.fill();
      }
      ctx.drawImage(img, d.x, d.y, d.w, d.h);

      // Comedic little legs while fleeing!
      if (d._ran) {
        const leg = Math.sin(d._runningAnim) * 9;
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(d.x + 18, d.y + d.h); ctx.lineTo(d.x + 14 + leg, d.y + d.h + 14);
        ctx.moveTo(d.x + d.w - 18, d.y + d.h); ctx.lineTo(d.x + d.w - 14 - leg, d.y + d.h + 14);
        ctx.stroke();
      }
      if (d.label) {
        ctx.fillStyle = '#ffe5a3'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(d.label, d.x + d.w / 2, d.y - 10);
      }
    }
  }

  function drawMimics() {
    for (const m of state.mimics) {
      const breathe = m.mimic ? Math.sin(m._phase) * 1.5 : 0;
      const img = (m.mimic && Math.sin(m._phase) > 0.1) ? window.TLCSprites.get('chestMimic') : window.TLCSprites.get('chest');
      ctx.drawImage(img, m.x, m.y - breathe, m.w, m.h + breathe);
    }
  }

  function drawKeys() {
    for (const k of state.keys) {
      if (k.collected) continue;
      const by = k.y + Math.sin(k._phase) * 6;
      ctx.save(); ctx.translate(k.x, by);
      // Wings if fleeing key!
      if (k.flee) {
        const fl = Math.sin(globalTime * 16) * 6;
        ctx.fillStyle = 'rgba(255,245,210,0.85)';
        ctx.beginPath();
        ctx.ellipse(-10, -8 + fl, 9, 4, -0.4, 0, Math.PI * 2);
        ctx.ellipse(10, -8 + fl, 9, 4, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      rg.addColorStop(0, k.decoy ? 'rgba(255,150,200,0.5)' : 'rgba(255,220,90,0.6)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = k.decoy ? '#f0a6ca' : '#ffd166';
      ctx.beginPath(); ctx.arc(-7, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(0, -2.5, 19, 5);
      ctx.fillRect(11, 2.5, 4, 6);
      ctx.fillRect(16, 2.5, 3, 5);
      ctx.fillStyle = '#1b142c'; ctx.beginPath(); ctx.arc(-7, 0, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawGem() {
    const g = state.gem;
    if (!g || g.collected) return;
    const by = g.y + Math.sin(g._phase) * 6;
    const rg = ctx.createRadialGradient(g.x, by, 3, g.x, by, 32);
    rg.addColorStop(0, 'rgba(110,242,180,0.72)'); rg.addColorStop(1, 'rgba(110,242,180,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(g.x, by, 32, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ad69a';
    ctx.beginPath();
    ctx.moveTo(g.x, by - 15); ctx.lineTo(g.x + 12, by); ctx.lineTo(g.x, by + 15); ctx.lineTo(g.x - 12, by);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d4ffef';
    ctx.beginPath();
    ctx.moveTo(g.x, by - 11); ctx.lineTo(g.x + 5, by - 2); ctx.lineTo(g.x - 4, by - 2);
    ctx.closePath(); ctx.fill();
  }

  function drawBoxes() {
    const crate = window.TLCSprites.get('crate');
    const shield = window.TLCSprites.get('stoneShield');
    for (const bx of state.boxes) {
      ctx.drawImage(bx.metal ? shield : crate, bx.x, bx.y, bx.w, bx.h);
    }
  }

  function drawShooters() {
    for (const sh of state.shooters) {
      const rec = sh.recoil * 12;
      const key = sh.dir === 'right' ? 'shooterRight' : sh.dir === 'down' ? 'shooterDown' : sh.dir === 'up' ? 'shooterUp' : 'shooterLeft';
      ctx.drawImage(window.TLCSprites.get(key), sh.x + (sh.dir === 'left' ? rec : sh.dir === 'right' ? -rec : 0), sh.y, 36, 36);
      // 0.25s red-glint warning tell!
      if (sh.warnTimer > 0) {
        const rg = ctx.createRadialGradient(sh.x + 18, sh.y + 18, 2, sh.x + 18, sh.y + 18, 24);
        rg.addColorStop(0, '#ff3355'); rg.addColorStop(1, 'rgba(255,50,80,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(sh.x + 18, sh.y + 18, 24, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawArrows() {
    for (const a of state.arrows) {
      ctx.fillStyle = '#c89b6e'; ctx.fillRect(a.x, a.y, a.w, a.h);
      ctx.fillStyle = '#f8f9fa';
      if (a.dir === 'left') ctx.fillRect(a.x, a.y - 2, 7, a.h + 4);
      else if (a.dir === 'right') ctx.fillRect(a.x + a.w - 7, a.y - 2, 7, a.h + 4);
      else if (a.dir === 'down') ctx.fillRect(a.x - 2, a.y + a.h - 7, a.w + 4, 7);
      else ctx.fillRect(a.x - 2, a.y, a.w + 4, 7);
    }
  }

  function drawEchoGhost() {
    if (!state.echoActive) return;
    ctx.save(); ctx.globalAlpha = 0.48;
    drawExplorerShape(state.echoEntity.x, state.echoEntity.y, state.echoEntity.w, state.echoEntity.h, 1, 1, 1, true, 'echo');
    ctx.restore();
  }

  function drawGhosts() {
    for (const g of state.ghosts) {
      if (!g.active) continue;
      ctx.save(); ctx.translate(g.x, g.y); ctx.globalAlpha = g.shy ? 0.62 : 0.9;
      const rg = ctx.createRadialGradient(0, 0, 5, 0, 0, 36);
      rg.addColorStop(0, g.friendly ? 'rgba(114,239,221,0.48)' : 'rgba(205,190,255,0.44)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = g.friendly ? '#aef7ec' : (g.shy ? '#c8c2e0' : '#f4efff');
      ctx.beginPath();
      ctx.arc(0, -5, 19, Math.PI, 0);
      ctx.lineTo(19, 17); ctx.lineTo(9, 12); ctx.lineTo(0, 18); ctx.lineTo(-9, 12); ctx.lineTo(-19, 17);
      ctx.closePath(); ctx.fill();
      if (g.shy) {
        ctx.fillStyle = '#ff99ac'; ctx.fillRect(-12, -2, 6, 4); ctx.fillRect(6, -2, 6, 4);
        ctx.strokeStyle = '#362c4a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-9, -7); ctx.lineTo(-3, -7); ctx.moveTo(3, -7); ctx.lineTo(9, -7); ctx.stroke();
      } else {
        ctx.fillStyle = g.friendly ? '#1b4332' : '#26173b';
        ctx.beginPath(); ctx.arc(-6, -6, 3.8, 0, Math.PI * 2); ctx.arc(6, -6, 3.8, 0, Math.PI * 2); ctx.fill();
        if (g.friendly) {
          ctx.strokeStyle = '#1b4332'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, -1, 6, 0.2, Math.PI - 0.2); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawBoss() {
    const b = state.boss;
    if (!b || b.phase === 'defeated') return;
    ctx.save();
    if (b.hurtTimer > 0 && Math.floor(b.hurtTimer * 18) % 2 === 0) ctx.globalAlpha = 0.52;
    ctx.drawImage(window.TLCSprites.get('crusher'), b.x, b.y + 12, b.w, b.h - 12);
    // Golden Warden Crown
    ctx.fillStyle = b.phase === 'stunned' ? '#6ef2b4' : '#ffd166';
    ctx.beginPath();
    ctx.moveTo(b.x + 14, b.y + 16); ctx.lineTo(b.x + 22, b.y - 14); ctx.lineTo(b.x + 36, b.y + 4);
    ctx.lineTo(b.x + 49, b.y - 18); ctx.lineTo(b.x + 62, b.y + 4); ctx.lineTo(b.x + 76, b.y - 14);
    ctx.lineTo(b.x + 84, b.y + 16); ctx.closePath(); ctx.fill();
    // HP Bar
    ctx.fillStyle = '#1b1328'; ctx.fillRect(b.x + 4, b.y - 32, b.w - 8, 10);
    ctx.fillStyle = '#ff5e73'; ctx.fillRect(b.x + 6, b.y - 30, (b.w - 12) * (b.hp / b.maxHp), 6);
    ctx.restore();
  }

  function drawMirrorClones() {
    for (const mc of state.mirrorClones) {
      ctx.save(); ctx.globalAlpha = 0.58;
      drawExplorerShape(mc.x, mc.y, mc.w, mc.h, mc.facing, 1, 1, false, 'clone');
      ctx.restore();
    }
  }

  function drawExplorerShape(x, y, w, h, facing, sx, sy, lanternOn, mode) {
    const scaleSmall = (w < 22) ? 0.62 : 1.0;
    ctx.save();
    ctx.translate(x + w / 2, y + h);
    ctx.scale(sx * scaleSmall, sy * scaleSmall * state.gravityDir);
    if (state.gravityDir < 0) ctx.translate(0, -42);

    const sway = Math.sin(state.player.runCycle) * (Math.abs(state.player.vx) > 20 ? 5 : 1);
    const scarfColor = mode === 'clone' ? '#5cc8ff' : mode === 'echo' ? '#c4b5fd' : '#e04f5f';

    // Flowing scarf tail
    ctx.fillStyle = scarfColor;
    ctx.beginPath();
    ctx.moveTo(-facing * 6, -24);
    ctx.lineTo(-facing * (18 + Math.abs(sway)), -18 + sway * 0.6);
    ctx.lineTo(-facing * (16 + Math.abs(sway)), -12 + sway * 0.5);
    ctx.lineTo(-facing * 4, -19);
    ctx.closePath(); ctx.fill();

    // Cloak
    ctx.fillStyle = mode === 'clone' ? '#3687b5' : mode === 'echo' ? '#6d5da8' : '#312547';
    ctx.beginPath();
    ctx.moveTo(-13, -3); ctx.lineTo(-16 - facing * sway * 0.6, -15);
    ctx.lineTo(-12, -34); ctx.lineTo(12, -34); ctx.lineTo(14, -4);
    ctx.closePath(); ctx.fill();

    // Hood
    ctx.fillStyle = mode === 'clone' ? '#5cc8ff' : mode === 'echo' ? '#a78bfa' : '#43335e';
    ctx.beginPath(); ctx.arc(0, -32, 13.5, Math.PI, 0); ctx.lineTo(13, -22); ctx.lineTo(-13, -22); ctx.closePath(); ctx.fill();

    // Face + expressive eyes (panicked wide eyes near traps!)
    ctx.fillStyle = '#0d0914';
    ctx.beginPath(); ctx.ellipse(facing * 3, -28, 7.5, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mode === 'clone' ? '#c8f5ff' : mode === 'echo' ? '#efe8ff' : '#ffd166';
    const eyeR = state.player.panic && !mode ? 2.9 : 2.2;
    ctx.beginPath();
    ctx.arc(facing * 4.5 - 2.4, -28, eyeR, 0, Math.PI * 2);
    ctx.arc(facing * 4.5 + 3.8, -28, eyeR, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#1b1426';
    const step = Math.sin(state.player.runCycle) * (Math.abs(state.player.vx) > 20 ? 5 : 0);
    ctx.fillRect(-8 + step, -5, 7, 6);
    ctx.fillRect(2 - step, -5, 7, 6);

    // Swinging Lantern
    const lx = facing * 17, ly = -19 + Math.sin(globalTime * 4.5) * 1.8;
    ctx.strokeStyle = '#c89b6e'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(facing * 9, -22); ctx.lineTo(lx, ly - 6); ctx.stroke();
    ctx.fillStyle = lanternOn ? '#ffd166' : '#584e69';
    ctx.fillRect(lx - 5, ly - 5, 10, 12);
    ctx.strokeStyle = '#241a30'; ctx.lineWidth = 1.6; ctx.strokeRect(lx - 5, ly - 5, 10, 12);
    if (lanternOn) { ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.arc(lx, ly + 1, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawPlayer() {
    const p = state.player;
    if (p.dead) {
      if (p.deathHat) {
        ctx.save(); ctx.translate(p.deathHat.x, p.deathHat.y); ctx.rotate(p.deathHat.rot);
        ctx.fillStyle = '#43335e';
        ctx.beginPath(); ctx.arc(0, 0, 11, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#ffd166'; ctx.fillRect(8, -4, 8, 10);
        ctx.restore();
      }
      return;
    }
    if (p.invuln > 0 && Math.floor(globalTime * 20) % 2 === 0) return;
    drawExplorerShape(p.x, p.y, p.w, p.h, p.facing, p.scaleX, p.scaleY, p.lanternOn, null);
  }

  function drawDarknessAndLanternGlow() {
    const p = state.player;
    const lx = p.x + p.w / 2 + p.facing * 16;
    const ly = p.y + p.h / 2;
    if (p.lanternOn) {
      const rg = ctx.createRadialGradient(lx, ly, 6, lx, ly, 175);
      rg.addColorStop(0, 'rgba(255,214,120,0.34)');
      rg.addColorStop(0.55, 'rgba(255,175,70,0.10)');
      rg.addColorStop(1, 'rgba(255,175,70,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(lx, ly, 175, 0, Math.PI * 2); ctx.fill();
    }
    if (state.darkness > 0.16 || !p.lanternOn) {
      const dAlpha = p.lanternOn ? state.darkness : Math.min(0.76, state.darkness + 0.45);
      const rad = p.lanternOn ? 260 : 95;
      const vg = ctx.createRadialGradient(lx, ly, rad * 0.28, lx, ly, rad);
      vg.addColorStop(0, 'rgba(8,5,16,0)');
      vg.addColorStop(1, 'rgba(8,5,16,' + dAlpha + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
    }
  }

  function drawParticlesAndBats() {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const b of bats) {
      const flap = Math.sin(globalTime * 22 + b.ph) * 6;
      ctx.strokeStyle = '#180d24'; ctx.fillStyle = '#2b1a3d'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - 10, b.y - 6 + flap); ctx.lineTo(b.x - 4, b.y + 4);
      ctx.lineTo(b.x + 4, b.y + 4); ctx.lineTo(b.x + 10, b.y - 6 + flap); ctx.closePath();
      ctx.fill();
    }
  }

  function drawFloatingTexts() {
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = 'bold 18px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(10,6,20,0.88)'; ctx.lineWidth = 5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  return {
    VW, VH, TILE, PHYS,
    init, resize, loadStage, restartStage, start, stop, setPaused,
    applySettings, borrowSettingsGear, completeFakeDeathEscape, say,
    isGearBorrowed: () => gearBorrowed,
    isGearPlaced: () => gearPlaced
  };
})();
