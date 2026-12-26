import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const castlesDir = path.join(root, 'app/src/main/assets/game/castles');
const gameDir = path.join(root, 'app/src/main/assets/game');

const errors = [];
const sandbox = { window: { TLC_CASTLES: [] }, console };
vm.createContext(sandbox);

const coreFiles = ['storage.js', 'audio.js', 'input.js', 'sprites.js', 'engine.js', 'ui.js', 'main.js'];
for (const file of coreFiles) {
  const code = fs.readFileSync(path.join(gameDir, file), 'utf8');
  try {
    new vm.Script(code, { filename: file });
  } catch (err) {
    errors.push(`Syntax error in ${file}: ${err.message}`);
  }
}

for (let i = 1; i <= 10; i++) {
  const file = `castle${i}.js`;
  const full = path.join(castlesDir, file);
  if (!fs.existsSync(full)) { errors.push(`Missing ${file}`); continue; }
  try {
    vm.runInContext(fs.readFileSync(full, 'utf8'), sandbox, { filename: file });
  } catch (err) {
    errors.push(`Error in ${file}: ${err.message}`);
  }
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const castles = sandbox.window.TLC_CASTLES;
if (!Array.isArray(castles) || castles.length !== 10) {
  errors.push(`Expected 10 castles, found ${castles ? castles.length : 0}`);
}

const c1 = castles[0];
if (!c1 || !c1.available || !Array.isArray(c1.stages) || c1.stages.length !== 36) {
  errors.push(`Castle 1 must be available with exactly 36 stages`);
} else {
  const seen = new Set();
  for (let i = 0; i < c1.stages.length; i++) {
    const s = c1.stages[i];
    const lbl = `Stage ${i + 1}`;
    if (!s || s.stage !== i + 1 || seen.has(s.stage)) {
      errors.push(`${lbl}: invalid or duplicate stage number`);
      continue;
    }
    seen.add(s.stage);

    if (!s.title || !s.narrator) errors.push(`${lbl}: missing title or narrator`);
    if (!s.spawn || s.spawn.x < 40 || s.spawn.x > 1200 || s.spawn.y < 40 || s.spawn.y > 680) {
      errors.push(`${lbl}: spawn out of 1280x720 bounds`);
    } else {
      const spRect = { x: s.spawn.x, y: s.spawn.y, w: 28, h: 42 };
      for (const sol of s.solids || []) {
        if (sol.active !== false && overlap(spRect, sol)) {
          errors.push(`${lbl}: spawn overlaps solid (${sol.x},${sol.y},${sol.w},${sol.h})`);
        }
      }
    }

    if (!s.gem || s.gem.x < 40 || s.gem.x > 1240 || s.gem.y < 40 || s.gem.y > 660) {
      errors.push(`${lbl}: missing or out-of-bounds Truth Gem`);
    }

    if (!Array.isArray(s.doors) || s.doors.length === 0) {
      errors.push(`${lbl}: missing doors`);
    } else {
      const realDoors = s.doors.filter(d => !d.decoy);
      if (realDoors.length === 0) errors.push(`${lbl}: must contain at least one real door`);
      for (const d of s.doors) {
        if (d.x < 40 || d.x + (d.w || 64) > 1240 || d.y < 40 || d.y + (d.h || 86) > 680) {
          errors.push(`${lbl}: door out of 1280x720 bounds (${d.x},${d.y})`);
        }
      }
      // Anti 1-second-clear guard: every stage must require locking/triggers/puzzles/settings/boss
      const hasLockOrTwist = realDoors.some(d => d.locked || d.running || d.hidden) ||
        (s.triggers && s.triggers.length > 0) ||
        (s.settingsTricks && s.settingsTricks.length > 0) ||
        Boolean(s.boss);
      if (!hasLockOrTwist) errors.push(`${lbl}: unobstructed door detected (violates anti-1-second-clear rule)`);
    }

    // Validate targetId references
    const ids = new Set(['GRAVITY', 'BOSS']);
    for (const arr of [s.solids, s.spikes, s.doors, s.shooters, s.ghosts, s.crushers, s.hudBlocks]) {
      for (const item of arr || []) if (item.id) ids.add(item.id);
    }
    const checkAction = (a) => {
      if (a && a.targetId && !ids.has(a.targetId)) errors.push(`${lbl}: orphan targetId '${a.targetId}'`);
      if (a && a.fakeId && !ids.has(a.fakeId)) errors.push(`${lbl}: orphan fakeId '${a.fakeId}'`);
      if (a && a.realId && !ids.has(a.realId)) errors.push(`${lbl}: orphan realId '${a.realId}'`);
    };
    for (const arr of [s.plates, s.buttons, s.levers, s.keys, s.settingsTricks]) {
      for (const item of arr || []) {
        if (!item.decoy) checkAction(item);
        if (item.actions) item.actions.forEach(checkAction);
      }
    }
    for (const tr of s.triggers || []) {
      checkAction(tr);
      if (tr.actions) tr.actions.forEach(checkAction);
    }

    if (!Array.isArray(s.hints) || s.hints.length !== 4 || s.hints.some(h => !h || h.trim().length < 5)) {
      errors.push(`${lbl}: must have exactly 4 non-empty progressive hints`);
    }
    if (s.stage === 36 && (!s.boss || !s.crystals || s.crystals.length !== 3)) {
      errors.push('Stage 36 must feature The Lying Warden boss and 3 Lie Crystals');
    }
  }
}

if (errors.length > 0) {
  console.error('VALIDATION FAILED:');
  errors.forEach(e => console.error('  -', e));
  process.exit(1);
}
console.log('✅ Overhaul validation PASSED! Core scripts (incl. sprites.js) OK, 10 castles registered, all 36 multi-step Castle 1 stages pass bounds, trigger targetId, anti-1-second-clear, Truth Gem, and 4-hint checks!');
