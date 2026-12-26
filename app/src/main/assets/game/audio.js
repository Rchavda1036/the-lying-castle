/**
 * The Lying Castle — Multi-Channel Procedural Web Audio Synthesizer (100% Offline)
 * Warm filtered instruments, catchy looping themes (Title/Map, Adventure, Arcane, Boss),
 * and punchy, non-harsh SFX with independent Music & SFX volume sliders.
 */
window.TLCAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let masterFilter = null;
  let musicGain = null;
  let sfxGain = null;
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
  function freq(n) {
    if (!n || n === '.') return 0;
    return NOTE_MAP[n] || 0;
  }

  function ensureCtx() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();

    masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 4200;
    masterFilter.Q.value = 0.7;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.005;
    comp.release.value = 0.12;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.9;

    musicGain = ctx.createGain();
    musicGain.gain.value = musicVol * 0.42;

    sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxVol * 0.65;

    musicGain.connect(masterFilter);
    sfxGain.connect(masterFilter);
    masterFilter.connect(comp);
    comp.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Reusable warm noise buffer for percussion & whooshes
    const len = Math.floor(ctx.sampleRate * 1.2);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }

  function unlock() {
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    if (!unlocked) {
      unlocked = true;
      if (currentTheme && !stepTimer && !paused) {
        startSequencer(currentTheme);
      }
    }
  }

  function setVolumes(music, sfx) {
    if (typeof music === 'number') {
      musicVol = Math.max(0, Math.min(1, music));
      if (musicGain && ctx) {
        musicGain.gain.setTargetAtTime(musicVol * 0.42, ctx.currentTime, 0.03);
      }
    }
    if (typeof sfx === 'number') {
      sfxVol = Math.max(0, Math.min(1, sfx));
      if (sfxGain && ctx) {
        sfxGain.gain.setTargetAtTime(sfxVol * 0.65, ctx.currentTime, 0.03);
      }
    }
  }

  function getSfxVolume() { return sfxVol; }
  function getMusicVolume() { return musicVol; }

  // Warm voice helpers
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
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t + dur);
    }

    let node = osc;
    if (opts.filterFreq) {
      const f = c.createBiquadFilter();
      f.type = opts.filterType || 'lowpass';
      f.frequency.setValueAtTime(opts.filterFreq, t);
      if (opts.filterEnd) {
        f.frequency.exponentialRampToValueAtTime(Math.max(80, opts.filterEnd), t + dur);
      }
      f.Q.value = opts.q || 1.2;
      osc.connect(f);
      node = f;
    }

    const peak = opts.vol || 0.18;
    const atk = opts.atk || 0.01;
    const rel = opts.rel || dur * 0.85;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atk + 0.02, rel));

    node.connect(g);
    g.connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.06);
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
    if (opts.filterEnd) {
      f.frequency.exponentialRampToValueAtTime(Math.max(80, opts.filterEnd), t + dur);
    }
    f.Q.value = opts.q || 1.0;

    const g = c.createGain();
    const peak = opts.vol || 0.18;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + (opts.atk || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(t, Math.random() * 0.4, dur + 0.03);
  }

  // Drum synth (warm, snappy, never harsh)
  function playKick(t, vol = 0.28) {
    playTone({ freq: 132, slideTo: 42, dur: 0.16, rel: 0.15, type: 'sine', vol, atk: 0.003, bus: musicGain, time: t });
    playNoise({ filterFreq: 260, filterEnd: 90, filterType: 'lowpass', dur: 0.04, vol: vol * 0.22, bus: musicGain, time: t });
  }
  function playSnare(t, vol = 0.14) {
    playNoise({ filterFreq: 1900, filterEnd: 900, filterType: 'bandpass', q: 0.9, dur: 0.095, vol, bus: musicGain, time: t });
    playTone({ freq: 195, slideTo: 110, dur: 0.07, type: 'triangle', vol: vol * 0.55, atk: 0.002, bus: musicGain, time: t });
  }
  function playHat(t, vol = 0.06, open = false) {
    playNoise({ filterFreq: 6800, filterType: 'highpass', q: 0.8, dur: open ? 0.12 : 0.038, vol, bus: musicGain, time: t });
  }

  // Catchy musical instrument voices
  function playLead(n, t, dur, style) {
    const f = freq(n);
    if (!f) return;
    if (style === 'title') {
      // Warm celesta / lute pluck
      playTone({ freq: f, dur: dur * 1.15, type: 'triangle', vol: 0.17, atk: 0.008, filterFreq: 2800, filterEnd: 1100, time: t });
      playTone({ freq: f * 2, dur: dur * 0.45, type: 'sine', vol: 0.045, atk: 0.004, time: t });
    } else if (style === 'adventure') {
      // Bright catchy flute-bell lead (super pleasant)
      playTone({ freq: f, dur: dur * 1.0, type: 'triangle', vol: 0.19, atk: 0.012, filterFreq: 3200, filterEnd: 1600, time: t });
      playTone({ freq: f, detune: 5, dur: dur * 0.9, type: 'sine', vol: 0.09, atk: 0.018, time: t });
    } else if (style === 'arcane') {
      // Magical bell / music-box
      playTone({ freq: f, dur: dur * 1.35, type: 'sine', vol: 0.17, atk: 0.006, time: t });
      playTone({ freq: f * 3, dur: dur * 0.32, type: 'sine', vol: 0.035, atk: 0.003, time: t });
    } else {
      // Boss warm brassy lead
      playTone({ freq: f, dur: dur * 0.92, type: 'sawtooth', vol: 0.12, atk: 0.01, filterFreq: 1600, filterEnd: 620, q: 1.8, time: t });
      playTone({ freq: f * 0.5, dur: dur * 0.9, type: 'triangle', vol: 0.11, atk: 0.008, time: t });
    }
  }

  function playBass(n, t, dur, style) {
    const f = freq(n);
    if (!f) return;
    playTone({
      freq: f,
      dur: dur * 0.88,
      type: style === 'boss' ? 'sawtooth' : 'triangle',
      vol: style === 'boss' ? 0.19 : 0.22,
      atk: 0.008,
      filterFreq: style === 'boss' ? 580 : 420,
      filterEnd: 160,
      time: t
    });
  }

  function playChord(notes, t, dur, vol = 0.065) {
    for (const n of notes) {
      const f = freq(n);
      if (!f) continue;
      playTone({
        freq: f,
        dur: dur * 1.05,
        type: 'sine',
        vol,
        atk: 0.04,
        rel: dur * 0.95,
        filterFreq: 1300,
        time: t
      });
    }
  }

  // 4 distinct 32-step looping themes
  const THEMES = {
    title: {
      bpm: 108,
      lead: [
        'D5','.','F5','A5','G5','.','F5','.','E5','.','D5','E5','F5','.','.','.',
        'A4','.','D5','F5','E5','.','C5','.','D5','.','E5','F5','E5','.','.','.'
      ],
      bass: [
        'D3','.','.','A2','D3','.','.','.','C3','.','.','G2','Bb2','.','.','.',
        'F2','.','.','C3','A2','.','.','.','G2','.','.','D3','A2','.','.','.'
      ],
      chords: {
        0: ['D4','F4','A4'], 8: ['C4','E4','G4'], 16: ['F4','A4','C5'], 24: ['G4','Bb4','D5'], 28: ['A3','C#4','E4']
      },
      drums: (i, t) => {
        if (i % 8 === 0) playKick(t, 0.16);
        if (i % 8 === 4) playHat(t, 0.045, true);
        if (i % 4 === 2) playHat(t, 0.032, false);
      }
    },
    adventure: {
      bpm: 132,
      lead: [
        'A4','.','C5','D5','E5','.','D5','C5','D5','.','E5','G5','E5','.','.','.',
        'F5','.','E5','D5','C5','.','D5','E5','A4','.','G4','A4','B4','.','G4','.',
        'A4','.','C5','E5','G5','.','F5','E5','D5','.','C5','D5','E5','.','.','.',
        'C5','.','D5','E5','F5','.','E5','D5','E5','.','B4','C5','A4','.','.','.'
      ],
      bass: [
        'A2','.','E2','.','A2','.','G2','.','F2','.','C3','.','C3','.','G2','.',
        'D3','.','A2','.','F2','.','C3','.','E2','.','B2','.','G2','.','E2','.',
        'A2','.','E2','.','C3','.','G2','.','D3','.','A2','.','E3','.','B2','.',
        'F2','.','C3','.','D3','.','A2','.','E2','.','E3','.','A2','.','E2','.'
      ],
      chords: {
        0: ['A3','C4','E4'], 8: ['F3','A3','C4'], 16: ['D3','F3','A3'], 24: ['E3','G3','B3'],
        32: ['A3','C4','E4'], 40: ['D3','F3','A3'], 48: ['F3','A3','C4'], 56: ['E3','G#3','B3']
      },
      drums: (i, t) => {
        if (i % 8 === 0 || i % 8 === 6) playKick(t, 0.24);
        if (i % 8 === 4) playSnare(t, 0.11);
        if (i % 2 === 1) playHat(t, 0.045, i % 8 === 7);
      }
    },
    arcane: {
      bpm: 112,
      lead: [
        'E5','.','G5','F#5','E5','.','B4','.','C5','.','D#5','E5','B4','.','.','.',
        'E5','.','A5','G5','F#5','.','E5','.','D#5','.','B4','F#5','E5','.','.','.'
      ],
      bass: [
        'E2','.','.','B2','E2','.','.','.','C3','.','.','G2','B2','.','.','.',
        'A2','.','.','E3','E2','.','.','.','B2','.','.','F#2','E2','.','.','.'
      ],
      chords: {
        0: ['E3','G3','B3'], 8: ['C3','E3','G3'], 16: ['A3','C4','E4'], 24: ['B3','D#4','F#4']
      },
      drums: (i, t) => {
        if (i % 8 === 0) playKick(t, 0.18);
        if (i % 4 === 2) playHat(t, 0.04, true);
        if (i % 8 === 6) playSnare(t, 0.06);
      }
    },
    boss: {
      bpm: 146,
      lead: [
        'D4','D4','F4','A4','Bb4','.','A4','G4','A4','.','F4','E4','D4','.','A3','.',
        'D4','D4','F4','A4','C5','.','Bb4','A4','G4','.','F4','G4','A4','.','.','.',
        'Bb4','.','A4','G4','F4','.','G4','A4','Bb4','.','C5','D5','C#5','.','A4','.',
        'D5','.','C5','Bb4','A4','.','G4','F4','E4','.','F4','E4','D4','.','.','.'
      ],
      bass: [
        'D2','D2','.','D2','D2','.','A2','G2','F2','.','F2','.','A2','.','G2','.',
        'D2','D2','.','D2','C2','.','C2','.','G2','.','F2','.','A2','.','A2','.',
        'Bb1','.','Bb1','.','F2','.','F2','.','G2','.','G2','.','A2','A2','E2','.',
        'D2','.','C2','.','Bb1','.','G2','.','A2','.','E2','.','D2','.','.','.'
      ],
      chords: {
        0: ['D3','F3','A3'], 8: ['Bb2','D3','F3'], 16: ['D3','F3','A3'], 24: ['G2','Bb2','D3'],
        32: ['Bb2','D3','F3'], 40: ['G2','Bb2','D3'], 48: ['D3','F3','A3'], 56: ['A2','C#3','E3']
      },
      drums: (i, t) => {
        if (i % 4 === 0 || i % 8 === 6) playKick(t, 0.3);
        if (i % 8 === 4 || i % 16 === 14) playSnare(t, 0.14);
        if (i % 2 === 1) playHat(t, 0.055, i % 8 === 3);
      }
    }
  };

  function startSequencer(themeKey) {
    stopSequencer();
    const theme = THEMES[themeKey] || THEMES.adventure;
    if (!ctx || paused) return;
    const stepMs = (60 / theme.bpm / 2) * 1000; // 8th notes
    const len = theme.lead.length;
    stepIndex = 0;

    const tick = () => {
      if (!ctx || paused || currentTheme !== themeKey) return;
      const now = ctx.currentTime + 0.02;
      const i = stepIndex % len;
      const stepSec = stepMs / 1000;

      if (musicVol > 0.005) {
        const l = theme.lead[i];
        if (l && l !== '.') playLead(l, now, stepSec * 1.4, themeKey);

        const b = theme.bass[i];
        if (b && b !== '.') playBass(b, now, stepSec * 1.6, themeKey);

        const ch = theme.chords[i];
        if (ch) playChord(ch, now, stepSec * 7.2, themeKey === 'boss' ? 0.05 : 0.065);

        if (theme.drums) theme.drums(i, now);
      }
      stepIndex++;
    };

    tick();
    stepTimer = setInterval(tick, stepMs);
  }

  function stopSequencer() {
    if (stepTimer) {
      clearInterval(stepTimer);
      stepTimer = null;
    }
  }

  function playMusic(themeKey) {
    if (currentTheme === themeKey && stepTimer) return;
    currentTheme = themeKey;
    if (unlocked && !paused) {
      startSequencer(themeKey);
    }
  }

  function setPaused(p) {
    paused = Boolean(p);
    if (paused) {
      stopSequencer();
    } else if (currentTheme && unlocked) {
      startSequencer(currentTheme);
    }
  }

  // Punchy SFX library
  const sfx = {
    footstep() {
      if (!ctx || sfxVol <= 0.005) return;
      const pitch = 210 + Math.random() * 85;
      playNoise({ filterFreq: pitch * 2.2, filterType: 'bandpass', q: 1.4, dur: 0.045, vol: 0.11 });
      playTone({ freq: pitch * 0.65, slideTo: 85, dur: 0.04, type: 'sine', vol: 0.08, bus: sfxGain });
    },
    jump() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 210, slideTo: 520, dur: 0.16, type: 'triangle', vol: 0.2, atk: 0.006, bus: sfxGain });
      playNoise({ filterFreq: 900, filterEnd: 2400, dur: 0.11, vol: 0.09, bus: sfxGain });
    },
    land() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 140, slideTo: 58, dur: 0.09, type: 'sine', vol: 0.18, bus: sfxGain });
      playNoise({ filterFreq: 420, filterType: 'lowpass', dur: 0.055, vol: 0.09, bus: sfxGain });
    },
    lantern(isOn) {
      if (!ctx || sfxVol <= 0.005) return;
      if (isOn) {
        playTone({ freq: 520, slideTo: 880, dur: 0.18, type: 'sine', vol: 0.16, bus: sfxGain });
        playTone({ freq: 1040, slideTo: 1320, dur: 0.22, type: 'triangle', vol: 0.09, bus: sfxGain });
      } else {
        playNoise({ filterFreq: 1600, filterEnd: 400, dur: 0.14, vol: 0.12, bus: sfxGain });
        playTone({ freq: 440, slideTo: 210, dur: 0.14, type: 'triangle', vol: 0.11, bus: sfxGain });
      }
    },
    arrowFire() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 340, slideTo: 150, dur: 0.09, type: 'triangle', vol: 0.18, bus: sfxGain });
      playNoise({ filterFreq: 2800, filterEnd: 1100, dur: 0.14, vol: 0.15, bus: sfxGain });
    },
    arrowThunk() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 165, slideTo: 65, dur: 0.1, type: 'triangle', vol: 0.22, bus: sfxGain });
      playNoise({ filterFreq: 750, filterType: 'lowpass', dur: 0.06, vol: 0.11, bus: sfxGain });
    },
    ghostWhisper() {
      if (!ctx || sfxVol <= 0.005) return;
      playNoise({ filterFreq: 680, filterEnd: 1850, q: 3.2, dur: 0.36, vol: 0.15, atk: 0.08, bus: sfxGain });
      playTone({ freq: 520, slideTo: 430, dur: 0.32, type: 'sine', vol: 0.07, atk: 0.07, bus: sfxGain });
    },
    buttonClick() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 420, slideTo: 260, dur: 0.055, type: 'triangle', vol: 0.2, atk: 0.002, bus: sfxGain });
      playTone({ freq: 760, dur: 0.07, type: 'sine', vol: 0.11, atk: 0.002, bus: sfxGain });
    },
    trapSnap() {
      if (!ctx || sfxVol <= 0.005) return;
      playNoise({ filterFreq: 2400, filterEnd: 500, dur: 0.09, vol: 0.24, bus: sfxGain });
      playTone({ freq: 290, slideTo: 72, dur: 0.11, type: 'sawtooth', vol: 0.16, filterFreq: 1100, bus: sfxGain });
    },
    decoyBuzzer() {
      if (!ctx || sfxVol <= 0.005) return;
      // Playful comedic squeak/wah (funny, never grating)
      playTone({ freq: 310, slideTo: 215, dur: 0.14, type: 'triangle', vol: 0.2, filterFreq: 900, bus: sfxGain });
      playTone({ freq: 230, slideTo: 165, dur: 0.16, type: 'triangle', vol: 0.16, filterFreq: 750, bus: sfxGain, time: ctx.currentTime + 0.1 });
    },
    crumble() {
      if (!ctx || sfxVol <= 0.005) return;
      playNoise({ filterFreq: 480, filterEnd: 160, filterType: 'lowpass', dur: 0.22, vol: 0.19, bus: sfxGain });
      playTone({ freq: 110, slideTo: 55, dur: 0.18, type: 'triangle', vol: 0.12, bus: sfxGain });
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
      playTone({ freq: freq('E5'), dur: 0.18, type: 'sine', vol: 0.16, bus: sfxGain, time: t });
      playTone({ freq: freq('B5'), dur: 0.28, type: 'triangle', vol: 0.14, bus: sfxGain, time: t + 0.08 });
    },
    doorOpen() {
      if (!ctx || sfxVol <= 0.005) return;
      playNoise({ filterFreq: 320, filterEnd: 120, filterType: 'lowpass', dur: 0.35, vol: 0.16, bus: sfxGain });
      playTone({ freq: freq('D5'), dur: 0.24, type: 'triangle', vol: 0.12, bus: sfxGain, time: ctx.currentTime + 0.08 });
      playTone({ freq: freq('A5'), dur: 0.32, type: 'sine', vol: 0.14, bus: sfxGain, time: ctx.currentTime + 0.16 });
    },
    spring() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 180, slideTo: 690, dur: 0.24, type: 'triangle', vol: 0.24, bus: sfxGain });
    },
    portal() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 340, slideTo: 920, dur: 0.26, type: 'sine', vol: 0.16, bus: sfxGain });
      playTone({ freq: 680, slideTo: 260, dur: 0.26, type: 'triangle', vol: 0.1, bus: sfxGain });
    },
    death() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      playTone({ freq: 290, slideTo: 82, dur: 0.26, type: 'triangle', vol: 0.22, bus: sfxGain, time: t });
      playNoise({ filterFreq: 900, filterEnd: 220, dur: 0.18, vol: 0.14, bus: sfxGain, time: t });
    },
    victory() {
      if (!ctx || sfxVol <= 0.005) return;
      const t = ctx.currentTime;
      const notes = [
        ['C5', 0.00, 0.14], ['E5', 0.09, 0.14], ['G5', 0.18, 0.14],
        ['C6', 0.28, 0.42], ['G5', 0.28, 0.38]
      ];
      for (const [n, off, dur] of notes) {
        playTone({ freq: freq(n), dur, type: 'triangle', vol: 0.19, atk: 0.006, bus: sfxGain, time: t + off });
      }
    },
    bossHit() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 118, slideTo: 42, dur: 0.38, type: 'sawtooth', vol: 0.26, filterFreq: 680, bus: sfxGain });
      playNoise({ filterFreq: 1100, filterEnd: 280, dur: 0.22, vol: 0.18, bus: sfxGain });
    },
    uiClick() {
      if (!ctx || sfxVol <= 0.005) return;
      playTone({ freq: 580, slideTo: 440, dur: 0.045, type: 'sine', vol: 0.12, atk: 0.002, bus: sfxGain });
    }
  };

  function playSfx(name, arg) {
    if (!unlocked) return;
    const fn = sfx[name];
    if (fn) fn(arg);
  }

  return {
    unlock,
    setVolumes,
    getSfxVolume,
    getMusicVolume,
    playMusic,
    setPaused,
    playSfx
  };
})();
