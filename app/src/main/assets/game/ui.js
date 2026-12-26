/**
 * The Lying Castle — UI Controller
 * Manages Login/Superaccess, 10-Castle World Map, 36-Stage Select,
 * 4-Tier Progressive Hint Modal, Interactive Lying Settings Menu,
 * Touch Control auto-hide, and Android TV/Gamepad D-Pad Navigation.
 */
window.TLCUI = (function () {
  const $ = (id) => document.getElementById(id);

  let currentScreen = 'login';
  let activeCastleId = 1;
  let activeStageNum = 1;
  let narratorTimeout = null;
  let toastTimeout = null;
  let resetConfirm = false;
  let missingGearState = { needed: false, borrowed: false, placed: false };
  let activeModal = null; // null | 'hint' | 'settings' | 'clear'
  let focusIndex = 0;

  const CLEAR_QUIPS = [
    'Lucky guess. The next room won’t be so polite.',
    'Fine, you spotted my lie. Don’t let it go to your head.',
    'Well played, tiny lantern person. Keep moving!',
    'My trap architect is getting fired for that one.',
    'Impressive! I barely got to laugh at you.'
  ];

  function getCastles() {
    return (window.TLC_CASTLES || []).filter(Boolean);
  }

  function getCastle(id) {
    return getCastles().find(c => c.id === id);
  }

  function showScreen(name) {
    currentScreen = name;
    closeModals();
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const el = $('screen-' + name);
    if (el) el.classList.add('active');

    if (name === 'game') {
      window.TLCEngine.setPaused(false);
      window.TLCEngine.resize();
      updateTouchVisibility();
    } else {
      window.TLCEngine.setPaused(true);
      if (window.TLCAudio) window.TLCAudio.playMusic('title');
    }

    if (name === 'map') renderWorldMap();
    if (name === 'stages') renderStageGrid(activeCastleId);
    refreshFocusables();
  }

  function closeModals() {
    activeModal = null;
    $('modal-hint').classList.add('hidden');
    $('modal-settings').classList.add('hidden');
    $('modal-clear').classList.add('hidden');
    if ($('modal-fakedeath')) $('modal-fakedeath').classList.add('hidden');
    resetConfirm = false;
    $('btn-settings-reset').textContent = 'Reset Save';
    if (currentScreen === 'game') {
      window.TLCEngine.setPaused(false);
    }
    refreshFocusables();
  }

  function showToast(msg, dur = 2600) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => t.classList.add('hidden'), dur);
  }

  function showNarrator(text, dur = 3.8) {
    const b = $('narrator-banner');
    $('narrator-text').textContent = text;
    b.classList.remove('hidden');
    clearTimeout(narratorTimeout);
    narratorTimeout = setTimeout(() => b.classList.add('hidden'), dur * 1000);
  }

  function updateTouchVisibility() {
    const tc = $('touch-controls');
    const mode = window.TLCStorage.getState().settings.touchControls || 'auto';
    const hideForDevice = window.TLCInput.isTV() || window.TLCInput.hasGamepad();
    const shouldShow = mode === 'on' || (mode === 'auto' && !hideForDevice);
    tc.style.display = shouldShow ? 'flex' : 'none';
  }

  // ==================== AUTH ====================
  function updateAuthBadges() {
    const st = window.TLCStorage.getState();
    const superOn = window.TLCStorage.isSuperaccess();
    $('map-crown-badge').classList.toggle('hidden', !superOn);
    $('stages-crown-badge').classList.toggle('hidden', !superOn);
    $('map-user-pill').textContent = st.auth.username || 'Guest';
    $('superaccess-panel').classList.toggle('hidden', !superOn);
  }

  // ==================== WORLD MAP ====================
  function renderWorldMap() {
    updateAuthBadges();
    const castles = getCastles();
    const grid = $('castle-grid');
    grid.innerHTML = '';

    $('map-gem-total').textContent = '💎 ' + window.TLCStorage.countTotalGems() + ' / 36';

    for (const c of castles) {
      const card = document.createElement('button');
      card.className = 'castle-card tv-focus ' + (c.available ? 'available' : 'coming-next');
      const cleared = window.TLCStorage.countCompletedInCastle(c.id);
      const gems = window.TLCStorage.countGemsInCastle(c.id);
      card.innerHTML = `
        <div class="castle-meta">
          <span>CASTLE ${c.id} • ${c.stageRange}</span>
          ${c.available ? '<span class="play-badge">PLAY</span>' : '<span class="coming-badge">LOCKED / NEXT</span>'}
        </div>
        <div class="castle-icon">${c.icon}</div>
        <div class="castle-name">${c.name}</div>
        <div class="castle-sub">${c.subtitle}</div>
        <div class="castle-stats">
          <span>✓ ${cleared}/${c.totalStages}</span>
          <span>💎 ${gems}/${c.totalStages}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        window.TLCAudio.unlock();
        window.TLCAudio.playSfx('uiClick');
        if (!c.available) {
          showToast('Castle ' + c.id + ' ("' + c.name + '") is coming next!');
          return;
        }
        activeCastleId = c.id;
        showScreen('stages');
      });
      grid.appendChild(card);
    }
  }

  // ==================== STAGE GRID ====================
  function renderStageGrid(castleId) {
    updateAuthBadges();
    const c = getCastle(castleId);
    if (!c) return;
    $('stages-title').textContent = 'Castle ' + c.id + ': ' + c.name;
    $('stages-gem-pill').textContent = '💎 ' + window.TLCStorage.countGemsInCastle(c.id) + ' / ' + c.totalStages;
    const credits = window.TLCStorage.getHintCredits(c.id);
    $('stages-hint-pill').textContent = '💡 ' + (credits === Infinity ? '∞' : credits);

    const grid = $('stage-grid');
    grid.innerHTML = '';

    for (let i = 1; i <= c.totalStages; i++) {
      const def = c.stages[i - 1];
      const unlocked = window.TLCStorage.isStageUnlocked(c.id, i);
      const cleared = window.TLCStorage.isStageCompleted(c.id, i);
      const hasGem = window.TLCStorage.hasGem(c.id, i);
      const isBoss = Boolean(def && def.boss);

      const tile = document.createElement('button');
      tile.className = 'stage-tile tv-focus ' +
        (isBoss ? 'boss ' : '') +
        (cleared ? 'cleared ' : unlocked ? 'unlocked ' : 'locked');

      const badges = (cleared ? '✓ ' : '') + (hasGem ? '💎' : isBoss ? '👑' : !unlocked ? '🔒' : '');
      tile.innerHTML = `
        <span class="st-num">${i}</span>
        <span class="st-badges">${badges}</span>
      `;
      tile.addEventListener('click', () => {
        window.TLCAudio.unlock();
        window.TLCAudio.playSfx('uiClick');
        if (!def) {
          showToast('Stage not yet built.');
          return;
        }
        if (!unlocked) {
          showToast('Clear the previous stage to unlock Stage ' + i + '!');
          return;
        }
        launchStage(c.id, i);
      });
      grid.appendChild(tile);
    }
  }

  function launchStage(castleId, stageNum) {
    const c = getCastle(castleId);
    if (!c || !c.stages[stageNum - 1]) return;
    activeCastleId = castleId;
    activeStageNum = stageNum;
    const def = c.stages[stageNum - 1];

    window.TLCStorage.getState().progress.lastCastle = castleId;
    window.TLCStorage.getState().progress.lastStage = stageNum;
    window.TLCStorage.save();

    showScreen('game');
    $('toast').classList.add('hidden');
    clearTimeout(toastTimeout);
    window.TLCEngine.loadStage(c, def);
    updateHud(def, 0, window.TLCStorage.hasGem(castleId, stageNum));
  }

  function updateHud(def, deaths, hasGem) {
    $('hud-stage-num').textContent = activeCastleId + '-' + def.stage;
    $('hud-stage-title').textContent = def.title;
    $('hud-deaths').textContent = '💀 ' + deaths;
    const gemEl = $('hud-gem');
    gemEl.textContent = hasGem ? '💎' : '◇';
    gemEl.classList.toggle('found', Boolean(hasGem));

    const credits = window.TLCStorage.getHintCredits(activeCastleId);
    $('hud-hint-count').textContent = credits === Infinity ? '∞' : credits;
  }

  // ==================== 4-TIER HINT MODAL ====================
  function openHints() {
    if (currentScreen !== 'game') return;
    const c = getCastle(activeCastleId);
    const def = c && c.stages[activeStageNum - 1];
    if (!def) return;

    activeModal = 'hint';
    window.TLCEngine.setPaused(true);
    window.TLCAudio.playSfx('hint');

    const superOn = window.TLCStorage.isSuperaccess();
    const savedTier = window.TLCStorage.getStageHintTier(activeCastleId, activeStageNum);
    // Superaccess immediately unlocks all 4 tiers including Skip Stage!
    const unlockedTier = superOn ? 4 : Math.max(1, savedTier);
    if (!superOn && savedTier === 0) {
      // Automatically show Hint 1 if player taps Hint? Wait: check credit rules!
      // Guest gets 3 free hints per Castle — consuming 1 unlocks next tier cleanly.
    }
    renderHintModal(def, superOn ? 4 : savedTier);
    $('modal-hint').classList.remove('hidden');
    refreshFocusables();
  }

  function renderHintModal(def, unlockedTier) {
    const superOn = window.TLCStorage.isSuperaccess();
    const credits = window.TLCStorage.getHintCredits(activeCastleId);
    $('hint-modal-title').textContent = 'Stage ' + activeCastleId + '-' + def.stage + ': ' + def.title;
    $('hint-credit-badge').textContent = '💡 ' + (credits === Infinity ? '∞ Unlimited' : credits + ' left');

    const container = $('hint-tiers');
    container.innerHTML = '';
    const labels = [
      'HINT 1 — VISUAL TELL',
      'HINT 2 — TRAP / MECHANIC',
      'HINT 3 — STEP-BY-STEP SOLUTION',
      'HINT 4 — FINAL ESCAPE'
    ];

    for (let i = 0; i < 4; i++) {
      const shown = superOn || (i + 1) <= unlockedTier;
      const div = document.createElement('div');
      div.className = 'hint-tier ' + (shown ? 'unlocked' : '');
      const text = shown
        ? (def.hints && def.hints[i] ? def.hints[i] : 'Skip & Go to Next Stage')
        : 'Locked — tap "Reveal Next Hint" below.';
      div.innerHTML = `
        <div class="hint-tier-label">${labels[i]}</div>
        <div>${text}</div>
      `;
      container.appendChild(div);
    }

    const nextBtn = $('btn-hint-next-tier');
    const skipBtn = $('btn-hint-skip');
    if (superOn || unlockedTier >= 4) {
      nextBtn.classList.add('hidden');
      skipBtn.classList.remove('hidden');
    } else {
      nextBtn.classList.remove('hidden');
      skipBtn.classList.add('hidden');
      nextBtn.textContent = unlockedTier === 3 ? 'Unlock Skip Stage (1 💡)' : 'Reveal Hint ' + (unlockedTier + 1) + ' (1 💡)';
    }

    $('hint-note').textContent = superOn
      ? '👑 Superaccess active: All 4 hints & Skip Stage are instantly unlocked.'
      : 'Find hidden Truth Gems (💎) or reach 5 deaths on a stage to earn +1 free hint!';
  }

  function revealNextHint() {
    const c = getCastle(activeCastleId);
    const def = c && c.stages[activeStageNum - 1];
    if (!def) return;
    const superOn = window.TLCStorage.isSuperaccess();
    const cur = window.TLCStorage.getStageHintTier(activeCastleId, activeStageNum);
    if (superOn) {
      renderHintModal(def, 4);
      return;
    }
    if (cur >= 4) {
      renderHintModal(def, 4);
      return;
    }
    if (!window.TLCStorage.consumeHintCredit(activeCastleId)) {
      window.TLCAudio.playSfx('decoyBuzzer');
      showToast('No hints left! Find a Truth Gem or try a few more times.');
      return;
    }
    const next = window.TLCStorage.setStageHintTier(activeCastleId, activeStageNum, cur + 1);
    window.TLCAudio.playSfx('hint');
    renderHintModal(def, next);
    updateHud(def, parseInt(($('hud-deaths').textContent || '0').replace(/\D/g, ''), 10) || 0, window.TLCStorage.hasGem(activeCastleId, activeStageNum));
    refreshFocusables();
  }

  function skipStageNow() {
    const c = getCastle(activeCastleId);
    if (!c) return;
    window.TLCStorage.completeStage(activeCastleId, activeStageNum, 0, 0, c.totalStages);
    window.TLCAudio.playSfx('doorOpen');
    closeModals();
    if (activeStageNum < c.totalStages && c.stages[activeStageNum]) {
      launchStage(activeCastleId, activeStageNum + 1);
    } else {
      showToast('Castle ' + c.id + ' Complete! Ready for Castle ' + (c.id + 1) + '!');
      showScreen('map');
    }
  }

  // ==================== SETTINGS MODAL ====================
  function openSettings() {
    activeModal = 'settings';
    window.TLCEngine.setPaused(true);
    window.TLCAudio.playSfx('uiClick');

    const s = window.TLCStorage.getState().settings;
    $('set-music').value = Math.round(s.musicVolume * 100);
    $('lbl-music').textContent = Math.round(s.musicVolume * 100) + '%';
    $('set-sfx').value = Math.round(s.sfxVolume * 100);
    $('lbl-sfx').textContent = Math.round(s.sfxVolume * 100) + '%';
    $('set-bright').value = Math.round((s.brightness || 1) * 100);
    $('lbl-bright').textContent = Math.round((s.brightness || 1) * 100) + '%';
    $('set-touch').value = s.touchControls || 'auto';

    // Show loose borrowable Gear ONLY when current stage needs it!
    const showGear = currentScreen === 'game' && missingGearState.needed;
    $('settings-gear-box').classList.toggle('hidden', !showGear);
    $('settings-trick-tag').classList.toggle('hidden', !showGear);

    // Show hidden Castle Gravity toggle when stage supports it!
    const c = getCastle(activeCastleId);
    const def = c && c.stages[activeStageNum - 1];
    const hasGravTrick = Boolean(def && def.settingsTricks && def.settingsTricks.some(t => t.kind === 'settingsGravity'));
    $('settings-gravity-row').classList.toggle('hidden', !hasGravTrick);
    $('set-gravity').checked = Boolean(s.gravityInverted);

    // Superaccess creator jump menu
    const superOn = window.TLCStorage.isSuperaccess();
    $('superaccess-panel').classList.toggle('hidden', !superOn);
    if (superOn) {
      $('set-dev-jump').checked = Boolean(s.devJumpEnabled);
      populateJumpDropdowns();
    }

    $('modal-settings').classList.remove('hidden');
    refreshFocusables();
  }

  function populateJumpDropdowns() {
    const cSel = $('jump-castle');
    const sSel = $('jump-stage');
    cSel.innerHTML = '';
    for (const c of getCastles()) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = 'Castle ' + c.id + ': ' + c.name + (c.available ? '' : ' (Soon)');
      if (c.id === activeCastleId) opt.selected = true;
      cSel.appendChild(opt);
    }
    const updateStages = () => {
      const cid = parseInt(cSel.value, 10) || 1;
      const c = getCastle(cid);
      sSel.innerHTML = '';
      const count = c && c.stages.length ? c.stages.length : 0;
      if (count === 0) {
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'Coming Next';
        sSel.appendChild(opt);
      } else {
        for (let i = 1; i <= count; i++) {
          const opt = document.createElement('option');
          opt.value = i;
          opt.textContent = 'Stage ' + i + ' — ' + c.stages[i - 1].title;
          if (cid === activeCastleId && i === activeStageNum) opt.selected = true;
          sSel.appendChild(opt);
        }
      }
    };
    cSel.onchange = updateStages;
    updateStages();
  }

  // ==================== STAGE CLEAR ====================
  function showStageClear(info) {
    const c = getCastle(info.castleId);
    window.TLCStorage.completeStage(info.castleId, info.stage, info.time, info.deaths, c ? c.totalStages : 36);
    activeModal = 'clear';
    window.TLCEngine.setPaused(true);

    const def = c && c.stages[info.stage - 1];
    $('clear-title').textContent = 'Stage ' + info.castleId + '-' + info.stage + (def ? ': ' + def.title : '');
    $('clear-quip').textContent = info.stage === 36
      ? 'Sir Red Herring defeated! Castle 1 conquered — Castle 2 awaits!'
      : CLEAR_QUIPS[info.stage % CLEAR_QUIPS.length];
    $('clear-time').textContent = '⏱ ' + info.time.toFixed(1) + 's';
    $('clear-deaths').textContent = '💀 ' + info.deaths;
    const gemFound = window.TLCStorage.hasGem(info.castleId, info.stage);
    $('clear-gem').textContent = gemFound ? '💎 Gem Found!' : '◇ Gem Missed';

    const hasNext = c && info.stage < c.totalStages && c.stages[info.stage];
    $('btn-clear-next').textContent = hasNext ? 'Next Stage →' : 'World Map →';
    $('modal-clear').classList.remove('hidden');
    refreshFocusables();
  }

  // ==================== TV / GAMEPAD MENU NAVIGATION ====================
  function getFocusables() {
    let root = null;
    if (activeModal) root = $('modal-' + activeModal);
    else root = $('screen-' + currentScreen);
    if (!root) return [];
    return Array.from(root.querySelectorAll('.tv-focus')).filter(el => {
      if (el.offsetParent === null) return false;
      if (el.classList.contains('hidden')) return false;
      return !el.disabled;
    });
  }

  function refreshFocusables() {
    document.querySelectorAll('.tv-focused').forEach(el => el.classList.remove('tv-focused'));
    focusIndex = 0;
    if ((window.TLCInput.isTV() || window.TLCInput.hasGamepad()) && (currentScreen !== 'game' || activeModal)) {
      const list = getFocusables();
      if (list[0]) {
        list[0].classList.add('tv-focused');
        list[0].focus({ preventScroll: true });
      }
    }
  }

  function moveFocus(delta) {
    const list = getFocusables();
    if (!list.length) return;
    document.querySelectorAll('.tv-focused').forEach(el => el.classList.remove('tv-focused'));
    focusIndex = (focusIndex + delta + list.length) % list.length;
    const el = list[focusIndex];
    el.classList.add('tv-focused');
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function handleGlobalAction(action, isDown) {
    if (!isDown) return;

    // Back / Escape
    if (action === 'back') {
      if (activeModal) { closeModals(); return; }
      if (currentScreen === 'game') { showScreen('stages'); return; }
      if (currentScreen === 'stages') { showScreen('map'); return; }
      if (currentScreen === 'map') {
        if (window.AndroidBridge && window.AndroidBridge.exitApp) {
          window.AndroidBridge.exitApp();
        }
      }
      return;
    }

    // Start / Pause opens Settings
    if (action === 'pause') {
      if (activeModal === 'settings') closeModals();
      else if (currentScreen === 'game' || currentScreen === 'map' || currentScreen === 'stages') openSettings();
      return;
    }

    // Y / H opens Hints in gameplay
    if (action === 'hint' && currentScreen === 'game' && !activeModal) {
      openHints();
      return;
    }

    // Menu D-pad navigation when NOT actively playing
    if (currentScreen !== 'game' || activeModal) {
      if (action === 'right' || action === 'down') {
        const active = document.activeElement;
        if (active && active.type === 'range' && action === 'right') {
          active.value = Math.min(Number(active.max), Number(active.value) + 5);
          active.dispatchEvent(new Event('input'));
          return;
        }
        moveFocus(1);
      } else if (action === 'left' || action === 'up') {
        const active = document.activeElement;
        if (active && active.type === 'range' && action === 'left') {
          active.value = Math.max(Number(active.min), Number(active.value) - 5);
          active.dispatchEvent(new Event('input'));
          return;
        }
        moveFocus(-1);
      } else if (action === 'jump') {
        const active = getFocusables()[focusIndex] || document.activeElement;
        if (active && active.tagName !== 'INPUT' && active.tagName !== 'SELECT') {
          active.click();
        }
      }
    }
  }

  // ==================== WIRE EVENTS ====================
  function bindTouch(id, action) {
    const el = $(id);
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      window.TLCAudio.unlock();
      el.classList.add('active');
      window.TLCInput.setVirtual(action, true);
    };
    const up = (e) => {
      e.preventDefault();
      el.classList.remove('active');
      window.TLCInput.setVirtual(action, false);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }

  function init() {
    // Login
    $('btn-login').addEventListener('click', () => {
      window.TLCAudio.unlock();
      const res = window.TLCStorage.login($('login-user').value, $('login-pass').value);
      if (!res.ok) {
        $('login-error').textContent = res.message;
        window.TLCAudio.playSfx('decoyBuzzer');
        return;
      }
      $('login-error').textContent = '';
      window.TLCAudio.playSfx(res.superaccess ? 'gem' : 'uiClick');
      showScreen('map');
      if (res.superaccess) showToast('👑 Superaccess Unlocked! Unlimited Hints & Creator Tools.', 3500);
    });
    $('btn-guest').addEventListener('click', () => {
      window.TLCAudio.unlock();
      window.TLCAudio.playSfx('uiClick');
      window.TLCStorage.loginGuest();
      showScreen('map');
    });

    // Topbars
    $('btn-map-settings').addEventListener('click', openSettings);
    $('btn-stages-settings').addEventListener('click', openSettings);
    $('btn-stages-back').addEventListener('click', () => { window.TLCAudio.playSfx('uiClick'); showScreen('map'); });

    // HUD
    $('btn-hud-stages').addEventListener('click', () => { window.TLCAudio.playSfx('uiClick'); showScreen('stages'); });
    $('btn-hud-hint').addEventListener('click', openHints);
    $('btn-hud-restart').addEventListener('click', () => window.TLCEngine.restartStage());
    $('btn-hud-settings').addEventListener('click', openSettings);

    // Hints
    $('btn-hint-next-tier').addEventListener('click', revealNextHint);
    $('btn-hint-skip').addEventListener('click', skipStageNow);
    $('btn-hint-close').addEventListener('click', closeModals);

    // Settings
    $('btn-settings-close').addEventListener('click', closeModals);
    $('btn-settings-resume').addEventListener('click', closeModals);
    $('set-music').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      $('lbl-music').textContent = e.target.value + '%';
      window.TLCAudio.setVolumes(v, null);
      window.TLCStorage.updateSettings({ musicVolume: v });
    });
    $('set-sfx').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      $('lbl-sfx').textContent = e.target.value + '%';
      window.TLCAudio.setVolumes(null, v);
      const s = window.TLCStorage.updateSettings({ sfxVolume: v });
      window.TLCEngine.applySettings(s);
    });
    $('set-bright').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      $('lbl-bright').textContent = e.target.value + '%';
      const s = window.TLCStorage.updateSettings({ brightness: v });
      window.TLCEngine.applySettings(s);
    });
    $('set-gravity').addEventListener('change', (e) => {
      const s = window.TLCStorage.updateSettings({ gravityInverted: e.target.checked });
      window.TLCEngine.applySettings(s);
    });
    $('btn-fake-retry').addEventListener('click', () => {
      $('modal-fakedeath').classList.add('hidden');
      activeModal = null;
      window.TLCEngine.completeFakeDeathEscape();
    });
    $('set-touch').addEventListener('change', (e) => {
      window.TLCStorage.updateSettings({ touchControls: e.target.value });
      updateTouchVisibility();
    });
    $('btn-borrow-gear').addEventListener('click', () => {
      if (window.TLCEngine.borrowSettingsGear()) {
        $('settings-gear-box').classList.add('hidden');
        showToast('⚙ Borrowed Gear! Close Settings and plug it into the gate!');
      }
    });
    $('set-dev-jump').addEventListener('change', (e) => {
      window.TLCStorage.updateSettings({ devJumpEnabled: e.target.checked });
      if (currentScreen === 'stages') renderStageGrid(activeCastleId);
    });
    $('btn-jump-go').addEventListener('click', () => {
      const cid = parseInt($('jump-castle').value, 10);
      const snum = parseInt($('jump-stage').value, 10);
      if (!snum) { showToast('That castle is coming next!'); return; }
      closeModals();
      launchStage(cid, snum);
    });
    $('btn-settings-account').addEventListener('click', () => {
      closeModals();
      $('login-user').value = window.TLCStorage.getState().auth.username || '';
      $('login-pass').value = '';
      showScreen('login');
    });
    $('btn-settings-reset').addEventListener('click', () => {
      if (!resetConfirm) {
        resetConfirm = true;
        $('btn-settings-reset').textContent = 'Confirm Reset?';
        return;
      }
      window.TLCStorage.resetProgress();
      showToast('Save progress cleared.');
      closeModals();
      showScreen('map');
    });

    // Clear modal
    $('btn-clear-next').addEventListener('click', () => {
      const c = getCastle(activeCastleId);
      closeModals();
      if (c && activeStageNum < c.totalStages && c.stages[activeStageNum]) {
        launchStage(activeCastleId, activeStageNum + 1);
      } else {
        showScreen('map');
      }
    });
    $('btn-clear-replay').addEventListener('click', () => {
      closeModals();
      launchStage(activeCastleId, activeStageNum);
    });
    $('btn-clear-map').addEventListener('click', () => {
      closeModals();
      showScreen('stages');
    });

    // Touch controls
    bindTouch('tc-left', 'left');
    bindTouch('tc-right', 'right');
    bindTouch('tc-jump', 'jump');
    bindTouch('tc-lantern', 'lantern');

    // Global audio unlock + input listeners
    window.addEventListener('pointerdown', () => window.TLCAudio.unlock(), { once: false });
    window.TLCInput.onAction(handleGlobalAction);
    window.TLCInput.onDeviceChange(() => {
      updateTouchVisibility();
      refreshFocusables();
    });

    // Apply saved audio levels
    const s = window.TLCStorage.getState().settings;
    window.TLCAudio.setVolumes(s.musicVolume, s.sfxVolume);

    // Boot straight to Map if already logged in (persisted in localStorage!), else Login screen
    if (window.TLCStorage.getState().auth.loggedIn) {
      showScreen('map');
    } else {
      showScreen('login');
    }
  }

  function showFakeDeath() {
    activeModal = 'fakedeath';
    window.TLCEngine.setPaused(true);
    $('modal-fakedeath').classList.remove('hidden');
    refreshFocusables();
  }

  return {
    init,
    showScreen,
    showToast,
    showNarrator,
    updateHud,
    showStageClear,
    showFakeDeath,
    setMissingGearState: (st) => {
      missingGearState = st;
      $('hud-gear-carried').classList.toggle('hidden', !st.borrowed);
    }
  };
})();
