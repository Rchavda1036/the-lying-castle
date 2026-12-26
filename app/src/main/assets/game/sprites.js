/**
 * The Lying Castle — Offscreen Procedural Sprite & Tileset Baker (100% Offline)
 * Pre-bakes crisp, textured gothic-cartoon stone tiles, mossy ledges, bridges,
 * portcullis gates, ornate doors, gargoyle crushers, arrow statues, crates,
 * shields, keys, chests, levers, spikes, banners, and chains onto offscreen canvases.
 */
window.TLCSprites = (function () {
  const T = 40;
  const cache = {};
  let ready = false;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function drawStoneTile(variant, mossy) {
    const c = makeCanvas(T, T);
    const ctx = c.getContext('2d');

    // Deep mortar base
    ctx.fillStyle = '#1b1526';
    ctx.fillRect(0, 0, T, T);

    // Individual ashlar brick pattern
    const bricks = variant % 2 === 0
      ? [[1, 1, 22, 17], [25, 1, 14, 17], [1, 20, 12, 19], [15, 20, 24, 19]]
      : [[1, 1, 15, 17], [18, 1, 21, 17], [1, 20, 24, 19], [27, 20, 12, 19]];

    bricks.forEach(([x, y, w, h], bi) => {
      const n = hash(variant * 17 + bi * 3.1);
      const r = 68 + Math.floor(n * 18);
      const g = 58 + Math.floor(n * 16);
      const b = 92 + Math.floor(n * 22);

      // Base fill
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, w, h);

      // Top/left warm bevel highlight
      ctx.fillStyle = `rgba(210,198,238,${0.18 + n * 0.08})`;
      ctx.fillRect(x, y, w, 2);
      ctx.fillRect(x, y, 2, h);

      // Bottom/right shadow bevel
      ctx.fillStyle = 'rgba(12,8,20,0.42)';
      ctx.fillRect(x, y + h - 2, w, 2);
      ctx.fillRect(x + w - 2, y, 2, h);

      // Weathering grain speckles
      for (let s = 0; s < 5; s++) {
        const sx = x + 3 + Math.floor(hash(variant * 41 + bi * 11 + s * 7) * (w - 6));
        const sy = y + 3 + Math.floor(hash(variant * 29 + bi * 13 + s * 5) * (h - 6));
        ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(10,6,18,0.22)';
        ctx.fillRect(sx, sy, 2, 2);
      }
    });

    // Optional hairline crack on variant 3
    if (variant === 3) {
      ctx.strokeStyle = 'rgba(12,8,20,0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(11, 4);
      ctx.lineTo(15, 13);
      ctx.lineTo(12, 22);
      ctx.lineTo(18, 30);
      ctx.stroke();
    }

    // Lush mossy top rim
    if (mossy) {
      ctx.fillStyle = '#33594a';
      ctx.fillRect(0, 0, T, 6);
      ctx.fillStyle = '#53996d';
      ctx.fillRect(0, 0, T, 3);
      // Hanging moss tufts
      for (let mx = 2; mx < T - 2; mx += 7) {
        const mh = 3 + Math.floor(hash(variant * 9 + mx) * 7);
        ctx.fillStyle = mx % 14 === 2 ? '#6ec485' : '#407a5a';
        ctx.fillRect(mx, 3, 4, mh);
      }
    }
    return c;
  }

  function bakeCrumble() {
    const c = makeCanvas(T, T);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#24171c';
    ctx.fillRect(0, 0, T, T);
    ctx.fillStyle = '#735a5e';
    ctx.fillRect(2, 2, T - 4, T - 4);
    ctx.fillStyle = '#9c8284';
    ctx.fillRect(2, 2, T - 4, 4);
    ctx.fillStyle = '#402c32';
    ctx.fillRect(2, T - 6, T - 4, 4);

    // Distinct jagged fracture lines (fair tell!)
    ctx.strokeStyle = '#180d12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(9, 1); ctx.lineTo(16, 15); ctx.lineTo(11, 27); ctx.lineTo(19, 39);
    ctx.moveTo(28, 1); ctx.lineTo(24, 18); ctx.lineTo(31, 28); ctx.lineTo(26, 39);
    ctx.moveTo(15, 16); ctx.lineTo(24, 19);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,215,175,0.28)';
    ctx.fillRect(10, 4, 2, 2);
    ctx.fillRect(29, 8, 2, 2);
    return c;
  }

  function bakeBridge() {
    const c = makeCanvas(T, 20);
    const ctx = c.getContext('2d');
    // Timber planks
    for (let x = 0; x < T; x += 10) {
      ctx.fillStyle = (x / 10) % 2 === 0 ? '#7d4f32' : '#6e4429';
      ctx.fillRect(x, 2, 9, 13);
      ctx.fillStyle = '#a8724b';
      ctx.fillRect(x, 2, 9, 3);
      ctx.fillStyle = '#361f12';
      ctx.fillRect(x, 12, 9, 3);
      // Iron nails
      ctx.fillStyle = '#cbd2d9';
      ctx.fillRect(x + 2, 5, 2, 2);
      ctx.fillRect(x + 5, 9, 2, 2);
    }
    // Lower dark rail beam
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(0, 15, T, 5);
    return c;
  }

  function bakeIce() {
    const c = makeCanvas(T, T);
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, T);
    g.addColorStop(0, '#c4f1ff');
    g.addColorStop(0.28, '#66bfe6');
    g.addColorStop(1, '#2b6696');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, T, T);

    // Glossy diagonal crystal facets
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.beginPath();
    ctx.moveTo(4, 0); ctx.lineTo(14, 0); ctx.lineTo(0, 26); ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(24, 0); ctx.lineTo(31, 0); ctx.lineTo(12, 40); ctx.lineTo(5, 40);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fillRect(0, 0, T, 4);
    ctx.strokeStyle = 'rgba(20,55,90,0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, T - 1.5, T - 1.5);
    return c;
  }

  function bakeCrate() {
    const c = makeCanvas(44, 44);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3a2214';
    ctx.fillRect(0, 0, 44, 44);
    ctx.fillStyle = '#8b5a34';
    ctx.fillRect(3, 3, 38, 38);
    // Plank lines
    ctx.fillStyle = '#5e3a1f';
    ctx.fillRect(3, 14, 38, 2);
    ctx.fillRect(3, 27, 38, 2);
    // Diagonal brace
    ctx.strokeStyle = '#6f4524';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(7, 37); ctx.lineTo(37, 7);
    ctx.stroke();
    ctx.strokeStyle = '#b57b4a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, 35); ctx.lineTo(35, 6);
    ctx.stroke();
    // Outer frame bevel
    ctx.strokeStyle = '#a87042';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, 38, 38);
    // Corner iron rivets
    ctx.fillStyle = '#4e5663';
    [[6,6],[34,6],[6,34],[34,34]].forEach(([x,y]) => {
      ctx.fillRect(x, y, 4, 4);
      ctx.fillStyle = '#c0cad6';
      ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = '#4e5663';
    });
    return c;
  }

  function bakeStoneShield() {
    const c = makeCanvas(44, 44);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2c3442';
    ctx.fillRect(0, 0, 44, 44);
    ctx.fillStyle = '#66758c';
    ctx.fillRect(3, 3, 38, 38);
    ctx.fillStyle = '#8f9fb5';
    ctx.fillRect(3, 3, 38, 4);
    ctx.fillStyle = '#444e61';
    ctx.fillRect(3, 37, 38, 4);
    // Heraldic iron shield emblem
    ctx.fillStyle = '#d4a348';
    ctx.beginPath();
    ctx.moveTo(22, 10);
    ctx.lineTo(32, 15);
    ctx.lineTo(30, 27);
    ctx.lineTo(22, 34);
    ctx.lineTo(14, 27);
    ctx.lineTo(12, 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#283140';
    ctx.beginPath();
    ctx.moveTo(22, 14);
    ctx.lineTo(28, 17);
    ctx.lineTo(27, 25);
    ctx.lineTo(22, 30);
    ctx.lineTo(17, 25);
    ctx.lineTo(16, 17);
    ctx.closePath();
    ctx.fill();
    // Rivets
    ctx.fillStyle = '#dbe4ee';
    [[6,6],[36,6],[6,36],[36,36]].forEach(([x,y]) => ctx.fillRect(x, y, 2, 2));
    return c;
  }

  function bakeCrusher() {
    const c = makeCanvas(80, 64);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1b1424';
    ctx.fillRect(0, 0, 80, 64);
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#5a506b');
    g.addColorStop(1, '#362d45');
    ctx.fillStyle = g;
    ctx.fillRect(2, 2, 76, 56);

    // Iron straps
    ctx.fillStyle = '#2a2a38';
    ctx.fillRect(2, 10, 76, 8);
    ctx.fillRect(2, 42, 76, 8);
    ctx.fillStyle = '#8b95a6';
    for (let x = 10; x < 74; x += 14) {
      ctx.fillRect(x, 12, 4, 4);
      ctx.fillRect(x, 44, 4, 4);
    }

    // Angry carved stone face (fair comedic tell!)
    ctx.fillStyle = '#20182b';
    ctx.fillRect(18, 22, 14, 10);
    ctx.fillRect(48, 22, 14, 10);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(22, 25, 6, 4);
    ctx.fillRect(52, 25, 6, 4);
    ctx.fillStyle = '#20182b';
    ctx.fillRect(24, 36, 32, 4);

    // Warning teeth bottom edge
    ctx.fillStyle = '#f2b84b';
    for (let x = 4; x < 76; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, 56);
      ctx.lineTo(x + 6, 64);
      ctx.lineTo(x + 12, 56);
      ctx.closePath();
      ctx.fill();
    }
    return c;
  }

  function bakeDoor(kind) {
    const c = makeCanvas(64, 86);
    const ctx = c.getContext('2d');
    // Outer stone archway
    ctx.fillStyle = kind === 'fake' ? '#574363' : '#3a2e4d';
    ctx.beginPath();
    ctx.roundRect(0, 0, 64, 86, [32, 32, 0, 0]);
    ctx.fill();
    // Carved keystone segments
    ctx.strokeStyle = '#1b1426';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(1, 1, 62, 84, [31, 31, 0, 0]);
    ctx.stroke();
    ctx.fillStyle = '#6f5c87';
    ctx.fillRect(26, 2, 12, 9);

    if (kind === 'open') {
      // Radiant golden portal exit!
      const dg = ctx.createLinearGradient(0, 12, 0, 86);
      dg.addColorStop(0, '#fff7cc');
      dg.addColorStop(0.5, '#f2b84b');
      dg.addColorStop(1, '#c97622');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.roundRect(9, 12, 46, 74, [23, 23, 0, 0]);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.roundRect(15, 19, 14, 54, [8, 8, 0, 0]);
      ctx.fill();
    } else if (kind === 'fake') {
      // Painted-on flat door subtle tell: crooked brush streaks & paper seam
      ctx.fillStyle = '#694154';
      ctx.beginPath();
      ctx.roundRect(9, 12, 46, 74, [23, 23, 0, 0]);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,145,170,0.22)';
      ctx.fillRect(14, 28, 36, 4);
      ctx.fillRect(16, 46, 30, 3);
      ctx.fillStyle = '#2d1a26';
      ctx.fillRect(12, 16, 4, 4);
      ctx.fillRect(48, 16, 4, 4);
      ctx.fillStyle = '#d8b4c4';
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT?', 32, 58);
    } else {
      // Ornate locked timber & iron-banded door
      ctx.fillStyle = '#4e2f1f';
      ctx.beginPath();
      ctx.roundRect(9, 12, 46, 74, [23, 23, 0, 0]);
      ctx.fill();
      // Vertical planks
      ctx.fillStyle = '#331d12';
      ctx.fillRect(23, 14, 2, 72);
      ctx.fillRect(39, 14, 2, 72);
      // Forged iron bands
      ctx.fillStyle = '#3b4252';
      ctx.fillRect(9, 34, 46, 7);
      ctx.fillRect(9, 60, 46, 7);
      // Rivets
      ctx.fillStyle = '#b4c0d1';
      [14, 30, 46].forEach(rx => {
        ctx.fillRect(rx, 36, 3, 3);
        ctx.fillRect(rx, 62, 3, 3);
      });
      // Golden padlock
      ctx.fillStyle = '#f2b84b';
      ctx.fillRect(23, 45, 18, 15);
      ctx.strokeStyle = '#ffd97d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(32, 45, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#1b1426';
      ctx.fillRect(30, 50, 4, 6);
    }
    return c;
  }

  function bakeBanner() {
    const c = makeCanvas(34, 84);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(0, 0, 34, 6);
    ctx.fillStyle = '#80233a';
    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.lineTo(30, 6);
    ctx.lineTo(30, 72);
    ctx.lineTo(17, 84);
    ctx.lineTo(4, 72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Golden diamond emblem
    ctx.fillStyle = '#f2b84b';
    ctx.beginPath();
    ctx.moveTo(17, 22);
    ctx.lineTo(25, 36);
    ctx.lineTo(17, 50);
    ctx.lineTo(9, 36);
    ctx.closePath();
    ctx.fill();
    return c;
  }

  function bakeChain() {
    const c = makeCanvas(16, 40);
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#534a66';
    ctx.lineWidth = 3;
    for (let y = 0; y < 40; y += 12) {
      ctx.beginPath();
      ctx.ellipse(8, y + 6, 4, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(220,210,245,0.22)';
      ctx.fillRect(5, y + 2, 2, 3);
    }
    return c;
  }

  function bakeShooter(dir) {
    const c = makeCanvas(36, 36);
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.translate(18, 18);
    if (dir === 'right') ctx.scale(-1, 1);
    else if (dir === 'down') ctx.rotate(-Math.PI / 2);
    else if (dir === 'up') ctx.rotate(Math.PI / 2);
    ctx.translate(-18, -18);

    // Carved stone gargoyle block facing LEFT
    ctx.fillStyle = '#251d33';
    ctx.fillRect(0, 0, 36, 36);
    ctx.fillStyle = '#5c4e70';
    ctx.fillRect(2, 2, 32, 32);
    ctx.fillStyle = '#8b7ca3';
    ctx.fillRect(2, 2, 32, 4);
    // Angry brow
    ctx.fillStyle = '#312640';
    ctx.beginPath();
    ctx.moveTo(4, 8); ctx.lineTo(22, 13); ctx.lineTo(4, 15);
    ctx.closePath();
    ctx.fill();
    // Glowing eye
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(9, 10, 5, 4);
    // Dark arrow mouth slit
    ctx.fillStyle = '#09060f';
    ctx.fillRect(1, 17, 18, 10);
    ctx.fillStyle = '#d4a348';
    ctx.fillRect(18, 17, 4, 10);
    ctx.restore();
    return c;
  }

  function bakeChest(mimic) {
    const c = makeCanvas(44, 34);
    const ctx = c.getContext('2d');
    // Shadow base
    ctx.fillStyle = '#3b2112';
    ctx.fillRect(2, 10, 40, 24);
    ctx.fillStyle = '#7c4c24';
    ctx.fillRect(4, 14, 36, 18);
    // Arched lid
    ctx.fillStyle = '#9c6430';
    ctx.beginPath();
    ctx.roundRect(2, 2, 40, 14, [8, 8, 2, 2]);
    ctx.fill();
    // Brass bands
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(8, 2, 5, 30);
    ctx.fillRect(31, 2, 5, 30);
    ctx.fillStyle = '#ffd97d';
    ctx.fillRect(18, 11, 8, 9);
    if (mimic) {
      // Subtle peeking sharp teeth tell!
      ctx.fillStyle = '#14080e';
      ctx.fillRect(6, 13, 32, 5);
      ctx.fillStyle = '#ffffff';
      for (let tx = 8; tx < 34; tx += 6) {
        ctx.beginPath();
        ctx.moveTo(tx, 13);
        ctx.lineTo(tx + 3, 17);
        ctx.lineTo(tx + 6, 13);
        ctx.fill();
      }
    }
    return c;
  }

  function init() {
    if (ready) return cache;
    cache.stone = [
      drawStoneTile(0, false),
      drawStoneTile(1, false),
      drawStoneTile(2, false),
      drawStoneTile(3, false)
    ];
    cache.stoneMoss = [
      drawStoneTile(0, true),
      drawStoneTile(1, true),
      drawStoneTile(2, true),
      drawStoneTile(3, true)
    ];
    cache.crumble = bakeCrumble();
    cache.bridge = bakeBridge();
    cache.ice = bakeIce();
    cache.crate = bakeCrate();
    cache.stoneShield = bakeStoneShield();
    cache.crusher = bakeCrusher();
    cache.doorLocked = bakeDoor('locked');
    cache.doorOpen = bakeDoor('open');
    cache.doorFake = bakeDoor('fake');
    cache.banner = bakeBanner();
    cache.chain = bakeChain();
    cache.shooterLeft = bakeShooter('left');
    cache.shooterRight = bakeShooter('right');
    cache.shooterDown = bakeShooter('down');
    cache.shooterUp = bakeShooter('up');
    cache.chest = bakeChest(false);
    cache.chestMimic = bakeChest(true);
    ready = true;
    return cache;
  }

  function get(name) {
    if (!ready) init();
    return cache[name];
  }

  return { init, get, TILE: T };
})();
