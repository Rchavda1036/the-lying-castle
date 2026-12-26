/**
 * The Lying Castle — Core 60 FPS Canvas Engine & Reusable Mechanic Library
 * Supports all 10 Castles × 36 Stages (360 stages total):
 * Spikes (real + wobbly foam decoys), crumbling floors, false walls, fake floors,
 * pressure plates, floor/wall buttons (real + decoy), pushable arrow-blocking boxes,
 * wall arrow-shooters, shy ghosts + friendly/decoy ghosts, mimic chests, gravity flip,
 * wind zones, ice floors, portals, lantern on/off secrets, mirror clones, HUD-block tricks,
 * in-game Settings-menu tricks, running/decoy doors, Truth Gems, and Boss encounters.
 */
window.TLCEngine = (function () {
  const VW = 960;
  const VH = 540;
  const TILE = 40;

  // Crisp, forgiving platformer physics constants
  const PHYS = {
    playerW: 24,
    playerH: 34,
    moveSpeed: 248,
    accelGround: 2400,
    accelAir: 1850,
    frictionGround: 2500,
    frictionIce: 240,
    gravity: 1450,
    fallMult: 1.18,
    maxFall: 670,
    jumpVel: -560,
    jumpCut: 0.52,
    coyoteMax: 0.108,
    jumpBufferMax: 0.108,
    respawnDelay: 0.30
  };

  let canvas = null;
  let ctx = null;
  let running = false;
  let paused = false;
  let rafId = null;
  let lastTime = 0;

  // Callbacks to UI
  let hooks = {
    onStageClear: null,
    onDeath: null,
    onGem: null,
    onNarrator: null,
    onStats: null,
    onSettingsTrick: null,
    onMissingGearState: null
  };

  // Active stage runtime state
  let stageDef = null;
  let castleDef = null;
  let state = null;
  let globalTime = 0;
  let screenShake = 0;
  let flashAlpha = 0;
  let flashColor = '#ffffff';
  let particles = [];
  let floatingTexts = [];
  let bgMotes = [];
  let footstepTimer = 0;
  let narratorText = '';
  let narratorTimer = 0;
  let gearBorrowed = false;
  let gearPlaced = false;
  let portalCooldown = 0;

  // Parallax stars/motes seed
  for (let i = 0; i < 36; i++) {
    bgMotes.push({
      x: Math.random() * VW,
      y: Math.random() * VH,
      r: 1 + Math.random() * 2.2,
      sp: 8 + Math.random() * 18,
      ph: Math.random() * Math.PI * 2,
      gold: Math.random() > 0.45
    });
  }

  function clone(o) {
    return o ? JSON.parse(JSON.stringify(o)) : o;
  }

  function vibrate(ms) {
    try {
      if (window.AndroidBridge && window.AndroidBridge.vibrate) {
        window.AndroidBridge.vibrate(ms);
      }
    } catch (e) {}
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function init(canvasEl, callbacks) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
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
    const keepDeaths = opts && opts.keepDeaths ? state.deathsThisRun : 0;
    const keepElapsed = opts && opts.keepDeaths ? state.elapsed : 0;
    const gemAlreadyCollected = window.TLCStorage && window.TLCStorage.hasGem(castle.id, def.stage);

    gearBorrowed = false;
    gearPlaced = false;
    portalCooldown = 0;
    particles = [];
    floatingTexts = [];
    screenShake = 0;
    flashAlpha = 0;

    const solids = (def.solids || []).map((s, i) => ({
      ...clone(s),
      _idx: i,
      _baseX: s.x,
      _baseY: s.y,
      active: s.active !== false,
      _t: s.phase || 0,
      _wpIdx: 0,
      _waitTimer: 0,
      _dx: 0,
      _dy: 0,
      _openProgress: s.open ? 1 : 0
    }));

    const crumble = (def.crumble || []).map(c => ({
      ...clone(c),
      state: 'solid', // solid | shaking | gone
      timer: 0,
      delay: c.delay || 0.42,
      respawn: c.respawn != null ? c.respawn : 2.6
    }));

    const fakeFloors = (def.fakeFloors || []).map(f => ({
      ...clone(f),
      dropped: false,
      vy: 0,
      delay: f.delay != null ? f.delay : 0.14,
      timer: 0,
      triggered: false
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
      _dropDelay: sp.dropDelay != null ? sp.dropDelay : 0.24,
      _dropTimer: 0,
      _vy: 0,
      _bounced: 0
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

    const boxes = (def.boxes || []).map(bx => ({
      ...clone(bx),
      vx: 0,
      vy: 0,
      onGround: false
    }));

    const shooters = (def.shooters || []).map(sh => ({
      ...clone(sh),
      active: sh.active !== false,
      timer: sh.delay != null ? sh.delay : (sh.interval || 2.2) * 0.45,
      recoil: 0,
      firedOnce: false
    }));

    const ghosts = (def.ghosts || []).map(g => ({
      ...clone(g),
      _baseX: g.x,
      _baseY: g.y,
      shy: false,
      active: g.active !== false,
      _whisperCd: 0,
      _phase: Math.random() * Math.PI * 2,
      _dir: 1,
      _said: false
    }));

    const mimics = (def.mimics || []).map(m => ({
      ...clone(m),
      opened: false,
      _biteTimer: 0,
      _phase: Math.random() * Math.PI * 2
    }));

    const springs = (def.springs || []).map(s => ({
      ...clone(s),
      _compress: 0
    }));

    const keys = (def.keys || []).map(k => ({
      ...clone(k),
      collected: false,
      _phase: Math.random() * Math.PI * 2
    }));

    const doors = (def.doors || []).map(d => ({
      ...clone(d),
      _baseX: d.x,
      _baseY: d.y,
      locked: Boolean(d.locked),
      _ran: false,
      _opening: 0,
      _targetX: d.x,
      _targetY: d.y
    }));

    const signs = (def.signs || []).map(sg => ({
      ...clone(sg),
      _revealed: false
    }));

    const triggers = (def.triggers || []).map(tr => ({
      ...clone(tr),
      fired: false,
      _timer: 0,
      _pending: false
    }));

    const lanternSecrets = (def.lanternSecrets || []).map(ls => ({
      ...clone(ls),
      _vis: 0
    }));

    const settingsTricks = (def.settingsTricks || []).map(st => ({
      ...clone(st),
      active: true,
      sleeping: false,
      resolved: false
    }));

    const hudTricks = (def.hudTricks || []).map(ht => ({
      ...clone(ht),
      active: ht.active !== false
    }));

    const mirrorClones = (def.mirrorClones || []).map(mc => ({
      ...clone(mc),
      x: def.spawn ? def.spawn.x : 80,
      y: def.spawn ? def.spawn.y : 380,
      w: PHYS.playerW,
      h: PHYS.playerH,
      facing: -1
    }));

    const boss = def.boss ? {
      ...clone(def.boss),
      w: 84,
      h: 92,
      _baseX: def.boss.x,
      _baseY: def.boss.y,
      hp: def.boss.hp || 3,
      maxHp: def.boss.hp || 3,
      phase: 'intro', // intro | patrol | windup | slam | stunned | defeated
      timer: 1.4,
      vx: 75,
      vy: 0,
      hurtTimer: 0,
      facing: -1,
      waveFired: false
    } : null;

    state = {
      player: {
        x: def.spawn ? def.spawn.x : 80,
        y: def.spawn ? def.spawn.y : 380,
        w: PHYS.playerW,
        h: PHYS.playerH,
        vx: 0,
        vy: 0,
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
        runCycle: 0
      },
      gravityDir: def.gravity || 1,
      baseGravityDir: def.gravity || 1,
      solids,
      crumble,
      fakeFloors,
      falseWalls,
      spikes,
      plates,
      buttons,
      boxes,
      shooters,
      arrows: [],
      ghosts,
      mimics,
      springs,
      winds: clone(def.winds || []),
      gravityZones: clone(def.gravityZones || []),
      portals: clone(def.portals || []),
      lanternSecrets,
      mirrorClones,
      keys,
      doors,
      signs,
      triggers,
      hudTricks,
      settingsTricks,
      torches: clone(def.torches || []),
      gem: def.gem ? { x: def.gem.x, y: def.gem.y, collected: gemAlreadyCollected, _phase: 0 } : null,
      boss,
      darkness: def.darkness != null ? def.darkness : 0.14,
      brightnessMod: 1.0,
      elapsed: keepElapsed,
      deathsThisRun: keepDeaths,
      hasSettingsGear: settingsTricks.some(t => t.kind === 'missingGear'),
      hasMuteGuard: settingsTricks.some(t => t.kind === 'muteGuard'),
      hasSettingsGravity: settingsTricks.some(t => t.kind === 'settingsGravity'),
      hasSettingsBrightness: settingsTricks.some(t => t.kind === 'settingsBrightness')
    };

    // Apply current settings state cleanly
    if (window.TLCStorage) {
      const s = window.TLCStorage.getState().settings;
      applySettings(s);
    }

    if (hooks.onMissingGearState) {
      hooks.onMissingGearState({
        needed: state.hasSettingsGear && !gearBorrowed && !gearPlaced,
        borrowed: gearBorrowed,
        placed: gearPlaced
      });
    }

    // Castle narrator opening quip
    if (def.narrator && !(opts && opts.silent)) {
      say(def.narrator, 4.4);
    }

    // Switch music theme seamlessly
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
  }

  function applySettings(settings) {
    if (!state || !settings) return;
    state.brightnessMod = settings.brightness != null ? settings.brightness : 1.0;

    // Mute Guard Settings trick
    for (const st of state.settingsTricks) {
      if (st.kind === 'muteGuard') {
        const shouldSleep = settings.sfxVolume <= 0.04;
        if (shouldSleep && !st.sleeping) {
          st.sleeping = true;
          say('Zzz... finally, sweet silence. Sneak right past!', 3.2);
          spawnParticles(st.x + (st.w || 40) / 2, st.y, '#88d8ff', 10, 60);
        } else if (!shouldSleep && st.sleeping) {
          st.sleeping = false;
        }
      }
      if (st.kind === 'settingsGravity') {
        state.gravityDir = settings.gravityInverted ? -1 : state.baseGravityDir;
      }
    }
  }

  function borrowSettingsGear() {
    if (!state || !state.hasSettingsGear || gearBorrowed || gearPlaced) return false;
    gearBorrowed = true;
    say('You stole my Settings gear?! Put it in the slot!', 3.4);
    window.TLCAudio && window.TLCAudio.playSfx('gem');
    if (hooks.onMissingGearState) {
      hooks.onMissingGearState({ needed: false, borrowed: true, placed: false });
    }
    return true;
  }

  function say(text, dur = 3.5) {
    narratorText = text;
    narratorTimer = dur;
    if (hooks.onNarrator) hooks.onNarrator(text, dur);
  }

  function spawnParticles(x, y, color, count = 10, speed = 130, upBias = 0) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + upBias,
        r: 2 + Math.random() * 3.5,
        color,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6
      });
    }
  }

  function addFloatingText(x, y, text, color = '#ffd166', life = 1.2) {
    floatingTexts.push({ x, y, text, color, life, maxLife: life });
  }

  function start() {
    if (running) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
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

  function killPlayer(reason) {
    const p = state.player;
    if (p.dead || p.clearing || p.invuln > 0) return;
    p.dead = true;
    p.respawnTimer = PHYS.respawnDelay;
    state.deathsThisRun++;
    screenShake = 9;
    flashColor = '#ff5a6e';
    flashAlpha = 0.26;
    spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#f7b24b', 18, 200, -60);
    spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#ff5a6e', 10, 150, -30);
    window.TLCAudio && window.TLCAudio.playSfx('death');
    vibrate(45);

    if (reason) addFloatingText(p.x + p.w / 2, p.y - 10, reason, '#ff8596', 0.9);
    if (hooks.onDeath) hooks.onDeath(state.deathsThisRun, reason);
  }

  function triggerTarget(targetId, action) {
    if (!targetId) return;
    const act = action || 'toggle';

    // Solids / Doors / Barriers
    for (const s of state.solids) {
      if (s.id === targetId) {
        if (act === 'open' || act === 'hide' || act === 'disable') s.active = false;
        else if (act === 'close' || act === 'show' || act === 'enable') s.active = true;
        else if (act === 'toggle') s.active = !s.active;
        else if (act === 'move') s._moveTriggered = true;
        spawnParticles(s.x + s.w / 2, s.y + s.h / 2, '#f2b84b', 8, 85);
      }
    }
    // Spikes
    for (const sp of state.spikes) {
      if (sp.id === targetId) {
        if (act === 'disable' || act === 'open' || act === 'hide') sp.active = false;
        else if (act === 'enable' || act === 'show' || act === 'spawn') sp.active = true;
        else if (act === 'toggle') sp.active = !sp.active;
        else if (act === 'drop') sp._dropping = true;
      }
    }
    // Doors
    for (const d of state.doors) {
      if (d.id === targetId) {
        if (act === 'open' || act === 'unlock') {
          d.locked = false;
          window.TLCAudio && window.TLCAudio.playSfx('doorOpen');
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#ffe082', 14, 100);
        } else if (act === 'reveal') {
          d.hidden = false;
        }
      }
    }
    // Shooters
    for (const sh of state.shooters) {
      if (sh.id === targetId) {
        if (act === 'disable' || act === 'stop') sh.active = false;
        else if (act === 'enable' || act === 'start') sh.active = true;
        else if (act === 'fire') fireShooter(sh);
        else if (act === 'toggle') sh.active = !sh.active;
      }
    }
    // Ghosts
    for (const g of state.ghosts) {
      if (g.id === targetId) {
        if (act === 'disable' || act === 'hide') g.active = false;
        else if (act === 'enable' || act === 'show') g.active = true;
        else if (act === 'toggle') g.active = !g.active;
      }
    }
    // Gravity flip
    if (targetId === 'GRAVITY' || act === 'flipGravity') {
      state.gravityDir *= -1;
      screenShake = 4;
      say(state.gravityDir < 0 ? 'Oops, dropped the ceiling!' : 'Down is down again.', 2.1);
      window.TLCAudio && window.TLCAudio.playSfx('portal');
    }
    // Boss hurt trigger (Stage 36!)
    if ((targetId === 'BOSS' || act === 'hurtBoss') && state.boss && state.boss.phase !== 'defeated') {
      damageBoss();
    }
  }

  function damageBoss() {
    const b = state.boss;
    if (!b || b.hurtTimer > 0 || b.phase === 'defeated') return;
    b.hp--;
    b.hurtTimer = 1.0;
    screenShake = 12;
    flashColor = '#ffd166';
    flashAlpha = 0.3;
    window.TLCAudio && window.TLCAudio.playSfx('bossHit');
    vibrate(70);
    spawnParticles(b.x + b.w / 2, b.y + b.h / 2, '#ffd166', 24, 240, -60);
    if (b.hp <= 0) {
      b.phase = 'defeated';
      say('NOOO! My glorious foam spikes! Fine, Castle 2 is waiting...', 4.5);
      addFloatingText(b.x + b.w / 2, b.y - 12, 'DEFEATED!', '#6ef2b4', 2.0);
      for (const d of state.doors) {
        if (d.locked) {
          d.locked = false;
          window.TLCAudio && window.TLCAudio.playSfx('doorOpen');
        }
      }
    } else {
      b.phase = 'stunned';
      b.timer = 1.6;
      const lines = [
        'Hey! That was my favorite weak spot!',
        'Stop pressing my blatantly glowing buttons!'
      ];
      say(lines[b.hp % lines.length], 2.8);
      addFloatingText(b.x + b.w / 2, b.y - 12, 'CRACK! ' + b.hp + ' HP', '#ffd166', 1.3);
    }
  }

  function fireShooter(sh) {
    if (sh.decoy) {
      window.TLCAudio && window.TLCAudio.playSfx('decoyBuzzer');
      addFloatingText(sh.x + 12, sh.y, 'poof!', '#9ad9ea', 0.8);
      spawnParticles(sh.x + 12, sh.y + 12, '#cccccc', 5, 60);
      return;
    }
    const spd = sh.speed || 355;
    let vx = 0, vy = 0, w = 26, h = 7;
    if (sh.dir === 'left') vx = -spd;
    else if (sh.dir === 'right') vx = spd;
    else if (sh.dir === 'down') { vy = spd; w = 7; h = 26; }
    else if (sh.dir === 'up') { vy = -spd; w = 7; h = 26; }
    state.arrows.push({
      x: sh.x + (sh.dir === 'right' ? 20 : sh.dir === 'left' ? -18 : 6),
      y: sh.y + (sh.dir === 'down' ? 20 : sh.dir === 'up' ? -18 : 10),
      w, h, vx, vy, dir: sh.dir, stuck: false, life: 4.5
    });
    sh.recoil = 0.18;
    window.TLCAudio && window.TLCAudio.playSfx('arrowFire');
  }

  function getSolidRects() {
    const out = [];
    for (const s of state.solids) {
      if (s.active) out.push({ ref: s, x: s.x, y: s.y, w: s.w, h: s.h, ice: s.ice, oneWay: s.oneWay, _dx: s._dx || 0, _dy: s._dy || 0 });
    }
    for (const c of state.crumble) {
      if (c.state !== 'gone') out.push({ ref: c, x: c.x, y: c.y, w: c.w, h: c.h, crumble: true });
    }
    for (const f of state.fakeFloors) {
      if (!f.dropped) out.push({ ref: f, x: f.x, y: f.y, w: f.w, h: f.h, fakeFloor: true });
    }
    for (const ls of state.lanternSecrets) {
      const on = state.player.lanternOn;
      if ((ls.kind === 'solidWhenOff' && !on) || (ls.kind === 'solidWhenOn' && on)) {
        out.push({ ref: ls, x: ls.x, y: ls.y, w: ls.w, h: ls.h, lanternSolid: true });
      }
    }
    for (const ht of state.hudTricks) {
      if (ht.active && ht.solid !== false) {
        out.push({ ref: ht, x: ht.x, y: ht.y, w: ht.w, h: ht.h, hud: true });
      }
    }
    return out;
  }

  function moveAndCollide(ent, dt, solidRects, includeBoxes, isBox) {
    const prevY = ent.y;
    const prevBottom = ent.y + ent.h;
    const gravDir = isBox ? state.gravityDir : state.gravityDir;

    // Horizontal
    ent.x += ent.vx * dt;
    // World bounds
    if (ent.x < 0) { ent.x = 0; ent.vx = 0; }
    if (ent.x + ent.w > VW) { ent.x = VW - ent.w; ent.vx = 0; }

    for (const s of solidRects) {
      if (s.oneWay) continue;
      if (rectsOverlap(ent, s)) {
        if (ent.vx > 0) ent.x = s.x - ent.w;
        else if (ent.vx < 0) ent.x = s.x + s.w;
        ent.vx = 0;
      }
    }
    // Box pushing (player pushes boxes horizontally!)
    if (includeBoxes) {
      for (const bx of state.boxes) {
        if (bx === ent) continue;
        if (rectsOverlap(ent, bx)) {
          if (!isBox && bx.pushable !== false) {
            const pushDir = ent.vx >= 0 ? 1 : -1;
            const prevBx = bx.x;
            bx.x += pushDir * Math.min(Math.abs(ent.vx) * dt, 155 * dt);
            // Stop box against walls or other boxes
            if (bx.x < 0) bx.x = 0;
            if (bx.x + bx.w > VW) bx.x = VW - bx.w;
            for (const s of solidRects) {
              if (!s.oneWay && rectsOverlap(bx, s)) {
                bx.x = pushDir > 0 ? s.x - bx.w : s.x + s.w;
              }
            }
            for (const ob of state.boxes) {
              if (ob !== bx && rectsOverlap(bx, ob)) {
                bx.x = pushDir > 0 ? ob.x - bx.w : ob.x + ob.w;
              }
            }
            if (pushDir > 0) ent.x = bx.x - ent.w;
            else ent.x = bx.x + bx.w;
            if (Math.abs(bx.x - prevBx) < 0.1) ent.vx = 0;
          } else {
            if (ent.vx > 0) ent.x = bx.x - ent.w;
            else if (ent.vx < 0) ent.x = bx.x + bx.w;
            ent.vx = 0;
          }
        }
      }
    }

    // Vertical
    const wasGround = ent.onGround;
    ent.onGround = false;
    ent.onIce = false;
    ent.y += ent.vy * dt;

    for (const s of solidRects) {
      if (s.oneWay) {
        if (gravDir > 0 && ent.vy >= 0 && prevBottom <= s.y + 8 && rectsOverlap(ent, s)) {
          ent.y = s.y - ent.h;
          ent.vy = 0;
          ent.onGround = true;
          ent.onIce = Boolean(s.ice);
          if (s._dx) ent.x += s._dx;
        }
        continue;
      }
      if (rectsOverlap(ent, s)) {
        if (ent.vy > 0) {
          ent.y = s.y - ent.h;
          ent.vy = 0;
          if (gravDir > 0) {
            ent.onGround = true;
            ent.onIce = Boolean(s.ice);
            if (s._dx) ent.x += s._dx;
            if (s.crumble && !isBox && s.ref.state === 'solid') {
              s.ref.state = 'shaking';
              s.ref.timer = s.ref.delay;
              window.TLCAudio && window.TLCAudio.playSfx('crumble');
            }
            if (s.fakeFloor && !isBox && !s.ref.triggered) {
              s.ref.triggered = true;
              s.ref.timer = s.ref.delay;
            }
          }
        } else if (ent.vy < 0) {
          ent.y = s.y + s.h;
          ent.vy = 0;
          if (gravDir < 0) {
            ent.onGround = true;
            ent.onIce = Boolean(s.ice);
            if (s._dx) ent.x += s._dx;
          }
        }
      }
    }
    // Stand on boxes!
    if (includeBoxes) {
      for (const bx of state.boxes) {
        if (bx === ent) continue;
        if (rectsOverlap(ent, bx)) {
          if (ent.vy > 0 && prevY + ent.h <= bx.y + 16) {
            ent.y = bx.y - ent.h;
            ent.vy = 0;
            if (gravDir > 0) ent.onGround = true;
          } else if (ent.vy < 0 && prevY >= bx.y + bx.h - 16) {
            ent.y = bx.y + bx.h;
            ent.vy = 0;
            if (gravDir < 0) ent.onGround = true;
          }
        }
      }
    }

    if (!isBox && !wasGround && ent.onGround) {
      ent.scaleX = 1.26;
      ent.scaleY = 0.76;
      spawnParticles(ent.x + ent.w / 2, gravDir > 0 ? ent.y + ent.h : ent.y, '#c8bdd9', 6, 70, gravDir > 0 ? -35 : 35);
      window.TLCAudio && window.TLCAudio.playSfx('land');
    }
  }

  function update(dt) {
    globalTime += dt;
    if (!state || paused) return;

    window.TLCInput && window.TLCInput.pollGamepads();

    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
    if (narratorTimer > 0) narratorTimer -= dt;
    if (portalCooldown > 0) portalCooldown -= dt;

    // Update ambient motes
    for (const m of bgMotes) {
      m.y -= m.sp * dt * 0.45 * state.gravityDir;
      m.x += Math.sin(globalTime * 0.8 + m.ph) * 8 * dt;
      if (m.y < -10) m.y = VH + 10;
      if (m.y > VH + 10) m.y = -10;
    }

    // Update particles & floating text
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt * state.gravityDir;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    const p = state.player;
    state.elapsed += dt;

    // Instant respawn handler (<0.4s)
    if (p.dead) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        loadStage(castleDef, stageDef, { keepDeaths: true, silent: true });
      }
      return;
    }
    if (p.clearing) {
      p.clearTimer -= dt;
      if (p.clearTimer <= 0 && hooks.onStageClear) {
        hooks.onStageClear({
          castleId: castleDef.id,
          stage: stageDef.stage,
          time: state.elapsed,
          deaths: state.deathsThisRun
        });
      }
      return;
    }
    if (p.invuln > 0) p.invuln -= dt;

    // Moving platforms
    for (const s of state.solids) {
      s._dx = 0;
      s._dy = 0;
      if (s.moving && s.path && s.path.length >= 2 && s.active) {
        if (s.waitTrigger && !s._moveTriggered) continue;
        if (s._waitTimer > 0) {
          s._waitTimer -= dt;
          continue;
        }
        const target = s.path[(s._wpIdx + 1) % s.path.length];
        const tx = target.x, ty = target.y;
        const dx = tx - s.x, dy = ty - s.y;
        const dist = Math.hypot(dx, dy);
        const spd = s.speed || 90;
        if (dist <= spd * dt + 1) {
          s._dx = tx - s.x;
          s._dy = ty - s.y;
          s.x = tx; s.y = ty;
          s._wpIdx = (s._wpIdx + 1) % s.path.length;
          s._waitTimer = s.wait || 0.4;
        } else {
          s._dx = (dx / dist) * spd * dt;
          s._dy = (dy / dist) * spd * dt;
          s.x += s._dx;
          s.y += s._dy;
        }
      }
    }

    // Crumbling floors
    for (const c of state.crumble) {
      if (c.state === 'shaking') {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.state = 'gone';
          c.timer = c.respawn;
          spawnParticles(c.x + c.w / 2, c.y + c.h / 2, '#9a8c9e', 12, 110, 40);
        }
      } else if (c.state === 'gone') {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.state = 'solid';
        }
      }
    }

    // Fake floors
    for (const f of state.fakeFloors) {
      if (f.triggered && !f.dropped) {
        f.timer -= dt;
        if (f.timer <= 0) {
          f.dropped = true;
          spawnParticles(f.x + f.w / 2, f.y + f.h / 2, '#b09cb8', 10, 90);
          window.TLCAudio && window.TLCAudio.playSfx('trapSnap');
        }
      }
    }

    // Read unified input
    const inp = window.TLCInput;
    const moveL = inp ? inp.held.left : false;
    const moveR = inp ? inp.held.right : false;
    const wantJump = inp ? inp.consumePress('jump') : false;
    const jumpHeld = inp ? inp.held.jump : false;
    const wantLantern = inp ? inp.consumePress('lantern') : false;
    const wantRestart = inp ? inp.consumePress('restart') : false;

    if (wantRestart) {
      restartStage();
      return;
    }

    // Toggle lantern (X / B / Lantern btn / L)
    if (wantLantern) {
      p.lanternOn = !p.lanternOn;
      window.TLCAudio && window.TLCAudio.playSfx('lantern', p.lanternOn);
      spawnParticles(p.x + p.w / 2, p.y + 14, p.lanternOn ? '#ffd166' : '#8f84a8', 10, 80);
    }

    // Coyote time & jump buffer
    if (p.onGround) p.coyote = PHYS.coyoteMax;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (wantJump) p.jumpBuffer = PHYS.jumpBufferMax;
    else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

    // Horizontal acceleration & friction
    const moveDir = (moveR ? 1 : 0) - (moveL ? 1 : 0);
    if (moveDir !== 0) {
      p.facing = moveDir;
      const accel = p.onGround ? (p.onIce ? 620 : PHYS.accelGround) : PHYS.accelAir;
      p.vx += moveDir * accel * dt;
      if (Math.abs(p.vx) > PHYS.moveSpeed) {
        p.vx = Math.sign(p.vx) * PHYS.moveSpeed;
      }
      if (p.onGround) {
        p.runCycle += dt * 11;
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          footstepTimer = 0.25;
          window.TLCAudio && window.TLCAudio.playSfx('footstep');
          spawnParticles(p.x + p.w / 2, state.gravityDir > 0 ? p.y + p.h : p.y, '#9f93b0', 2, 35, -18 * state.gravityDir);
        }
      }
    } else {
      const fric = p.onGround ? (p.onIce ? PHYS.frictionIce : PHYS.frictionGround) : 950;
      if (Math.abs(p.vx) <= fric * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * fric * dt;
    }

    // Wind zones
    for (const wz of state.winds) {
      if (rectsOverlap(p, wz)) {
        p.vx += (wz.fx || 0) * dt;
        p.vy += (wz.fy || 0) * dt;
      }
    }

    // Gravity zones
    for (const gz of state.gravityZones) {
      if (rectsOverlap(p, gz) && gz.dir && state.gravityDir !== gz.dir) {
        state.gravityDir = gz.dir;
        p.onGround = false;
        window.TLCAudio && window.TLCAudio.playSfx('portal');
      }
    }

    // Jump execution (with coyote time + jump buffer)
    if (p.jumpBuffer > 0 && p.coyote > 0) {
      p.vy = PHYS.jumpVel * state.gravityDir;
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuffer = 0;
      p.scaleX = 0.74;
      p.scaleY = 1.28;
      window.TLCAudio && window.TLCAudio.playSfx('jump');
      spawnParticles(p.x + p.w / 2, state.gravityDir > 0 ? p.y + p.h : p.y, '#f5d796', 7, 90, -20 * state.gravityDir);
    }

    // Variable jump height cut
    if (!jumpHeld && (p.vy * state.gravityDir < -120)) {
      p.vy *= Math.pow(PHYS.jumpCut, dt * 15);
    }

    // Gravity
    const gMult = (p.vy * state.gravityDir > 0) ? PHYS.fallMult : 1.0;
    p.vy += PHYS.gravity * gMult * state.gravityDir * dt;
    if (Math.abs(p.vy) > PHYS.maxFall) p.vy = Math.sign(p.vy) * PHYS.maxFall;

    // Squash & stretch recovery
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    // Build solid list
    const solidRects = getSolidRects();

    // Update boxes first
    for (const bx of state.boxes) {
      bx.vy += PHYS.gravity * 0.9 * state.gravityDir * dt;
      if (Math.abs(bx.vy) > 560) bx.vy = Math.sign(bx.vy) * 560;
      bx.vx *= Math.pow(0.05, dt);
      moveAndCollide(bx, dt, solidRects, false, true);
      if (bx.y > VH + 80 || bx.y < -120) {
        bx.y = Math.min(VH - bx.h, Math.max(0, bx.y));
        bx.vy = 0;
      }
    }

    // Move player
    moveAndCollide(p, dt, solidRects, true, false);

    // Fall out of castle pit
    if (p.y > VH + 52 || p.y < -90) {
      killPlayer('Mind the gap!');
      return;
    }

    // Mirror clones update
    for (const mc of state.mirrorClones) {
      mc.x = mc.axisX * 2 - p.x - p.w;
      mc.y = mc.invertY ? (VH - p.y - p.h) : p.y;
      mc.facing = -p.facing;
    }

    // False walls shimmer reveal
    for (const fw of state.falseWalls) {
      const near = rectsOverlap(p, fw);
      const target = near ? 0.25 : 1.0;
      fw.alpha += (target - fw.alpha) * Math.min(1, dt * 10);
      if (near && !fw.revealed) {
        fw.revealed = true;
        spawnParticles(fw.x + fw.w / 2, fw.y + fw.h / 2, '#f2b84b', 8, 70);
        window.TLCAudio && window.TLCAudio.playSfx('lantern', true);
      }
    }

    // Springs (real + decoy bounce!)
    for (const sp of state.springs) {
      if (sp._compress > 0) sp._compress = Math.max(0, sp._compress - dt * 5);
      if (rectsOverlap(p, sp)) {
        if (sp.decoy) {
          sp._compress = 1;
          p.vy = -210 * state.gravityDir;
          window.TLCAudio && window.TLCAudio.playSfx('decoyBuzzer');
          addFloatingText(sp.x + sp.w / 2, sp.y - 8, 'squeak!', '#a5d8ff', 0.9);
        } else {
          sp._compress = 1;
          const pow = sp.power || 760;
          if (sp.dir === 'right') { p.vx = pow; p.vy = -220 * state.gravityDir; }
          else if (sp.dir === 'left') { p.vx = -pow; p.vy = -220 * state.gravityDir; }
          else p.vy = -pow * state.gravityDir;
          p.onGround = false;
          p.scaleX = 0.68;
          p.scaleY = 1.38;
          window.TLCAudio && window.TLCAudio.playSfx('spring');
          spawnParticles(sp.x + sp.w / 2, sp.y, '#72efdd', 9, 120, -60);
        }
      }
    }

    // Spikes (real + wobbly foam decoys + dropping ceiling spikes)
    for (const sp of state.spikes) {
      if (!sp.active) continue;
      sp._wobble += dt * (sp.decoy ? 7.5 : 1.0);
      if (sp.triggerDrop && !sp._dropping && !sp._dropped) {
        if (Math.abs((p.x + p.w / 2) - (sp.x + sp.w / 2)) < (sp.triggerDist || 56)) {
          sp._dropping = true;
          sp._dropTimer = sp._dropDelay;
          window.TLCAudio && window.TLCAudio.playSfx('crumble');
        }
      }
      if (sp._dropping && !sp._dropped) {
        if (sp._dropTimer > 0) {
          sp._dropTimer -= dt;
        } else {
          sp._vy += 980 * dt;
          sp.y += sp._vy * dt;
          if (sp.y > VH + 40) sp._dropped = true;
        }
      }
      if (sp._bounced > 0) sp._bounced -= dt;
      // Slightly forgiving hitbox for spikes (player-friendly!)
      const hb = { x: sp.x + 4, y: sp.y + 5, w: Math.max(6, sp.w - 8), h: Math.max(6, sp.h - 7) };
      if (rectsOverlap(p, hb)) {
        if (sp.decoy) {
          if (sp._bounced <= 0) {
            sp._bounced = 0.35;
            p.vy = -260 * state.gravityDir;
            window.TLCAudio && window.TLCAudio.playSfx('decoyBuzzer');
            addFloatingText(sp.x + sp.w / 2, sp.y - 8, 'FOAM!', '#8ce99a', 0.9);
            spawnParticles(sp.x + sp.w / 2, sp.y, '#8ce99a', 6, 80, -40);
          }
        } else {
          killPlayer('Ouch!');
          return;
        }
      }
    }

    // Lantern secret hazards
    for (const ls of state.lanternSecrets) {
      if (ls.kind === 'spikeWhenOff' && !p.lanternOn && rectsOverlap(p, ls)) {
        killPlayer('Dark spike!');
        return;
      }
      if (ls.kind === 'spikeWhenOn' && p.lanternOn && rectsOverlap(p, ls)) {
        killPlayer('Too bright!');
        return;
      }
    }

    // Pressure plates (player, boxes, or mirror clones!)
    for (const pl of state.plates) {
      pl.wasPressed = pl.pressed;
      let hit = rectsOverlap(p, { x: pl.x, y: pl.y - 4, w: pl.w, h: pl.h + 6 });
      if (!hit) {
        for (const bx of state.boxes) {
          if (rectsOverlap(bx, { x: pl.x, y: pl.y - 4, w: pl.w, h: pl.h + 6 })) {
            hit = true; break;
          }
        }
      }
      if (!hit) {
        for (const mc of state.mirrorClones) {
          if (rectsOverlap(mc, { x: pl.x, y: pl.y - 4, w: pl.w, h: pl.h + 6 })) {
            hit = true; break;
          }
        }
      }
      pl.pressed = pl.latched ? true : hit;
      if (pl.pressed && !pl.wasPressed) {
        if (pl.latch) pl.latched = true;
        window.TLCAudio && window.TLCAudio.playSfx('buttonClick');
        triggerTarget(pl.targetId, pl.action || 'open');
        if (pl.text) say(pl.text, 2.8);
      } else if (!pl.pressed && pl.wasPressed && !pl.latch && pl.holdOnly) {
        triggerTarget(pl.targetId, pl.releaseAction || 'close');
      }
    }

    // Buttons (real + decoy!)
    for (const b of state.buttons) {
      if (b._cd > 0) b._cd -= dt;
      if (b._shake > 0) b._shake -= dt;
      const hit = rectsOverlap(p, b) || state.mirrorClones.some(mc => rectsOverlap(mc, b));
      if (hit && b._cd <= 0 && !(b.oneShot && b.pressed)) {
        b._cd = b.cooldownTime || 0.55;
        b.pressed = true;
        if (b.decoy) {
          b._shake = 0.3;
          window.TLCAudio && window.TLCAudio.playSfx('decoyBuzzer');
          addFloatingText(b.x + b.w / 2, b.y - 10, b.fakeText || 'NOPE!', '#ff9e7d', 1.1);
          if (b.fakeEffect === 'say') say(b.say || 'That button does literally nothing. Nice push.', 2.6);
          if (b.fakeEffect === 'confetti') spawnParticles(b.x + b.w / 2, b.y, '#ff6b9d', 16, 150, -80);
          if (b.fakeEffect === 'gravity') triggerTarget('GRAVITY', 'flipGravity');
        } else {
          window.TLCAudio && window.TLCAudio.playSfx('buttonClick');
          spawnParticles(b.x + b.w / 2, b.y + b.h / 2, '#6ef2b4', 10, 95);
          if (b.say) say(b.say, 2.8);
          triggerTarget(b.targetId, b.action || 'open');
          if (b.text) addFloatingText(b.x + b.w / 2, b.y - 10, b.text, '#6ef2b4', 1.1);
        }
      }
    }

    // Triggers (fair traps & narrator jokes)
    for (const tr of state.triggers) {
      if (tr.fired && tr.once !== false) continue;
      if (!tr._pending && rectsOverlap(p, tr)) {
        tr._pending = true;
        tr._timer = tr.delay || 0;
      }
      if (tr._pending) {
        tr._timer -= dt;
        if (tr._timer <= 0) {
          tr._pending = false;
          tr.fired = true;
          if (tr.text) say(tr.text, 3.0);
          if (tr.targetId) triggerTarget(tr.targetId, tr.action || 'open');
        }
      }
    }

    // Wall arrow-shooters
    for (const sh of state.shooters) {
      if (sh.recoil > 0) sh.recoil -= dt;
      if (!sh.active) continue;
      if (sh.once && sh.firedOnce) continue;
      if (sh.proximity) {
        const dist = Math.hypot((p.x + p.w / 2) - sh.x, (p.y + p.h / 2) - sh.y);
        if (dist < (sh.triggerDist || 320)) {
          sh.timer -= dt;
          if (sh.timer <= 0) {
            fireShooter(sh);
            sh.firedOnce = true;
            sh.timer = sh.interval || 2.1;
          }
        }
      } else {
        sh.timer -= dt;
        if (sh.timer <= 0) {
          fireShooter(sh);
          sh.firedOnce = true;
          sh.timer = sh.interval || 2.2;
        }
      }
    }

    // Arrows update (blocked by walls AND pushable boxes!)
    for (let i = state.arrows.length - 1; i >= 0; i--) {
      const a = state.arrows[i];
      a.life -= dt;
      if (a.life <= 0) { state.arrows.splice(i, 1); continue; }
      if (a.stuck) continue;
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      if (a.x < -30 || a.x > VW + 30 || a.y < -30 || a.y > VH + 30) {
        state.arrows.splice(i, 1);
        continue;
      }

      // Blocked by solid walls
      let hitSolid = false;
      for (const s of solidRects) {
        if (!s.oneWay && rectsOverlap(a, s)) {
          hitSolid = true; break;
        }
      }
      // Blocked by pushable boxes (shield mechanic!)
      if (!hitSolid) {
        for (const bx of state.boxes) {
          if (rectsOverlap(a, bx)) {
            hitSolid = true;
            spawnParticles(a.x, a.y, '#ffd166', 6, 80);
            break;
          }
        }
      }
      if (hitSolid) {
        a.stuck = true;
        a.vx = 0; a.vy = 0;
        a.life = Math.min(a.life, 1.4);
        window.TLCAudio && window.TLCAudio.playSfx('arrowThunk');
        continue;
      }
      // Hit player
      if (rectsOverlap(a, p)) {
        state.arrows.splice(i, 1);
        killPlayer('Skewered!');
        return;
      }
    }

    // Shy ghosts & friendly/decoy ghosts
    for (const g of state.ghosts) {
      if (!g.active) continue;
      g._phase += dt * 3;
      if (g._whisperCd > 0) g._whisperCd -= dt;

      const gx = g.x, gy = g.y;
      const dx = (p.x + p.w / 2) - gx;
      const dy = (p.y + p.h / 2) - gy;
      const dist = Math.hypot(dx, dy);

      if (g.friendly || g.decoy) {
        // Gentle friendly bobbing patrol
        if (g.patrol) {
          g.x = g._baseX + Math.sin(globalTime * (g.speed || 1.1) + g._phase * 0.1) * g.patrol;
        }
        g.y = g._baseY + Math.sin(g._phase) * 7;
        if (dist < 42 && !g._said) {
          g._said = true;
          window.TLCAudio && window.TLCAudio.playSfx('gem');
          if (g.text) say(g.text, 3.2);
          addFloatingText(g.x, g.y - 24, g.boost ? 'BOOST!' : 'BOO? Nah, hi!', '#72efdd', 1.3);
          if (g.boost) p.vy = -720 * state.gravityDir;
        }
      } else {
        // Shy ghost: freezes when player is facing it (AND lantern is ON, unless ghost ignores lantern)
        const lookingAtGhost = (dx > 0 && p.facing > 0) || (dx < 0 && p.facing < 0);
        g.shy = lookingAtGhost && (p.lanternOn || g.shyInDark);

        if (!g.shy && dist > 6 && dist < (g.radius || 380)) {
          const spd = g.speed || 76;
          g.x += (dx / dist) * spd * dt;
          g.y += (dy / dist) * spd * dt;
          if (g._whisperCd <= 0 && dist < 210) {
            g._whisperCd = 2.6;
            window.TLCAudio && window.TLCAudio.playSfx('ghostWhisper');
          }
        }
        if (dist < 24) {
          killPlayer('Spooked!');
          return;
        }
      }
    }

    // Mimic chests
    for (const m of state.mimics) {
      m._phase += dt * 4;
      if (m._biteTimer > 0) m._biteTimer -= dt;
      if (!m.opened && rectsOverlap(p, { x: m.x, y: m.y, w: 36, h: 30 })) {
        m.opened = true;
        if (m.mimic) {
          m._biteTimer = 0.8;
          window.TLCAudio && window.TLCAudio.playSfx('trapSnap');
          killPlayer('CHOMP! Mimic!');
          return;
        } else {
          window.TLCAudio && window.TLCAudio.playSfx('gem');
          spawnParticles(m.x + 18, m.y + 8, '#ffd166', 16, 130, -70);
          if (m.drops === 'key') {
            p.hasKey = true;
            addFloatingText(m.x + 18, m.y - 10, 'KEY!', '#ffd166', 1.4);
            for (const d of state.doors) if (d.locked) d.locked = false;
          } else if (m.drops === 'gem' && state.gem && !state.gem.collected) {
            collectGem(state.gem);
          } else {
            addFloatingText(m.x + 18, m.y - 10, m.text || 'Empty... rude!', '#d5c6e0', 1.4);
          }
          if (m.text) say(m.text, 2.8);
        }
      }
    }

    // Portals
    if (portalCooldown <= 0) {
      for (const pt of state.portals) {
        if (rectsOverlap(p, pt)) {
          const dest = state.portals.find(o => o.pairId === pt.pairId && o !== pt);
          if (dest) {
            p.x = dest.x + (dest.w - p.w) / 2;
            p.y = dest.y + (dest.h - p.h) / 2;
            portalCooldown = 0.48;
            window.TLCAudio && window.TLCAudio.playSfx('portal');
            spawnParticles(dest.x + dest.w / 2, dest.y + dest.h / 2, pt.color || '#a78bfa', 16, 120);
            break;
          }
        }
      }
    }

    // Settings Tricks (in-world interaction sockets & guards)
    for (const st of state.settingsTricks) {
      if (st.kind === 'missingGear' && !gearPlaced) {
        if (rectsOverlap(p, { x: st.x, y: st.y, w: st.w || 42, h: st.h || 42 })) {
          if (gearBorrowed) {
            gearPlaced = true;
            st.resolved = true;
            window.TLCAudio && window.TLCAudio.playSfx('doorOpen');
            spawnParticles(st.x + 20, st.y + 20, '#ffd166', 20, 140);
            say('Gear installed! The door reluctantly approves.', 3.0);
            if (st.targetId) triggerTarget(st.targetId, 'open');
            if (hooks.onMissingGearState) {
              hooks.onMissingGearState({ needed: false, borrowed: false, placed: true });
            }
          } else {
            addFloatingText(st.x + 20, st.y - 10, 'Need a Gear? Check Settings!', '#ffd166', 1.5);
          }
        }
      }
      if (st.kind === 'muteGuard' && !st.sleeping) {
        const range = { x: st.x - 16, y: st.y - 8, w: (st.w || 44) + 32, h: (st.h || 56) + 12 };
        if (rectsOverlap(p, range)) {
          p.vx = -Math.sign((st.x + 22) - (p.x + p.w / 2)) * 260;
          p.vy = -210;
          screenShake = 5;
          window.TLCAudio && window.TLCAudio.playSfx('trapSnap');
          say(st.guardText || 'HEY! TOO LOUD! Try turning SFX Volume to 0 in Settings!', 2.6);
        }
      }
    }

    // Keys
    for (const k of state.keys) {
      if (k.collected) continue;
      k._phase += dt * 4;
      if (rectsOverlap(p, { x: k.x - 14, y: k.y - 14, w: 28, h: 28 })) {
        k.collected = true;
        if (k.decoy) {
          window.TLCAudio && window.TLCAudio.playSfx('decoyBuzzer');
          addFloatingText(k.x, k.y - 12, 'Fake plastic key!', '#ff9e7d', 1.3);
          say('Oops, that key is made of cardboard.', 2.6);
        } else {
          p.hasKey = true;
          window.TLCAudio && window.TLCAudio.playSfx('gem');
          spawnParticles(k.x, k.y, '#ffd166', 14, 110);
          addFloatingText(k.x, k.y - 12, 'KEY!', '#ffd166', 1.2);
          for (const d of state.doors) {
            if (!k.targetId || d.id === k.targetId) {
              if (d.locked) {
                d.locked = false;
                window.TLCAudio && window.TLCAudio.playSfx('doorOpen');
              }
            }
          }
        }
      }
    }

    // Truth Gem
    if (state.gem && !state.gem.collected) {
      state.gem._phase += dt * 3.6;
      const dist = Math.hypot((p.x + p.w / 2) - state.gem.x, (p.y + p.h / 2) - state.gem.y);
      if (dist < 28) collectGem(state.gem);
    }

    // Signs auto-say on approach
    for (const sg of state.signs) {
      const dist = Math.hypot((p.x + p.w / 2) - sg.x, (p.y + p.h / 2) - sg.y);
      if (dist < (sg.range || 78) && !sg._revealed) {
        sg._revealed = true;
        say(sg.text, 3.6);
      }
    }

    // Boss AI (Stage 36: Sir Red Herring)
    updateBoss(dt, p);

    // Doors (real, decoy, running door!)
    for (const d of state.doors) {
      if (d.hidden) continue;
      if (d.running && !d._ran) {
        const dist = Math.hypot((p.x + p.w / 2) - (d.x + d.w / 2), (p.y + p.h / 2) - (d.y + d.h / 2));
        if (dist < (d.runDist || 95)) {
          d._ran = true;
          d._targetX = d.x + (d.runDx || 220);
          d._targetY = d.y + (d.runDy || 0);
          window.TLCAudio && window.TLCAudio.playSfx('decoyBuzzer');
          say(d.say || 'Nope! Too slow — catch me if you can!', 2.6);
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#f2b84b', 10, 90);
        }
      }
      if (d._ran) {
        d.x += (d._targetX - d.x) * Math.min(1, dt * 8);
        d.y += (d._targetY - d.y) * Math.min(1, dt * 8);
      }
      if (rectsOverlap(p, d)) {
        if (d.decoy) {
          if (!d._said) {
            d._said = true;
            window.TLCAudio && window.TLCAudio.playSfx('decoyBuzzer');
            addFloatingText(d.x + d.w / 2, d.y - 10, d.fakeText || 'PAINTED ON!', '#ff8596', 1.4);
            say(d.say || 'Ha! That door is just wet paint on a brick wall.', 2.8);
            p.vx = -p.facing * 180;
          }
        } else if (d.locked) {
          if (!d._lockToast || d._lockToast <= 0) {
            d._lockToast = 1.4;
            addFloatingText(d.x + d.w / 2, d.y - 10, d.lockText || 'LOCKED!', '#ffd166', 1.0);
          }
        } else {
          // STAGE CLEAR!
          p.clearing = true;
          p.clearTimer = 0.55;
          p.vx = 0; p.vy = 0;
          d._opening = 1;
          window.TLCAudio && window.TLCAudio.playSfx('victory');
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#ffd166', 26, 210, -80);
          spawnParticles(d.x + d.w / 2, d.y + d.h / 2, '#6ef2b4', 14, 150, -50);
          vibrate(30);
          return;
        }
      }
      if (d._lockToast > 0) d._lockToast -= dt;
    }
  }

  function updateBoss(dt, p) {
    const b = state.boss;
    if (!b || b.phase === 'defeated') return;
    if (b.hurtTimer > 0) b.hurtTimer -= dt;
    b.timer -= dt;

    if (b.phase === 'intro') {
      if (b.timer <= 0) {
        b.phase = 'patrol';
        b.timer = 2.6;
        say('Sir Red Herring guards Castle 1! Hit his glowing switch... NOT his foam spikes!', 3.6);
      }
    } else if (b.phase === 'patrol') {
      b.x += b.vx * dt;
      if (b.x < 180) { b.x = 180; b.vx = Math.abs(b.vx); }
      if (b.x > VW - 160) { b.x = VW - 160; b.vx = -Math.abs(b.vx); }
      b.facing = p.x < b.x ? -1 : 1;
      if (b.timer <= 0) {
        b.phase = 'windup';
        b.timer = 0.85;
      }
    } else if (b.phase === 'windup') {
      if (b.timer <= 0) {
        b.phase = 'slam';
        b.vy = -420;
        b.waveFired = false;
        b.timer = 1.2;
      }
    } else if (b.phase === 'slam') {
      b.vy += 1200 * dt;
      b.y += b.vy * dt;
      if (b.y >= b._baseY) {
        b.y = b._baseY;
        b.vy = 0;
        if (!b.waveFired) {
          b.waveFired = true;
          screenShake = 8;
          window.TLCAudio && window.TLCAudio.playSfx('bossHit');
          spawnParticles(b.x + b.w / 2, b.y + b.h, '#ffd166', 16, 170, -60);
          // Fire two fair slow arrows sideways on landing
          state.arrows.push({ x: b.x - 16, y: b.y + 62, w: 26, h: 7, vx: -250, vy: 0, dir: 'left', stuck: false, life: 3.4 });
          state.arrows.push({ x: b.x + b.w, y: b.y + 62, w: 26, h: 7, vx: 250, vy: 0, dir: 'right', stuck: false, life: 3.4 });
        }
        b.phase = 'patrol';
        b.timer = 2.4 + (b.hp * 0.25);
      }
    } else if (b.phase === 'stunned') {
      if (b.timer <= 0) {
        b.phase = 'patrol';
        b.timer = 2.2;
      }
    }

    // Stomp head weak spot OR collide with body
    const body = { x: b.x + 8, y: b.y + 18, w: b.w - 16, h: b.h - 20 };
    const head = { x: b.x + 12, y: b.y - 6, w: b.w - 24, h: 24 };
    if (rectsOverlap(p, head) && p.vy > 40) {
      p.vy = -520;
      damageBoss();
    } else if (b.phase !== 'stunned' && rectsOverlap(p, body)) {
      killPlayer('Crushed by Sir Red Herring!');
    }
  }

  function collectGem(gem) {
    gem.collected = true;
    window.TLCAudio && window.TLCAudio.playSfx('gem');
    spawnParticles(gem.x, gem.y, '#6ef2b4', 18, 150, -50);
    spawnParticles(gem.x, gem.y, '#ffffff', 10, 110);
    addFloatingText(gem.x, gem.y - 16, 'TRUTH GEM! +1 HINT', '#6ef2b4', 1.6);
    vibrate(25);
    if (hooks.onGem) hooks.onGem(castleDef.id, stageDef.stage);
  }

  // ==================== RENDERER ====================
  function render() {
    if (!ctx || !canvas || !state) return;
    const cw = canvas.width;
    const ch = canvas.height;

    ctx.save();
    // Deep castle twilight backdrop fill (covers full device screen beyond 16:9)
    ctx.fillStyle = '#0e0a17';
    ctx.fillRect(0, 0, cw, ch);

    // Uniform scale preserving crisp 960x540 aspect
    const scale = Math.min(cw / VW, ch / VH);
    const ox = Math.floor((cw - VW * scale) / 2);
    const oy = Math.floor((ch - VH * scale) / 2);
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Clip to logical stage
    ctx.beginPath();
    ctx.rect(0, 0, VW, VH);
    ctx.clip();

    // Screen shake
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }

    drawBackground();
    drawTorches();
    drawWindsAndGravity();
    drawPortals();
    drawSigns();
    drawLanternSecrets();
    drawFalseWalls();
    drawSolids();
    drawCrumble();
    drawFakeFloors();
    drawHudTricks();
    drawPlates();
    drawButtons();
    drawSettingsTricks();
    drawSprings();
    drawSpikes();
    drawDoors();
    drawMimics();
    drawKeys();
    drawGem();
    drawBoxes();
    drawShooters();
    drawArrows();
    drawGhosts();
    drawBoss();
    drawMirrorClones();
    drawPlayer();
    drawParticles();
    drawDarknessAndLanternGlow();
    drawFloatingTexts();

    // Flash overlay
    if (flashAlpha > 0.01) {
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, VW, VH);
      ctx.globalAlpha = 1;
    }

    // Subtle brightness adjustment from Settings
    const bm = state.brightnessMod;
    if (bm < 0.96) {
      ctx.fillStyle = 'rgba(8,6,18,' + Math.min(0.68, (1 - bm) * 0.95) + ')';
      ctx.fillRect(0, 0, VW, VH);
    } else if (bm > 1.05) {
      ctx.fillStyle = 'rgba(255,245,210,' + Math.min(0.28, (bm - 1) * 0.45) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.restore();
  }

  function drawBackground() {
    const theme = (stageDef && stageDef.theme) || 'adventure';
    const grad = ctx.createLinearGradient(0, 0, 0, VH);
    if (theme === 'arcane') {
      grad.addColorStop(0, '#120e24');
      grad.addColorStop(0.55, '#1d1638');
      grad.addColorStop(1, '#100b1d');
    } else if (theme === 'boss') {
      grad.addColorStop(0, '#1d0d1a');
      grad.addColorStop(0.55, '#2b1427');
      grad.addColorStop(1, '#140914');
    } else {
      grad.addColorStop(0, '#171128');
      grad.addColorStop(0.58, '#23193b');
      grad.addColorStop(1, '#120c1f');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VW, VH);

    // Subtle parallax brick pattern
    ctx.strokeStyle = 'rgba(255,240,210,0.032)';
    ctx.lineWidth = 1;
    for (let y = 0; y < VH; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VW, y);
      ctx.stroke();
      const offset = (y / 36) % 2 === 0 ? 0 : 36;
      for (let x = offset; x < VW; x += 72) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 36);
        ctx.stroke();
      }
    }

    // Distant gothic arches
    ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
    for (let x = 40; x < VW; x += 220) {
      ctx.beginPath();
      ctx.moveTo(x, VH);
      ctx.lineTo(x, 190);
      ctx.arc(x + 65, 190, 65, Math.PI, 0, false);
      ctx.lineTo(x + 130, VH);
      ctx.closePath();
      ctx.fill();
      // Faint moonlit stained window
      ctx.fillStyle = theme === 'boss' ? 'rgba(255,115,90,0.08)' : 'rgba(242,184,75,0.075)';
      ctx.beginPath();
      ctx.arc(x + 65, 185, 28, Math.PI, 0, false);
      ctx.lineTo(x + 93, 255);
      ctx.lineTo(x + 37, 255);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
    }

    // Drifting ambient motes
    for (const m of bgMotes) {
      ctx.fillStyle = m.gold ? 'rgba(255,212,120,0.22)' : 'rgba(180,165,255,0.18)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTorches() {
    for (const tc of state.torches) {
      const flick = Math.sin(globalTime * 11 + tc.x) * 2.5;
      // Bracket
      ctx.fillStyle = '#4a3c59';
      ctx.fillRect(tc.x - 3, tc.y, 6, 18);
      ctx.fillStyle = '#2d2338';
      ctx.fillRect(tc.x - 6, tc.y - 2, 12, 4);
      // Warm glow
      const rg = ctx.createRadialGradient(tc.x, tc.y - 6, 2, tc.x, tc.y - 6, 78 + flick * 3);
      rg.addColorStop(0, 'rgba(255,204,102,0.36)');
      rg.addColorStop(0.5, 'rgba(255,140,50,0.10)');
      rg.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(tc.x, tc.y - 6, 82, 0, Math.PI * 2);
      ctx.fill();
      // Flame
      ctx.fillStyle = '#ff8c2b';
      ctx.beginPath();
      ctx.ellipse(tc.x, tc.y - 8, 5, 9 + flick * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0a6';
      ctx.beginPath();
      ctx.ellipse(tc.x, tc.y - 6, 2.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSolids() {
    for (const s of state.solids) {
      if (!s.active) {
        // Subtle dotted ghost outline for toggled gates
        if (s.id) {
          ctx.strokeStyle = 'rgba(242,184,75,0.22)';
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
          ctx.setLineDash([]);
        }
        continue;
      }

      if (s.oneWay) {
        ctx.fillStyle = '#6c567b';
        ctx.fillRect(s.x, s.y, s.w, Math.min(12, s.h));
        ctx.fillStyle = '#a890b8';
        ctx.fillRect(s.x, s.y, s.w, 3);
        continue;
      }

      if (s.ice) {
        const ig = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
        ig.addColorStop(0, '#a8e6ff');
        ig.addColorStop(0.3, '#58b4de');
        ig.addColorStop(1, '#316a99');
        ctx.fillStyle = ig;
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(s.x + 2, s.y + 2, s.w - 4, 4);
        continue;
      }

      if (s.style === 'gate' || s.id) {
        ctx.fillStyle = '#4e394b';
        ctx.fillRect(s.x, s.y, s.w, s.h);
        ctx.strokeStyle = '#f2b84b';
        ctx.lineWidth = 2;
        ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
        // Gate bars
        ctx.fillStyle = '#2d1f2d';
        for (let bx = s.x + 6; bx < s.x + s.w - 4; bx += 10) {
          ctx.fillRect(bx, s.y + 4, 4, s.h - 8);
        }
        continue;
      }

      // Rich castle stone block
      const sg = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
      sg.addColorStop(0, '#4d4163');
      sg.addColorStop(1, '#2b223b');
      ctx.fillStyle = sg;
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Top highlight rim
      ctx.fillStyle = '#7b6b94';
      ctx.fillRect(s.x, s.y, s.w, 4);

      // Brick lines
      ctx.strokeStyle = 'rgba(18, 12, 28, 0.55)';
      ctx.lineWidth = 1.5;
      for (let by = s.y + 20; by < s.y + s.h; by += 20) {
        ctx.beginPath();
        ctx.moveTo(s.x, by);
        ctx.lineTo(s.x + s.w, by);
        ctx.stroke();
      }
      for (let bx = s.x + 40; bx < s.x + s.w; bx += 40) {
        ctx.beginPath();
        ctx.moveTo(bx, s.y);
        ctx.lineTo(bx, s.y + s.h);
        ctx.stroke();
      }
    }
  }

  function drawCrumble() {
    for (const c of state.crumble) {
      if (c.state === 'gone') {
        ctx.strokeStyle = 'rgba(190,175,210,0.22)';
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
        ctx.setLineDash([]);
        continue;
      }
      const ox = c.state === 'shaking' ? (Math.random() - 0.5) * 4 : 0;
      const oy = c.state === 'shaking' ? (Math.random() - 0.5) * 3 : 0;
      ctx.fillStyle = '#5c4b66';
      ctx.fillRect(c.x + ox, c.y + oy, c.w, c.h);
      ctx.fillStyle = '#8b7796';
      ctx.fillRect(c.x + ox, c.y + oy, c.w, 3);
      // Clear fair visual tell: jagged cracks!
      ctx.strokeStyle = '#1b1124';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x + ox + c.w * 0.25, c.y + oy);
      ctx.lineTo(c.x + ox + c.w * 0.42, c.y + oy + c.h * 0.52);
      ctx.lineTo(c.x + ox + c.w * 0.36, c.y + oy + c.h);
      ctx.moveTo(c.x + ox + c.w * 0.68, c.y + oy);
      ctx.lineTo(c.x + ox + c.w * 0.58, c.y + oy + c.h * 0.6);
      ctx.lineTo(c.x + ox + c.w * 0.74, c.y + oy + c.h);
      ctx.stroke();
    }
  }

  function drawFakeFloors() {
    for (const f of state.fakeFloors) {
      if (f.dropped) continue;
      ctx.fillStyle = '#473a5c';
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.fillStyle = '#73618f';
      ctx.fillRect(f.x, f.y, f.w, 4);
      // Subtle seam/shimmer tell
      const shimmer = 0.25 + 0.25 * Math.sin(globalTime * 4);
      ctx.strokeStyle = 'rgba(255,210,130,' + shimmer + ')';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.strokeRect(f.x + 2, f.y + 2, f.w - 4, f.h - 4);
      ctx.setLineDash([]);
    }
  }

  function drawFalseWalls() {
    for (const fw of state.falseWalls) {
      ctx.save();
      ctx.globalAlpha = fw.alpha;
      ctx.fillStyle = '#483b5d';
      ctx.fillRect(fw.x, fw.y, fw.w, fw.h);
      ctx.fillStyle = '#73618d';
      ctx.fillRect(fw.x, fw.y, fw.w, 4);
      // Fair visual tell: subtle golden shimmer pulse & diagonal crack
      const pulse = 0.14 + 0.18 * Math.sin(globalTime * 4.5 + fw.x * 0.05);
      ctx.fillStyle = 'rgba(255,220,130,' + pulse + ')';
      ctx.fillRect(fw.x, fw.y, fw.w, fw.h);
      ctx.strokeStyle = 'rgba(255,225,150,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fw.x + fw.w * 0.3, fw.y + 10);
      ctx.lineTo(fw.x + fw.w * 0.55, fw.y + fw.h * 0.5);
      ctx.lineTo(fw.x + fw.w * 0.4, fw.y + fw.h - 10);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawLanternSecrets() {
    const on = state.player.lanternOn;
    for (const ls of state.lanternSecrets) {
      const solid = (ls.kind === 'solidWhenOff' && !on) || (ls.kind === 'solidWhenOn' && on);
      if (ls.kind === 'solidWhenOff' || ls.kind === 'solidWhenOn') {
        if (solid) {
          ctx.fillStyle = ls.kind === 'solidWhenOff' ? 'rgba(130, 210, 255, 0.72)' : 'rgba(255, 210, 95, 0.78)';
          ctx.fillRect(ls.x, ls.y, ls.w, ls.h);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(ls.x + 1, ls.y + 1, ls.w - 2, ls.h - 2);
        } else {
          ctx.strokeStyle = ls.kind === 'solidWhenOff' ? 'rgba(130,210,255,0.34)' : 'rgba(255,210,95,0.34)';
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(ls.x + 1, ls.y + 1, ls.w - 2, ls.h - 2);
          ctx.setLineDash([]);
        }
      } else if (ls.kind === 'runeWhenOff' && !on) {
        ctx.fillStyle = '#6ef2b4';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ls.label || 'SECRET!', ls.x + ls.w / 2, ls.y + ls.h / 2 + 5);
      } else if (ls.kind === 'spikeWhenOff') {
        ctx.fillStyle = on ? 'rgba(255,100,120,0.22)' : '#ff556d';
        drawSpikeRow(ls.x, ls.y, ls.w, ls.h, 'up', false);
      }
    }
  }

  function drawHudTricks() {
    for (const ht of state.hudTricks) {
      if (!ht.active) continue;
      ctx.fillStyle = '#2d2140';
      ctx.fillRect(ht.x, ht.y, ht.w, ht.h);
      ctx.strokeStyle = '#f2b84b';
      ctx.lineWidth = 2;
      ctx.strokeRect(ht.x + 1, ht.y + 1, ht.w - 2, ht.h - 2);
      ctx.fillStyle = '#ffe5a3';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ht.text || 'STAGE HUD', ht.x + ht.w / 2, ht.y + ht.h / 2 + 5);
    }
  }

  function drawWindsAndGravity() {
    for (const wz of state.winds) {
      ctx.fillStyle = 'rgba(130,220,255,0.08)';
      ctx.fillRect(wz.x, wz.y, wz.w, wz.h);
      ctx.strokeStyle = 'rgba(180,235,255,0.35)';
      ctx.lineWidth = 1.5;
      const dirX = Math.sign(wz.fx || 0);
      const dirY = Math.sign(wz.fy || 0);
      for (let i = 0; i < 6; i++) {
        const px = wz.x + (((globalTime * 140 * (dirX || 0.2) + i * 37) % wz.w) + wz.w) % wz.w;
        const py = wz.y + (((globalTime * 90 * (dirY || 0.1) + i * 43) % wz.h) + wz.h) % wz.h;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + (dirX * 22 || 0), py + (dirY * 18 || 0));
        ctx.stroke();
      }
    }
    for (const gz of state.gravityZones) {
      ctx.fillStyle = gz.dir < 0 ? 'rgba(180,115,255,0.12)' : 'rgba(115,220,180,0.1)';
      ctx.fillRect(gz.x, gz.y, gz.w, gz.h);
      ctx.fillStyle = gz.dir < 0 ? 'rgba(215,165,255,0.5)' : 'rgba(140,245,200,0.5)';
      ctx.font = 'bold 18px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(gz.dir < 0 ? '▲' : '▼', gz.x + gz.w / 2, gz.y + gz.h / 2 + 6);
    }
  }

  function drawPortals() {
    for (const pt of state.portals) {
      const col = pt.color || '#a78bfa';
      const cx = pt.x + pt.w / 2;
      const cy = pt.y + pt.h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(globalTime * 2.5);
      const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      rg.addColorStop(0, '#ffffff');
      rg.addColorStop(0.45, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSigns() {
    for (const sg of state.signs) {
      ctx.fillStyle = '#5c3c28';
      ctx.fillRect(sg.x - 3, sg.y - 4, 6, 26);
      ctx.fillStyle = sg.lying ? '#7c4c34' : '#6c4932';
      ctx.fillRect(sg.x - 16, sg.y - 20, 32, 18);
      ctx.strokeStyle = '#3b2416';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sg.x - 16, sg.y - 20, 32, 18);
      ctx.fillStyle = '#f8e6c1';
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(sg.label || '!', sg.x, sg.y - 7);
    }
  }

  function drawPlates() {
    for (const pl of state.plates) {
      const h = pl.pressed ? 4 : 8;
      ctx.fillStyle = '#332742';
      ctx.fillRect(pl.x - 2, pl.y + pl.h - 4, pl.w + 4, 5);
      ctx.fillStyle = pl.color || (pl.pressed ? '#6ef2b4' : '#f2b84b');
      ctx.fillRect(pl.x, pl.y + pl.h - h, pl.w, h);
    }
  }

  function drawButtons() {
    for (const b of state.buttons) {
      const ox = b._shake > 0 ? (Math.random() - 0.5) * 4 : 0;
      ctx.fillStyle = '#2d2238';
      ctx.fillRect(b.x + ox - 2, b.y - 2, b.w + 4, b.h + 4);
      // Fair subtle tell: decoy buttons look slightly tilted/matte salmon-orange
      if (b.decoy) {
        ctx.save();
        ctx.translate(b.x + b.w / 2 + ox, b.y + b.h / 2);
        ctx.rotate(0.08);
        ctx.fillStyle = b.color || '#e07a5f';
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      } else {
        ctx.fillStyle = b.pressed ? '#4ad69a' : (b.color || '#ff5e73');
        ctx.fillRect(b.x + ox, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(b.x + ox + 3, b.y + 3, b.w - 6, 4);
      }
      if (b.label) {
        ctx.fillStyle = '#ffeec2';
        ctx.font = 'bold 10px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w / 2, b.y - 5);
      }
    }
  }

  function drawSettingsTricks() {
    for (const st of state.settingsTricks) {
      if (st.kind === 'missingGear') {
        const cx = st.x + (st.w || 40) / 2;
        const cy = st.y + (st.h || 40) / 2;
        ctx.strokeStyle = gearPlaced ? '#6ef2b4' : (gearBorrowed ? '#ffd166' : 'rgba(255,209,102,0.75)');
        ctx.lineWidth = 2.5;
        ctx.setLineDash(gearPlaced ? [] : [4, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = gearPlaced ? '#ffd166' : 'rgba(255,209,102,0.35)';
        ctx.font = 'bold 20px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('⚙', cx, cy + 7);
      } else if (st.kind === 'muteGuard') {
        const w = st.w || 44, h = st.h || 56;
        ctx.fillStyle = st.sleeping ? '#4b556b' : '#b83b5e';
        ctx.fillRect(st.x, st.y, w, h);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(st.x + 6, st.y + 10, w - 12, 10);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 12px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(st.sleeping ? 'Zzz' : '!', st.x + w / 2, st.y - 6);
      }
    }
  }

  function drawSprings() {
    for (const sp of state.springs) {
      const sq = sp._compress * 6;
      ctx.fillStyle = sp.decoy ? '#8ecae6' : '#2ec4b6';
      ctx.fillRect(sp.x, sp.y + sq, sp.w, sp.h - sq);
      ctx.fillStyle = sp.decoy ? '#d4f1f9' : '#cbf3f0';
      ctx.fillRect(sp.x - 2, sp.y + sq, sp.w + 4, 5);
    }
  }

  function drawSpikeRow(x, y, w, h, dir, decoy, wobble) {
    const count = Math.max(1, Math.round(w / 16));
    const sw = w / count;
    for (let i = 0; i < count; i++) {
      const ox = decoy ? Math.sin(wobble + i * 0.9) * 1.8 : 0;
      const sx = x + i * sw + ox;
      ctx.beginPath();
      if (dir === 'down') {
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + sw / 2, y + h);
        ctx.lineTo(sx + sw, y);
      } else {
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + sw / 2, y);
        ctx.lineTo(sx + sw, y + h);
      }
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawSpikes() {
    for (const sp of state.spikes) {
      if (!sp.active || sp._dropped) continue;
      // Fair visual tell: foam decoy spikes wobble slightly & have softer matte steel-mint tint!
      if (sp.decoy) {
        ctx.fillStyle = '#9db3a8';
        drawSpikeRow(sp.x, sp.y, sp.w, sp.h, sp.dir || 'up', true, sp._wobble);
      } else {
        ctx.fillStyle = '#d9d4e3';
        drawSpikeRow(sp.x, sp.y, sp.w, sp.h, sp.dir || 'up', false, 0);
        // Subtle lethal glint tip
        ctx.fillStyle = '#ff6b81';
        const count = Math.max(1, Math.round(sp.w / 16));
        const sw = sp.w / count;
        for (let i = 0; i < count; i++) {
          ctx.fillRect(sp.x + i * sw + sw / 2 - 1, (sp.dir === 'down' ? sp.y + sp.h - 4 : sp.y + 1), 2, 3);
        }
      }
    }
  }

  function drawDoors() {
    for (const d of state.doors) {
      if (d.hidden) continue;
      // Stone archway
      ctx.fillStyle = d.decoy ? '#5c4b6e' : '#3d2f52';
      ctx.beginPath();
      ctx.roundRect(d.x - 4, d.y - 4, d.w + 8, d.h + 4, [24, 24, 0, 0]);
      ctx.fill();

      // Door interior
      if (d.decoy) {
        // Subtle tell: painted-on slightly crooked flat brush sheen
        ctx.fillStyle = '#5e3c4c';
        ctx.beginPath();
        ctx.roundRect(d.x, d.y, d.w, d.h, [20, 20, 0, 0]);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,140,150,0.18)';
        ctx.fillRect(d.x + 8, d.y + 20, d.w - 16, 4);
        ctx.fillStyle = '#997a89';
        ctx.font = 'bold 10px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('EXIT?', d.x + d.w / 2, d.y + d.h / 2);
      } else if (d.locked) {
        ctx.fillStyle = '#2b2038';
        ctx.beginPath();
        ctx.roundRect(d.x, d.y, d.w, d.h, [20, 20, 0, 0]);
        ctx.fill();
        ctx.strokeStyle = '#d4a348';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Padlock
        ctx.fillStyle = '#f2b84b';
        ctx.fillRect(d.x + d.w / 2 - 8, d.y + d.h / 2 - 2, 16, 13);
        ctx.strokeStyle = '#f2b84b';
        ctx.beginPath();
        ctx.arc(d.x + d.w / 2, d.y + d.h / 2 - 2, 5, Math.PI, 0);
        ctx.stroke();
      } else {
        // Warm golden glowing open exit!
        const dg = ctx.createLinearGradient(d.x, d.y, d.x, d.y + d.h);
        dg.addColorStop(0, '#fff3b0');
        dg.addColorStop(0.5, '#f2b84b');
        dg.addColorStop(1, '#c97926');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.roundRect(d.x, d.y, d.w, d.h, [20, 20, 0, 0]);
        ctx.fill();
        // Soft bloom
        const bg = ctx.createRadialGradient(d.x + d.w / 2, d.y + d.h / 2, 8, d.x + d.w / 2, d.y + d.h / 2, 56);
        bg.addColorStop(0, 'rgba(255,220,120,0.42)');
        bg.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(d.x + d.w / 2, d.y + d.h / 2, 56, 0, Math.PI * 2);
        ctx.fill();
      }
      if (d.label) {
        ctx.fillStyle = '#ffe5a3';
        ctx.font = 'bold 11px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, d.x + d.w / 2, d.y - 10);
      }
    }
  }

  function drawMimics() {
    for (const m of state.mimics) {
      const breathe = m.mimic ? Math.sin(m._phase) * 1.6 : 0;
      ctx.fillStyle = '#6f4518';
      ctx.fillRect(m.x, m.y + 8 - breathe, 36, 22 + breathe);
      ctx.fillStyle = '#9c6626';
      ctx.fillRect(m.x - 1, m.y + (m.opened ? -6 : 0) - breathe, 38, 12);
      ctx.fillStyle = '#f2b84b';
      ctx.fillRect(m.x + 14, m.y + 9 - breathe, 8, 8);
      // Fair visual tell for mimic: subtle peeking teeth glint!
      if (m.mimic && Math.sin(m._phase) > 0.35) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(m.x + 6, m.y + 10 - breathe, 4, 4);
        ctx.fillRect(m.x + 26, m.y + 10 - breathe, 4, 4);
      }
    }
  }

  function drawKeys() {
    for (const k of state.keys) {
      if (k.collected) continue;
      const by = k.y + Math.sin(k._phase) * 5;
      ctx.fillStyle = k.decoy ? '#e39ec1' : '#ffd166';
      ctx.beginPath();
      ctx.arc(k.x - 6, by, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(k.x, by - 2, 16, 4);
      ctx.fillRect(k.x + 10, by + 2, 3, 5);
      ctx.fillRect(k.x + 14, by + 2, 3, 4);
      ctx.fillStyle = '#1b142c';
      ctx.beginPath();
      ctx.arc(k.x - 6, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGem() {
    const g = state.gem;
    if (!g || g.collected) return;
    const by = g.y + Math.sin(g._phase) * 5;
    // Glow
    const rg = ctx.createRadialGradient(g.x, by, 2, g.x, by, 24);
    rg.addColorStop(0, 'rgba(110,242,180,0.65)');
    rg.addColorStop(1, 'rgba(110,242,180,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(g.x, by, 24, 0, Math.PI * 2);
    ctx.fill();
    // Faceted emerald diamond
    ctx.fillStyle = '#4ad69a';
    ctx.beginPath();
    ctx.moveTo(g.x, by - 12);
    ctx.lineTo(g.x + 10, by);
    ctx.lineTo(g.x, by + 12);
    ctx.lineTo(g.x - 10, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c8ffea';
    ctx.beginPath();
    ctx.moveTo(g.x, by - 9);
    ctx.lineTo(g.x + 4, by - 2);
    ctx.lineTo(g.x, by + 1);
    ctx.lineTo(g.x - 4, by - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawBoxes() {
    for (const bx of state.boxes) {
      ctx.fillStyle = bx.metal ? '#5c6a7a' : '#85583a';
      ctx.fillRect(bx.x, bx.y, bx.w, bx.h);
      ctx.strokeStyle = bx.metal ? '#a9c1d9' : '#4a2e1d';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx.x + 1.5, bx.y + 1.5, bx.w - 3, bx.h - 3);
      // Cross brace
      ctx.beginPath();
      ctx.moveTo(bx.x + 4, bx.y + 4);
      ctx.lineTo(bx.x + bx.w - 4, bx.y + bx.h - 4);
      ctx.moveTo(bx.x + bx.w - 4, bx.y + 4);
      ctx.lineTo(bx.x + 4, bx.y + bx.h - 4);
      ctx.stroke();
    }
  }

  function drawShooters() {
    for (const sh of state.shooters) {
      const rec = sh.recoil * 12;
      ctx.fillStyle = '#3c324a';
      ctx.fillRect(sh.x - 4, sh.y - 4, 28, 28);
      // Arrow slit tell!
      ctx.fillStyle = sh.decoy ? '#6b7d75' : '#0f0917';
      ctx.fillRect(sh.x + 3 + (sh.dir === 'left' ? rec : -rec), sh.y + 6, 14, 8);
      ctx.fillStyle = sh.active ? (sh.decoy ? '#95d5b2' : '#ff6b6b') : '#555';
      ctx.beginPath();
      ctx.arc(sh.x + 10, sh.y + 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawArrows() {
    for (const a of state.arrows) {
      ctx.save();
      ctx.fillStyle = '#c89b6e';
      ctx.fillRect(a.x, a.y, a.w, a.h);
      ctx.fillStyle = '#f1f1f1';
      if (a.dir === 'left') ctx.fillRect(a.x, a.y - 2, 6, a.h + 4);
      else if (a.dir === 'right') ctx.fillRect(a.x + a.w - 6, a.y - 2, 6, a.h + 4);
      else if (a.dir === 'down') ctx.fillRect(a.x - 2, a.y + a.h - 6, a.w + 4, 6);
      else ctx.fillRect(a.x - 2, a.y, a.w + 4, 6);
      ctx.restore();
    }
  }

  function drawGhosts() {
    for (const g of state.ghosts) {
      if (!g.active) continue;
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.globalAlpha = g.shy ? 0.6 : 0.88;
      // Soft halo
      const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      rg.addColorStop(0, g.friendly ? 'rgba(114,239,221,0.45)' : 'rgba(200,190,255,0.4)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      // Sheet body
      ctx.fillStyle = g.friendly ? '#aef7ec' : (g.shy ? '#c8c2e0' : '#f2edff');
      ctx.beginPath();
      ctx.arc(0, -4, 15, Math.PI, 0);
      ctx.lineTo(15, 14);
      ctx.lineTo(8, 10);
      ctx.lineTo(0, 15);
      ctx.lineTo(-8, 10);
      ctx.lineTo(-15, 14);
      ctx.closePath();
      ctx.fill();

      // Eyes (tell: shy ghost blushes & covers/closes eyes!)
      if (g.shy) {
        ctx.fillStyle = '#ff99ac';
        ctx.fillRect(-10, -2, 5, 3);
        ctx.fillRect(5, -2, 5, 3);
        ctx.strokeStyle = '#362c4a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, -6); ctx.lineTo(-2, -6);
        ctx.moveTo(2, -6); ctx.lineTo(7, -6);
        ctx.stroke();
      } else {
        ctx.fillStyle = g.friendly ? '#1b4332' : '#2a1a40';
        ctx.beginPath();
        ctx.arc(-5, -5, 3, 0, Math.PI * 2);
        ctx.arc(5, -5, 3, 0, Math.PI * 2);
        ctx.fill();
        if (g.friendly) {
          ctx.strokeStyle = '#1b4332';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, -1, 5, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawBoss() {
    const b = state.boss;
    if (!b || b.phase === 'defeated') return;
    ctx.save();
    if (b.hurtTimer > 0 && Math.floor(b.hurtTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    // Big stone golem knight body
    ctx.fillStyle = '#4e425e';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y + 10, b.w, b.h - 10, 14);
    ctx.fill();
    ctx.strokeStyle = b.phase === 'stunned' ? '#6ef2b4' : '#f2b84b';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Glowing golden crown weak spot
    ctx.fillStyle = b.phase === 'stunned' ? '#6ef2b4' : '#ffd166';
    ctx.beginPath();
    ctx.moveTo(b.x + 16, b.y + 12);
    ctx.lineTo(b.x + 22, b.y - 10);
    ctx.lineTo(b.x + 34, b.y + 4);
    ctx.lineTo(b.x + 42, b.y - 14);
    ctx.lineTo(b.x + 50, b.y + 4);
    ctx.lineTo(b.x + 62, b.y - 10);
    ctx.lineTo(b.x + 68, b.y + 12);
    ctx.closePath();
    ctx.fill();
    // Eyes
    ctx.fillStyle = b.phase === 'windup' ? '#ff4d6d' : '#ffe599';
    ctx.fillRect(b.x + 20, b.y + 30, 14, 10);
    ctx.fillRect(b.x + 50, b.y + 30, 14, 10);
    // HP bar above boss
    ctx.fillStyle = '#1b1328';
    ctx.fillRect(b.x + 6, b.y - 26, b.w - 12, 8);
    ctx.fillStyle = '#ff5e73';
    ctx.fillRect(b.x + 8, b.y - 24, (b.w - 16) * (b.hp / b.maxHp), 4);
    ctx.restore();
  }

  function drawMirrorClones() {
    for (const mc of state.mirrorClones) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      drawExplorerShape(mc.x, mc.y, mc.w, mc.h, mc.facing, 1, 1, false, true);
      ctx.restore();
    }
  }

  function drawExplorerShape(x, y, w, h, facing, scaleX, scaleY, lanternOn, isClone) {
    ctx.save();
    ctx.translate(x + w / 2, y + h);
    ctx.scale(scaleX * (isClone ? 1 : 1), scaleY * state.gravityDir);
    if (state.gravityDir < 0) ctx.translate(0, -h);

    // Cloak sway
    const sway = Math.sin(state.player.runCycle) * (Math.abs(state.player.vx) > 20 ? 3 : 0.6);
    ctx.fillStyle = isClone ? '#5cc8ff' : '#2f2442';
    ctx.beginPath();
    ctx.moveTo(-11, -2);
    ctx.lineTo(-14 - facing * sway, -12);
    ctx.lineTo(-10, -28);
    ctx.lineTo(10, -28);
    ctx.lineTo(12, -4);
    ctx.closePath();
    ctx.fill();

    // Hood
    ctx.fillStyle = isClone ? '#8ee3ff' : '#3c2e54';
    ctx.beginPath();
    ctx.arc(0, -26, 11.5, Math.PI, 0);
    ctx.lineTo(11, -18);
    ctx.lineTo(-11, -18);
    ctx.closePath();
    ctx.fill();

    // Dark face recess
    ctx.fillStyle = '#0d0914';
    ctx.beginPath();
    ctx.ellipse(facing * 2.5, -23, 6.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive glowing eyes
    ctx.fillStyle = isClone ? '#b5f5ff' : '#ffd166';
    ctx.beginPath();
    ctx.arc(facing * 4 - 2, -23, 1.9, 0, Math.PI * 2);
    ctx.arc(facing * 4 + 3.5, -23, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#1b1426';
    const step = Math.sin(state.player.runCycle) * (Math.abs(state.player.vx) > 20 ? 4 : 0);
    ctx.fillRect(-7 + step, -4, 6, 5);
    ctx.fillRect(2 - step, -4, 6, 5);

    // Held Lantern!
    const lx = facing * 14;
    const ly = -16 + Math.sin(globalTime * 4) * 1.3;
    ctx.strokeStyle = '#c89b6e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(facing * 8, -19);
    ctx.lineTo(lx, ly - 5);
    ctx.stroke();

    ctx.fillStyle = lanternOn ? '#ffd166' : '#584e69';
    ctx.fillRect(lx - 4, ly - 4, 8, 10);
    ctx.strokeStyle = '#2b2038';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lx - 4, ly - 4, 8, 10);
    if (lanternOn) {
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(lx, ly + 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawPlayer() {
    const p = state.player;
    if (p.dead) return;
    if (p.invuln > 0 && Math.floor(globalTime * 20) % 2 === 0) return;
    drawExplorerShape(p.x, p.y, p.w, p.h, p.facing, p.scaleX, p.scaleY, p.lanternOn, false);
  }

  function drawDarknessAndLanternGlow() {
    const p = state.player;
    const lx = p.x + p.w / 2 + p.facing * 14;
    const ly = p.y + p.h / 2;

    if (p.lanternOn) {
      const r = 135;
      const rg = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
      rg.addColorStop(0, 'rgba(255,214,120,0.34)');
      rg.addColorStop(0.55, 'rgba(255,175,70,0.10)');
      rg.addColorStop(1, 'rgba(255,175,70,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Room darkness veil (stronger in arcane/dark stages)
    if (state.darkness > 0.16 || !p.lanternOn) {
      const dAlpha = p.lanternOn ? state.darkness : Math.min(0.76, state.darkness + 0.45);
      const rad = p.lanternOn ? 185 : 70;
      const vg = ctx.createRadialGradient(lx, ly, rad * 0.28, lx, ly, rad);
      vg.addColorStop(0, 'rgba(8,5,16,0)');
      vg.addColorStop(1, 'rgba(8,5,16,' + dAlpha + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VW, VH);
    }
  }

  function drawParticles() {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloatingTexts() {
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(10,6,20,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    if (!running) return;
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    update(dt);
    render();

    rafId = requestAnimationFrame(loop);
  }

  return {
    VW,
    VH,
    TILE,
    PHYS,
    init,
    resize,
    loadStage,
    restartStage,
    start,
    stop,
    setPaused,
    applySettings,
    borrowSettingsGear,
    say,
    isGearBorrowed: () => gearBorrowed,
    isGearPlaced: () => gearPlaced
  };
})();
