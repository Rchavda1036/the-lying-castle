/**
 * The Lying Castle — Unified Input Manager
 * Supports Touch Controls, Keyboard, HTML5 Gamepad API, and Android Native KeyEvent/MotionEvent bridge.
 * Auto-hides touch controls on Android TV or whenever a gamepad is detected.
 */
window.TLCInput = (function () {
  const held = {
    left: false, right: false, up: false, down: false,
    jump: false, lantern: false, hint: false, pause: false, restart: false, back: false
  };
  const pressed = {
    left: false, right: false, up: false, down: false,
    jump: false, lantern: false, hint: false, pause: false, restart: false, back: false
  };

  let axisX = 0;
  let axisY = 0;
  let isTV = false;
  let hasGamepad = false;
  let prevGpButtons = {};
  let prevGpDir = { left: false, right: false, up: false, down: false };
  let listeners = [];
  let deviceListeners = [];

  function setDevice(info) {
    if (!info) return;
    let changed = false;
    if (typeof info.isTV === 'boolean' && info.isTV !== isTV) {
      isTV = info.isTV;
      changed = true;
    }
    if (typeof info.hasGamepad === 'boolean' && info.hasGamepad !== hasGamepad) {
      hasGamepad = info.hasGamepad;
      changed = true;
    }
    if (changed) {
      deviceListeners.forEach(fn => fn({ isTV, hasGamepad }));
    }
  }

  function onAction(fn) { listeners.push(fn); }
  function onDeviceChange(fn) { deviceListeners.push(fn); }

  function emitAction(action, isDown) {
    if (!(action in held)) return;
    if (isDown && !held[action]) {
      pressed[action] = true;
    }
    held[action] = isDown;
    listeners.forEach(fn => fn(action, isDown));
  }

  function isTypingInInput() {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  // Android native hooks
  window.__ANDROID_DEVICE__ = setDevice;
  window.__ANDROID_KEY__ = function (action, isDown) {
    window.TLCAudio && window.TLCAudio.unlock();
    if (isTypingInInput() && action !== 'back') return;
    emitAction(action, Boolean(isDown));
  };
  window.__ANDROID_KEY_MAYBE__ = function (action, isDown) {
    window.TLCAudio && window.TLCAudio.unlock();
    if (isTypingInInput()) return;
    emitAction(action, Boolean(isDown));
  };
  window.__ANDROID_AXIS__ = function (x, y) {
    window.TLCAudio && window.TLCAudio.unlock();
    setDevice({ hasGamepad: true });
    axisX = x || 0;
    axisY = y || 0;
    const dl = axisX < -0.35;
    const dr = axisX > 0.35;
    const du = axisY < -0.45;
    const dd = axisY > 0.45;
    if (dl !== held.left) emitAction('left', dl);
    if (dr !== held.right) emitAction('right', dr);
    if (du !== held.up) emitAction('up', du);
    if (dd !== held.down) emitAction('down', dd);
  };

  // Browser keyboard fallback (desktop preview & USB keyboards)
  const KEY_MAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'jump', KeyZ: 'jump', Enter: 'jump',
    KeyX: 'lantern', KeyE: 'lantern', KeyL: 'lantern', ShiftLeft: 'lantern',
    KeyH: 'hint',
    KeyP: 'pause',
    KeyR: 'restart',
    Escape: 'back'
  };

  window.addEventListener('keydown', (e) => {
    window.TLCAudio && window.TLCAudio.unlock();
    if (isTypingInInput() && e.code !== 'Escape') return;
    const action = KEY_MAP[e.code];
    if (!action) return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (!e.repeat) emitAction(action, true);
  });

  window.addEventListener('keyup', (e) => {
    if (isTypingInInput() && e.code !== 'Escape') return;
    const action = KEY_MAP[e.code];
    if (!action) return;
    emitAction(action, false);
  });

  window.addEventListener('gamepadconnected', () => {
    setDevice({ hasGamepad: true });
  });

  // Poll HTML5 Gamepad API each frame (works across WebViews and desktop browsers)
  function pollGamepads() {
    if (!navigator.getGamepads) return;
    let pads;
    try { pads = navigator.getGamepads(); } catch (e) { return; }
    if (!pads) return;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp) continue;
      if (!hasGamepad) setDevice({ hasGamepad: true });

      const dead = 0.28;
      const ax = Math.abs(gp.axes[0] || 0) > dead ? gp.axes[0] : 0;
      const ay = Math.abs(gp.axes[1] || 0) > dead ? gp.axes[1] : 0;
      const b = gp.buttons || [];
      const btn = (idx) => Boolean(b[idx] && b[idx].pressed);

      const dir = {
        left: btn(14) || ax < -0.35,
        right: btn(15) || ax > 0.35,
        up: btn(12) || ay < -0.45,
        down: btn(13) || ay > 0.45
      };
      for (const d of ['left', 'right', 'up', 'down']) {
        if (dir[d] !== prevGpDir[d]) {
          prevGpDir[d] = dir[d];
          emitAction(d, dir[d]);
        }
      }

      const map = [
        [0, 'jump'],    // A
        [2, 'lantern'], // X
        [1, 'lantern'], // B
        [3, 'hint'],    // Y
        [9, 'pause'],   // Start
        [8, 'back'],    // Select
        [4, 'restart']  // LB
      ];
      for (const [idx, act] of map) {
        const down = btn(idx);
        const key = i + ':' + idx;
        if (down !== Boolean(prevGpButtons[key])) {
          prevGpButtons[key] = down;
          emitAction(act, down);
        }
      }
      break;
    }
  }

  function consumePress(action) {
    if (pressed[action]) {
      pressed[action] = false;
      return true;
    }
    return false;
  }

  function clearPressed() {
    for (const k of Object.keys(pressed)) pressed[k] = false;
  }

  function clearAll() {
    for (const k of Object.keys(held)) {
      held[k] = false;
      pressed[k] = false;
    }
    axisX = 0;
    axisY = 0;
  }

  // Initial check from Android bridge if already attached
  if (window.AndroidBridge) {
    try {
      setDevice({
        isTV: Boolean(window.AndroidBridge.isTV()),
        hasGamepad: Boolean(window.AndroidBridge.hasGamepad())
      });
    } catch (e) {}
  }

  return {
    held,
    pressed,
    consumePress,
    clearPressed,
    clearAll,
    pollGamepads,
    setVirtual: emitAction,
    onAction,
    onDeviceChange,
    getAxisX: () => axisX,
    getAxisY: () => axisY,
    isTV: () => isTV,
    hasGamepad: () => hasGamepad
  };
})();
