/**
 * The Lying Castle — Bootstrap Entry Point
 */
(function () {
  function boot() {
    const canvas = document.getElementById('game-canvas');

    window.TLCEngine.init(canvas, {
      onStageClear(info) {
        window.TLCUI.showStageClear(info);
      },
      onDeath(deathsThisRun) {
        const res = window.TLCStorage.recordDeath(
          window.TLCStorage.getState().progress.lastCastle || 1,
          window.TLCStorage.getState().progress.lastStage || 1
        );
        document.getElementById('hud-deaths').textContent = '💀 ' + deathsThisRun;
        if (res.earnedHint) {
          const credits = window.TLCStorage.getHintCredits(window.TLCStorage.getState().progress.lastCastle || 1);
          document.getElementById('hud-hint-count').textContent = credits === Infinity ? '∞' : credits;
          window.TLCUI.showToast('5 deaths reached! Earned +1 Free Hint 💡');
        }
      },
      onGem(castleId, stageNum) {
        const isNew = window.TLCStorage.recordGem(castleId, stageNum);
        const gemEl = document.getElementById('hud-gem');
        gemEl.textContent = '💎';
        gemEl.classList.add('found');
        const credits = window.TLCStorage.getHintCredits(castleId);
        document.getElementById('hud-hint-count').textContent = credits === Infinity ? '∞' : credits;
        if (isNew && !window.TLCStorage.isSuperaccess()) {
          window.TLCUI.showToast('💎 Truth Gem found! +1 Free Hint!');
        } else {
          window.TLCUI.showToast('💎 Truth Gem collected!');
        }
      },
      onNarrator(text, dur) {
        window.TLCUI.showNarrator(text, dur);
      },
      onStats(st) {
        window.TLCUI.updateHud({ stage: st.stage, title: st.title }, st.deaths, st.hasGem);
      },
      onMissingGearState(gs) {
        window.TLCUI.setMissingGearState(gs);
      },
      onFakeDeath() {
        window.TLCUI.showFakeDeath();
      }
    });

    window.TLCUI.init();
    window.TLCEngine.start();

    // Android lifecycle audio pause/resume
    window.__APP_LIFECYCLE__ = function (ev) {
      if (ev === 'pause') {
        window.TLCAudio && window.TLCAudio.setPaused(true);
      } else if (ev === 'resume') {
        window.TLCAudio && window.TLCAudio.setPaused(false);
        window.TLCEngine && window.TLCEngine.resize();
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
