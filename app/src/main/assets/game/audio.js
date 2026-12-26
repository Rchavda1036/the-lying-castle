/**
 * The Lying Castle — Catchy Gothic-Adventure Synthesizer & Comedic SFX (100% Offline)
 * Features warm filtered leads, subtle hall echo delay, detuned harmonies, triangle bass,
 * soft pad chords, noise-sculpted drums, and punchy comedic reaction SFX.
 */
window.TLCAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let masterFilter = null;
  let musicGain = null;
  let sfxGain = null;
  let delaySend = null;
  let noiseBuffer = null;

  let musicVol = 0.72;
  let sfxVol = 0.85;
  let currentTheme = null;
  let stepTimer = null;
  let stepIndex = 0;
  let paused = false;
  let unlocked = false;

  const NOTE_MAP = {};
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  for (let oct = 1; oct <= 7; oct++) {
    for (let i = 0; i < 12; i++) {
      const midi = (oct + 1) * 12 + i;
      NOTE_MAP[NAMES[i] + oct] = 440 * Math.pow(2, (midi - 69) / 12);
    }
  }
  const FLAT_ALIAS = { Bb: 'A#', Eb: 'D#', Ab: 'G#', Db: 'C#', Gb: 'F#' };
  function freq(n) {
    if (!n || n === '.') return 0;
    const norm = FLAT_ALIAS[n.slice(0, 2)] ? FLAT_ALIAS[n.slice(0, 2)] + n.slice(2) : n;
    return NOTE_MAP[norm] || 0;
  }

  function ensureCtx() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();

    masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 4600;
    masterFilter.Q.value = 0.65;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.005;
    comp.release.value = 0.14;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.92;

    musicGain = ctx.createGain();
    musicGain.gain.value = musicVol * 0.44;

    sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxVol * 0.68;

    // Subtle gothic hall echo delay on melodies
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.21;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1900;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    delaySend = ctx.createGain();
    delaySend.gain.value = 0.3;

    delaySend.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay);
    delayFilter.connect(musicGain);

    musicGain.connect(masterFilter);
    sfxGain.connect(masterFilter);
    masterFilter.connect(comp);
    comp.connect(masterGain);
    masterGain.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 1.3);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function unlock() {
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    if (!unlocked) {
      unlocked = true;
      if (currentTheme && !stepTimer && !paused) startSequencer(currentTheme);
    }
  }

  function setVolumes(music, sfx) {
    if (typeof music === 'number') {
      musicVol = Math.max(0, Math.min(1, music));
      if (musicGain && ctx) musicGain.gain.setTargetAtTime(musicVol * 0.44, ctx.currentTime, 0.03);
    }
    if (typeof sfx === 'number') {
      sfxVol = Math.max(0, Math.min(1, sfx));
      if (sfxGain && ctx) sfxGain.gain.setTargetAtTime(sfxVol * 0.68, ctx.currentTime, 0.03);
    }
  }

  function playTone(opts) {
    const c = ctx;
    if (!c || !opts.freq) return;
    const t = opts.time || c.currentTime;
    const dur = opts.dur || 0.2;
    const bus = opts.bus || musicGain;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = opts.type || 'triangle';
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.detune) osc.detune.value = opts.detune;
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(25, opts.slideTo), t + dur);

    let node = osc;
    if (opts.filterFreq) {
      const f = c.createBiquadFilter();
      f.type = opts.filterType || 'lowpass';
      f.frequency.setValueAtTime(opts.filterFreq, t);
      if (opts.filterEnd) f.frequency.exponentialRampToValueAtTime(Math.max(80, opts.filterEnd), t + dur);
      f.Q.value = opts.q || 1.2;
      osc.connect(f);
      node = f;
    }

    const peak = opts.vol || 0.18;
    const atk = opts.atk || 0.01;
    const rel = opts.rel || dur * 0.9;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.02, rel));

    node.connect(g);
    g.connect(bus);
    if (opts.echo && delaySend) g.connect(delaySend);
    osc.start(t);
    osc.stop(t + dur + 0.08);
  }

  function playNoise(opts) {
    const c = ctx;
    if (!c || !noiseBuffer) return;
    const t = opts.time || c.currentTime;
    const dur = opts.dur || 0.1;
    const bus = opts.bus || sfxGain;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const f = c.createBiquadFilter();
    f.type = opts.filterType || 'bandpass';
    f.frequency.setValueAtTime(opts.filterFreq || 1200, t);
    if (opts.filterEnd) f.frequency.exponentialRampToValueAtTime(Math.max(80, opts.filterEnd), t + dur);
    f.Q.value = opts.q || 1.0;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(opts.vol || 0.18, t + (opts.atk || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(t, Math.random() * 0.5, dur + 0.03);
  }

  function kick(t, vol = 0.28) {
    playTone({ freq: 138, slideTo: 42, dur: 0.16, type: 'sine', vol, atk: 0.003, bus: musicGain, time: t });
    playNoise({ filterFreq: 300, filterEnd: 90, filterType: 'lowpass', dur: 0.04, vol: vol * 0.22, bus: musicGain, time: t });
  }
  function snare(t, vol = 0.14) {
    playNoise({ filterFreq: 2100, filterEnd: 850, filterType: 'bandpass', q: 0.9, dur: 0.095, vol, bus: musicGain, time: t });
    playTone({ freq: 205, slideTo: 112, dur: 0.07, type: 'triangle', vol: vol * 0.5, atk: 0.002, bus: musicGain, time: t });
  }
  function hat(t, vol = 0.06, open = false) {
    playNoise({ filterFreq: 7200, filterType: 'highpass', q: 0.85, dur: open ? 0.12 : 0.036, vol, bus: musicGain, time: t });
  }

  function playLead(n, t, dur, style) {
    const f = freq(n);
    if (!f) return;
    if (style === 'title') {
      playTone({ freq: f, dur: dur * 1.2, type: 'triangle', vol: 0.18, filterFreq: 3000, filterEnd: 1100, echo: true, time: t });
      playTone({ freq: f * 2, dur: dur * 0.5, type: 'sine', vol: 0.045, atk: 0.004, time: t });
    } else if (style === 'adventure') {
      // Catchy sneaky castle lead (detuned triangle + warm harmonic sparkle)
      playTone({ freq: f, dur: dur * 1.0, type: 'triangle', vol: 0.2, filterFreq: 3400, filterEnd: 1450, echo: true, time: t });
      playTone({ freq: f, detune: 6, dur: dur * 0.9, type: 'sine', vol: 0.09, atk: 0.015, time: t });
    } else if (style === 'arcane' || style === 'ghost') {
      playTone({ freq: f, dur: dur * 1.4, type: 'sine', vol: 0.17, atk: 0.008, echo: true, time: t });
      playTone({ freq: f * 3, dur: dur * 0.35, type: 'sine', vol: 0.032, atk: 0.004, time: t });
    } else {
      playTone({ freq: f, dur: dur * 0.92, type: 'sawtooth', vol: 0.13, filterFreq: 1900, filterEnd: 680, q: 2.0, echo: true, time: t });
      playTone({ freq: f * 0.5, dur: dur * 0.88, type: 'triangle', vol: 0.12, time: t });
    }
  }

  function playBass(n, t, dur, style) {
    const f = freq(n);
    if (!f) return;
    playTone({
      freq: f,
      dur: dur * 0.88,
      type: style === 'boss' ? 'sawtooth' : 'triangle',
      vol: style === 'boss' ? 0.21 : 0.24,
      atk: 0.007,
      filterFreq: style === 'boss' ? 620 : 460,
      filterEnd: 150,
      time: t
    });
  }

  function playPad(notes, t, dur, vol = 0.06) {
    for (const n of notes) {
      const f = freq(n);
      if (!f) continue;
      playTone({ freq: f, dur, type: 'sine', vol, atk: 0.06, rel: dur * 0.92, filterFreq: 1200, time: t });
    }
  }

  const THEMES = {
    title: {
      bpm: 112,
      lead: [
        'D5','.','F5','A5','G5','.','F5','E5','F5','.','D5','E5','C#5','.','A4','.',
        'D5','.','F5','G5','A5','.','G5','F5','E5','.','D5','C#5','D5','.','.','.'
      ],
      bass: [
        'D3','.','A2','.','D3','.','C3','.','Bb2','.','F2','.','A2','.','E2','.',
        'D3','.','A2','.','F2','.','C3','.','G2','.','A2','.','D3','.','A2','.'
      ],
      chords: { 0: ['D4','F4','A4'], 8: ['Bb3','D4','F4'], 12: ['A3','C#4','E4'], 16: ['D4','F4','A4'], 24: ['G3','Bb3','D4'], 28: ['A3','C#4','E4'] },
      drums: (i, t) => {
        if (i % 8 === 0) kick(t, 0.17);
        if (i % 4 === 2) hat(t, 0.04, i % 8 === 6);
      }
    },
    adventure: {
      // Bouncy sneaky-castle groove in A minor
      bpm: 138,
      lead: [
        'A4','C5','E5','.','D#5','E5','C5','.','B4','D5','G5','.','F#5','E5','B4','.',
        'A4','C5','E5','G5','F5','.','E5','D5','E5','.','C5','A4','B4','.','G#4','.',
        'A4','.','C5','E5','A5','.','G5','E5','F5','.','E5','D5','C5','.','A4','.',
        'D5','.','E5','F5','G5','.','F5','E5','E5','.','C5','B4','A4','.','.','.'
      ],
      bass: [
        'A2','.','E2','.','A2','.','C3','.','G2','.','D2','.','G2','.','E2','.',
        'F2','.','C3','.','D3','.','A2','.','E2','.','B2','.','E2','.','G#2','.',
        'A2','.','E2','.','C3','.','A2','.','D3','.','A2','.','F2','.','C3','.',
        'Bb2','.','F2','.','G2','.','D3','.','E2','.','E3','.','A2','.','E2','.'
      ],
      chords: {
        0: ['A3','C4','E4'], 8: ['G3','B3','D4'], 16: ['F3','A3','C4'], 24: ['E3','G#3','B3'],
        32: ['A3','C4','E4'], 40: ['D3','F3','A3'], 48: ['F3','A3','C4'], 56: ['E3','G#3','B3']
      },
      drums: (i, t) => {
        if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) kick(t, 0.25);
        if (i % 8 === 4) snare(t, 0.13);
        if (i % 2 === 1) hat(t, 0.045, i % 8 === 7);
      }
    },
    arcane: {
      bpm: 116,
      lead: [
        'E5','.','G5','F#5','E5','.','B4','.','C5','.','E5','D#5','B4','.','.','.',
        'A5','.','G5','F#5','E5','.','C5','.','B4','.','D#5','F#5','E5','.','.','.'
      ],
      bass: [
        'E2','.','B2','.','E2','.','B2','.','C3','.','G2','.','B2','.','F#2','.',
        'A2','.','E3','.','E2','.','B2','.','B2','.','F#2','.','E2','.','.','.'
      ],
      chords: { 0: ['E3','G3','B3'], 8: ['C3','E3','G3'], 16: ['A3','C4','E4'], 24: ['B3','D#4','F#4'] },
      drums: (i, t) => {
        if (i % 8 === 0) kick(t, 0.19);
        if (i % 8 === 6) snare(t, 0.08);
        if (i % 4 === 2) hat(t, 0.042, true);
      }
    },
    boss: {
      bpm: 152,
      lead: [
        'D4','D4','F4','A4','Bb4','A4','G4','F4','A4','.','F4','E4','D4','.','A3','.',
        'D4','D4','F4','A4','C5','Bb4','A4','G4','A4','.','G4','F4','E4','.','C#4','.',
        'Bb4','.','A4','G4','F4','G4','A4','Bb4','C5','.','Bb4','A4','G4','.','E4','.',
        'D5','.','C5','Bb4','A4','.','G4','F4','E4','.','F4','E4','D4','.','.','.'
      ],
      bass: [
        'D2','D2','A2','D2','Bb1','Bb1','F2','Bb1','F2','F2','C3','F2','A2','A2','G2','E2',
        'D2','D2','A2','D2','C2','C2','G2','C2','G2','G2','D3','G2','A2','A2','E2','A1',
        'Bb1','.','Bb1','.','F2','.','F2','.','G2','.','G2','.','A2','G2','F2','E2',
        'D2','.','C2','.','Bb1','.','G2','.','A2','.','E2','.','D2','.','.','.'
      ],
      chords: {
        0: ['D3','F3','A3'], 8: ['Bb2','D3','F3'], 16: ['D3','F3','A3'], 24: ['G2','Bb2','D3'],
        32: ['Bb2','D3','F3'], 40: ['G2','Bb2','D3'], 48: ['D3','F3','A3'], 56: ['A2','C#3','E3']
      },
      drums: (i, t) => {
        if (i % 4 === 0 || i % 8 === 6) kick(t, 0.31);
        if (i % 8 === 4 || i % 16 === 14) snare(t, 0.15);
        if (i % 2 === 1) hat(t, 0.055, i % 8 === 3);
      }
    }
  };

  function startSequencer(themeKey) {
    stopSequencer();
    const mapped = themeKey === 'ghost' ? 'arcane' : (THEMES[themeKey] ? themeKey : 'adventure');
    const theme = THEMES[mapped];
    if (!ctx || paused) return;
    const stepMs = (60 / theme.bpm / 2) * 1000;
    const len = theme.lead.length;
    stepIndex = 0;

    const tick = () => {
      if (!ctx || paused || currentTheme !== themeKey) return;
      const now = ctx.currentTime + 0.02;
      const i = stepIndex % len;
      const stepSec = stepMs / 1000;
      if (musicVol > 0.005) {
        const l = theme.lead[i];
        if (l && l !== '.') playLead(l, now, stepSec * 1.45, mapped);
        const b = theme.bass[i];
        if (b && b !== '.') playBass(b, now, stepSec * 1.5, mapped);
        const ch = theme.chords[i];
        if (ch) playPad(ch, now, stepSec * 7.2, mapped === 'boss' ? 0.05 : 0.068);
        theme.drums(i, now);
      }
      stepIndex++;
    };
    tick();
    stepTimer = setInterval(tick, stepMs);
  }

  function stopSequencer() {
    if (stepTimer) { clearInterval(stepTimer); stepTimer = null; }
  }

  function playMusic(themeKey) {
    if (currentTheme === themeKey && stepTimer) return;
    currentTheme = themeKey;
    if (unlocked && !paused) startSequencer(themeKey);
  }

  function setPaused(p) {
    paused = Boolean(p);
    if (paused) stopSequencer();
    else if (currentTheme && unlocked) startSequencer(currentTheme);
  }

  // Rich & comedic SFX library
  const sfx = {
    footstep() {
      if (!ctx || sfxVol <= 0.005) return;
      const p = 195 + Math.random() * 85;
      playNoise({ filterFreq: p * 2.1, q: 1.5, dur: 0.045, vol: 0.12 });
      playTone({ freq: p * 0.6, slideTo: 82, dur: 0.04, type: 'sine', vol: 0.08, bus: sfxGain });
    },
    jump() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 215, slideTo: 540, dur: 0.15, type: 'triangle', vol: 0.22, atk: 0.005, bus: sfxGain });
      playNoise({ filterFreq: 950, filterEnd: 2600, dur: 0.1, vol: 0.08, bus: sfxGain });
    },
    land() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 145, slideTo: 54, dur: 0.09, type: 'sine', vol: 0.19, bus: sfxGain });
      playNoise({ filterFreq: 380, filterType: 'lowpass', dur: 0.06, vol: 0.1, bus: sfxGain });
    },
    leverClank() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      playTone({ freq: 340, slideTo: 180, dur: 0.08, type: 'square', filterFreq: 1400, vol: 0.13, bus: sfxGain, time: t });
      playTone({ freq: 620, slideTo: 420, dur: 0.14, type: 'triangle', vol: 0.18, bus: sfxGain, time: t + 0.05 });
    },
    trapdoorCreak() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 190, slideTo: 92, dur: 0.24, type: 'sawtooth', filterFreq: 720, vol: 0.11, bus: sfxGain });
      playNoise({ filterFreq: 600, filterEnd: 220, dur: 0.18, vol: 0.12, bus: sfxGain });
    },
    gotcha() {
      if (!ctx || sfxVol <= 0.005) return;
      // Comedic slide-whistle + playful wah horn!
      const t = ctx.currentTime;
      playTone({ freq: 440, slideTo: 820, dur: 0.11, type: 'triangle', vol: 0.2, bus: sfxGain, time: t });
      playTone({ freq: 680, slideTo: 260, dur: 0.22, type: 'triangle', vol: 0.22, bus: sfxGain, time: t + 0.1 });
    },
    doorFlee() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      [0, 0.06, 0.12, 0.18].forEach((off, i) => {
        playTone({ freq: 360 + i * 95, slideTo: 520 + i * 110, dur: 0.07, type: 'triangle', vol: 0.16, bus: sfxGain, time: t + off });
      });
    },
    spikePop() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 520, slideTo: 180, dur: 0.08, type: 'sawtooth', filterFreq: 1800, vol: 0.16, bus: sfxGain });
      playNoise({ filterFreq: 2600, dur: 0.05, vol: 0.18, bus: sfxGain });
    },
    crusherSlam() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 112, slideTo: 32, dur: 0.32, type: 'sawtooth', filterFreq: 420, vol: 0.32, bus: sfxGain });
      playNoise({ filterFreq: 420, filterEnd: 90, filterType: 'lowpass', dur: 0.28, vol: 0.26, bus: sfxGain });
    },
    lantern(isOn) {
      if (!ctx || sfxVol <= 0.005) return;
      if (isOn) {
        playTone({ freq: 540, slideTo: 920, dur: 0.17, type: 'sine', vol: 0.17, bus: sfxGain });
        playTone({ freq: 1080, slideTo: 1360, dur: 0.2, type: 'triangle', vol: 0.09, bus: sfxGain });
      } else {
        playNoise({ filterFreq: 1600, filterEnd: 380, dur: 0.14, vol: 0.12, bus: sfxGain });
        playTone({ freq: 440, slideTo: 210, dur: 0.14, type: 'triangle', vol: 0.11, bus: sfxGain });
      }
    },
    arrowFire() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 380, slideTo: 160, dur: 0.085, type: 'triangle', vol: 0.18, bus: sfxGain });
      playNoise({ filterFreq: 3100, filterEnd: 1100, dur: 0.13, vol: 0.15, bus: sfxGain });
    },
    arrowThunk() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 175, slideTo: 62, dur: 0.1, type: 'triangle', vol: 0.22, bus: sfxGain });
      playNoise({ filterFreq: 750, filterType: 'lowpass', dur: 0.06, vol: 0.11, bus: sfxGain });
    },
    ghostLaugh() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      [580, 510, 440].forEach((f, i) => {
        playTone({ freq: f, slideTo: f - 55, dur: 0.12, type: 'sine', vol: 0.1, atk: 0.015, bus: sfxGain, time: t + i * 0.11 });
      });
      playNoise({ filterFreq: 900, filterEnd: 1700, q: 3.0, dur: 0.34, vol: 0.11, bus: sfxGain, time: t });
    },
    ghostWhisper() { sfx.ghostLaugh(); },
    buttonClick() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 440, slideTo: 260, dur: 0.05, type: 'triangle', vol: 0.2, atk: 0.002, bus: sfxGain });
      playTone({ freq: 780, dur: 0.07, type: 'sine', vol: 0.12, atk: 0.002, bus: sfxGain });
    },
    decoyBuzzer() { sfx.gotcha(); },
    trapSnap() {
      if (!ctx || sfxVol <= 0.005) return;
      playNoise({ filterFreq: 2500, filterEnd: 460, dur: 0.09, vol: 0.24, bus: sfxGain });
      playTone({ freq: 300, slideTo: 70, dur: 0.12, type: 'sawtooth', filterFreq: 1200, vol: 0.18, bus: sfxGain });
    },
    crumble() {
      if (!ctx || sfxVol <= 0.005) return;
      playNoise({ filterFreq: 520, filterEnd: 160, filterType: 'lowpass', dur: 0.22, vol: 0.2, bus: sfxGain });
      playTone({ freq: 112, slideTo: 52, dur: 0.19, type: 'triangle', vol: 0.13, bus: sfxGain });
    },
    keySparkle() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      ['E6', 'G#6', 'B6', 'E7'].forEach((n, i) => {
        playTone({ freq: freq(n), dur: 0.26, type: 'sine', vol: 0.15, atk: 0.004, bus: sfxGain, time: t + i * 0.045 });
      });
    },
    gem() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      ['C6', 'E6', 'G6', 'B6', 'D7'].forEach((n, i) => {
        playTone({ freq: freq(n), dur: 0.34, type: 'sine', vol: 0.16 - i * 0.015, atk: 0.005, bus: sfxGain, time: t + i * 0.055 });
      });
    },
    hint() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      playTone({ freq: freq('E5'), dur: 0.16, type: 'sine', vol: 0.16, bus: sfxGain, time: t });
      playTone({ freq: freq('B5'), dur: 0.26, type: 'triangle', vol: 0.14, bus: sfxGain, time: t + 0.08 });
    },
    doorOpen() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      playNoise({ filterFreq: 320, filterEnd: 110, filterType: 'lowpass', dur: 0.32, vol: 0.16, bus: sfxGain, time: t });
      ['D5', 'F#5', 'A5', 'D6'].forEach((n, i) => {
        playTone({ freq: freq(n), dur: 0.28, type: 'triangle', vol: 0.14, bus: sfxGain, time: t + 0.06 + i * 0.065 });
      });
    },
    spring() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 170, slideTo: 740, dur: 0.24, type: 'triangle', vol: 0.25, bus: sfxGain });
    },
    portal() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 340, slideTo: 940, dur: 0.24, type: 'sine', vol: 0.16, bus: sfxGain });
      playTone({ freq: 680, slideTo: 240, dur: 0.24, type: 'triangle', vol: 0.11, bus: sfxGain });
    },
    death() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      playTone({ freq: 320, slideTo: 72, dur: 0.28, type: 'triangle', vol: 0.24, bus: sfxGain, time: t });
      playNoise({ filterFreq: 950, filterEnd: 220, dur: 0.18, vol: 0.16, bus: sfxGain, time: t });
    },
    victory() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      [['C5',0,0.13],['E5',0.08,0.13],['G5',0.16,0.13],['C6',0.26,0.44],['G5',0.26,0.38],['E5',0.26,0.34]]
        .forEach(([n,o,d]) => playTone({ freq: freq(n), dur: d, type: 'triangle', vol: 0.18, atk: 0.005, bus: sfxGain, time: t + o }));
    },
    bossHit() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 118, slideTo: 38, dur: 0.38, type: 'sawtooth', vol: 0.28, filterFreq: 720, bus: sfxGain });
      playNoise({ filterFreq: 1100, filterEnd: 240, dur: 0.24, vol: 0.2, bus: sfxGain });
    },
    uiClick() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 580, slideTo: 430, dur: 0.045, type: 'sine', vol: 0.12, atk: 0.002, bus: sfxGain });
    }
  };

  function playSfx(name, arg) {
    if (!unlocked) return;
    if (sfx[name]) sfx[name](arg);
  }

  return {
    unlock,
    setVolumes,
    getSfxVolume: () => sfxVol,
    getMusicVolume: () => musicVol,
    playMusic,
    setPaused,
    playSfx
  };
})();
