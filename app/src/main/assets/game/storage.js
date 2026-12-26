/**
 * The Lying Castle — Persistence Layer (100% localStorage)
 * Handles Login / Superaccess Creator Mode, progress, hints, Truth Gems, deaths, and Settings.
 */
window.TLCStorage = (function () {
  const STORAGE_KEY = 'the_lying_castle_save_v1';
  const SUPER_USER = 'chavdaronak8@gmail.com';
  const SUPER_PASS = 'yesitsme';

  const DEFAULT_STATE = {
    auth: {
      loggedIn: false,
      mode: null, // 'guest' | 'superaccess' | 'user'
      username: '',
      superaccess: false
    },
    settings: {
      musicVolume: 0.72,
      sfxVolume: 0.85,
      brightness: 1.0,       // 0.35 .. 1.35 (also used by Settings tricks)
      gravityInverted: false, // used by Settings gravity tricks
      devJumpEnabled: false,  // Superaccess Creator Mode toggle
      touchControls: 'auto'   // 'auto' | 'on' | 'off'
    },
    progress: {
      unlockedCastle: 1,
      unlockedStageByCastle: { 1: 1 },
      completedStages: {},   // e.g. { "1-1": { bestTime: 4.2, deaths: 0, gem: true } }
      gemsFound: {},         // e.g. { "1-1": true }
      deathsByStage: {},     // e.g. { "1-1": 2 }
      hintsUsedByCastle: {}, // e.g. { "1": 0 } (Guest gets 3 free hints per castle)
      hintCreditsByCastle: { 1: 3 }, // replenishes via Truth Gems or 5 deaths on a stage
      unlockedHintTierByStage: {}, // e.g. { "1-1": 0..4 }
      totalDeaths: 0,
      lastCastle: 1,
      lastStage: 1
    }
  };

  let state = load();

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDeep(target, source) {
    const out = clone(target);
    if (!source || typeof source !== 'object') return out;
    for (const k of Object.keys(source)) {
      if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k])) {
        out[k] = mergeDeep(out[k] || {}, source[k]);
      } else {
        out[k] = source[k];
      }
    }
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_STATE);
      return mergeDeep(DEFAULT_STATE, JSON.parse(raw));
    } catch (e) {
      return clone(DEFAULT_STATE);
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore quota errors in restricted webviews
    }
  }

  function stageKey(castleId, stageNum) {
    return castleId + '-' + stageNum;
  }

  function login(username, password) {
    const u = String(username || '').trim();
    const p = String(password || '');
    if (u.toLowerCase() === SUPER_USER.toLowerCase() && p === SUPER_PASS) {
      state.auth = {
        loggedIn: true,
        mode: 'superaccess',
        username: u,
        superaccess: true
      };
      state.settings.devJumpEnabled = true;
      save();
      return { ok: true, superaccess: true, message: 'Superaccess Unlocked! Unlimited hints & Creator Tools enabled.' };
    }
    if (!u) {
      return { ok: false, superaccess: false, message: 'Enter a username or tap Skip / Play as Guest.' };
    }
    state.auth = {
      loggedIn: true,
      mode: 'user',
      username: u,
      superaccess: false
    };
    state.settings.devJumpEnabled = false;
    save();
    return { ok: true, superaccess: false, message: 'Welcome, ' + u + '! (Guest hint rules apply.)' };
  }

  function loginGuest() {
    state.auth = {
      loggedIn: true,
      mode: 'guest',
      username: 'Guest Explorer',
      superaccess: false
    };
    state.settings.devJumpEnabled = false;
    save();
    return state.auth;
  }

  function logout() {
    state.auth = clone(DEFAULT_STATE.auth);
    state.settings.devJumpEnabled = false;
    save();
  }

  function isSuperaccess() {
    return Boolean(state.auth && state.auth.superaccess);
  }

  function getHintCredits(castleId) {
    if (isSuperaccess()) return Infinity;
    if (state.progress.hintCreditsByCastle[castleId] == null) {
      state.progress.hintCreditsByCastle[castleId] = 3;
      save();
    }
    return state.progress.hintCreditsByCastle[castleId];
  }

  function addHintCredit(castleId, amount) {
    if (isSuperaccess()) return Infinity;
    const cur = getHintCredits(castleId);
    state.progress.hintCreditsByCastle[castleId] = Math.min(9, cur + amount);
    save();
    return state.progress.hintCreditsByCastle[castleId];
  }

  function consumeHintCredit(castleId) {
    if (isSuperaccess()) return true;
    const cur = getHintCredits(castleId);
    if (cur <= 0) return false;
    state.progress.hintCreditsByCastle[castleId] = cur - 1;
    state.progress.hintsUsedByCastle[castleId] = (state.progress.hintsUsedByCastle[castleId] || 0) + 1;
    save();
    return true;
  }

  function getStageHintTier(castleId, stageNum) {
    if (isSuperaccess()) {
      return state.progress.unlockedHintTierByStage[stageKey(castleId, stageNum)] || 0;
    }
    return state.progress.unlockedHintTierByStage[stageKey(castleId, stageNum)] || 0;
  }

  function setStageHintTier(castleId, stageNum, tier) {
    const k = stageKey(castleId, stageNum);
    const prev = state.progress.unlockedHintTierByStage[k] || 0;
    state.progress.unlockedHintTierByStage[k] = Math.max(prev, tier);
    save();
    return state.progress.unlockedHintTierByStage[k];
  }

  function recordDeath(castleId, stageNum) {
    const k = stageKey(castleId, stageNum);
    const next = (state.progress.deathsByStage[k] || 0) + 1;
    state.progress.deathsByStage[k] = next;
    state.progress.totalDeaths = (state.progress.totalDeaths || 0) + 1;
    let earnedHint = false;
    if (!isSuperaccess() && next > 0 && next % 5 === 0) {
      addHintCredit(castleId, 1);
      earnedHint = true;
    }
    save();
    return { deaths: next, earnedHint };
  }

  function recordGem(castleId, stageNum) {
    const k = stageKey(castleId, stageNum);
    const isNew = !state.progress.gemsFound[k];
    if (isNew) {
      state.progress.gemsFound[k] = true;
      if (!isSuperaccess()) {
        addHintCredit(castleId, 1);
      }
      save();
    }
    return isNew;
  }

  function hasGem(castleId, stageNum) {
    return Boolean(state.progress.gemsFound[stageKey(castleId, stageNum)]);
  }

  function countGemsInCastle(castleId) {
    const prefix = castleId + '-';
    let count = 0;
    for (const k of Object.keys(state.progress.gemsFound)) {
      if (k.startsWith(prefix) && state.progress.gemsFound[k]) count++;
    }
    return count;
  }

  function countTotalGems() {
    return Object.keys(state.progress.gemsFound).filter(k => state.progress.gemsFound[k]).length;
  }

  function completeStage(castleId, stageNum, timeSec, deathsThisRun, maxStagesInCastle) {
    const k = stageKey(castleId, stageNum);
    const prev = state.progress.completedStages[k];
    state.progress.completedStages[k] = {
      bestTime: prev ? Math.min(prev.bestTime, timeSec) : timeSec,
      deaths: prev ? Math.min(prev.deaths, deathsThisRun) : deathsThisRun,
      cleared: true
    };
    const nextUnlocked = Math.min(maxStagesInCastle || 36, stageNum + 1);
    const prevUnlocked = state.progress.unlockedStageByCastle[castleId] || 1;
    state.progress.unlockedStageByCastle[castleId] = Math.max(prevUnlocked, nextUnlocked);
    state.progress.lastCastle = castleId;
    state.progress.lastStage = nextUnlocked;
    save();
  }

  function isStageUnlocked(castleId, stageNum) {
    if (isSuperaccess() && state.settings.devJumpEnabled) return true;
    const unlocked = state.progress.unlockedStageByCastle[castleId] || 1;
    return stageNum <= unlocked;
  }

  function isStageCompleted(castleId, stageNum) {
    return Boolean(state.progress.completedStages[stageKey(castleId, stageNum)]);
  }

  function countCompletedInCastle(castleId) {
    const prefix = castleId + '-';
    let count = 0;
    for (const k of Object.keys(state.progress.completedStages)) {
      if (k.startsWith(prefix)) count++;
    }
    return count;
  }

  function updateSettings(patch) {
    Object.assign(state.settings, patch);
    save();
    return state.settings;
  }

  function resetProgress() {
    const auth = clone(state.auth);
    const settings = clone(state.settings);
    state = clone(DEFAULT_STATE);
    state.auth = auth;
    state.settings = settings;
    save();
  }

  return {
    getState: () => state,
    save,
    login,
    loginGuest,
    logout,
    isSuperaccess,
    getHintCredits,
    addHintCredit,
    consumeHintCredit,
    getStageHintTier,
    setStageHintTier,
    recordDeath,
    recordGem,
    hasGem,
    countGemsInCastle,
    countTotalGems,
    completeStage,
    isStageUnlocked,
    isStageCompleted,
    countCompletedInCastle,
    updateSettings,
    resetProgress,
    stageKey
  };
})();
