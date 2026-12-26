import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const castlesDir = path.join(root, 'app/src/main/assets/game/castles');
const gameDir = path.join(root, 'app/src/main/assets/game');

const errors = [];
const sandbox = {
  window: { TLC_CASTLES: [] },
  console
};
vm.createContext(sandbox);

// Syntax-check all core JS engine files
const coreFiles = ['storage.js', 'audio.js', 'input.js', 'engine.js', 'ui.js', 'main.js'];
for (const file of coreFiles) {
  const full = path.join(gameDir, file);
  const code = fs.readFileSync(full, 'utf8');
  try {
    new vm.Script(code, { filename: file });
  } catch (err) {
    errors.push(`Syntax error in ${file}: ${err.message}`);
  }
}

// Load castle1.js through castle10.js
for (let i = 1; i <= 10; i++) {
  const file = `castle${i}.js`;
  const full = path.join(castlesDir, file);
  if (!fs.existsSync(full)) {
    errors.push(`Missing castle file: ${file}`);
    continue;
  }
  const code = fs.readFileSync(full, 'utf8');
  try {
    vm.runInContext(code, sandbox, { filename: file });
  } catch (err) {
    errors.push(`Runtime/syntax error in ${file}: ${err.message}`);
  }
}

const castles = sandbox.window.TLC_CASTLES;
if (!Array.isArray(castles) || castles.length !== 10) {
  errors.push(`Expected 10 registered castles, found ${castles ? castles.length : 0}`);
}

const c1 = castles[0];
if (!c1 || !c1.available) {
  errors.push('Castle 1 must exist and be marked available: true');
} else {
  if (!Array.isArray(c1.stages) || c1.stages.length !== 36) {
    errors.push(`Castle 1 must have exactly 36 stages, found ${c1.stages ? c1.stages.length : 0}`);
  } else {
    const seen = new Set();
    for (let idx = 0; idx < c1.stages.length; idx++) {
      const s = c1.stages[idx];
      const label = `Castle 1 Stage ${idx + 1}`;
      if (!s) { errors.push(`${label}: null/undefined`); continue; }
      if (s.stage !== idx + 1) errors.push(`${label}: expected stage=${idx + 1}, got ${s.stage}`);
      if (seen.has(s.stage)) errors.push(`${label}: duplicate stage number ${s.stage}`);
      seen.add(s.stage);

      if (!s.title || typeof s.title !== 'string') errors.push(`${label}: missing title`);
      if (!s.narrator || typeof s.narrator !== 'string') errors.push(`${label}: missing narrator line`);
      if (!s.spawn || typeof s.spawn.x !== 'number' || typeof s.spawn.y !== 'number') {
        errors.push(`${label}: invalid spawn`);
      }
      if (!s.gem || typeof s.gem.x !== 'number' || typeof s.gem.y !== 'number') {
        errors.push(`${label}: missing Truth Gem`);
      }
      if (!Array.isArray(s.doors) || s.doors.length === 0) {
        errors.push(`${label}: must have at least one door`);
      } else {
        const realDoors = s.doors.filter(d => !d.decoy);
        if (realDoors.length === 0) errors.push(`${label}: must have at least one real (non-decoy) exit door`);
      }
      if (!Array.isArray(s.hints) || s.hints.length !== 4) {
        errors.push(`${label}: must have exactly 4 hints, found ${s.hints ? s.hints.length : 0}`);
      } else {
        s.hints.forEach((h, hi) => {
          if (!h || typeof h !== 'string' || h.trim().length < 5) {
            errors.push(`${label}: hint ${hi + 1} is empty or too short`);
          }
        });
      }
      if (s.stage === 36 && !s.boss) {
        errors.push('Castle 1 Stage 36 must include the Boss encounter');
      }
    }
  }
}

for (let i = 1; i < 10; i++) {
  const c = castles[i];
  if (!c) {
    errors.push(`Castle ${i + 1} stub missing from TLC_CASTLES`);
  } else if (c.totalStages !== 36) {
    errors.push(`Castle ${i + 1} should declare totalStages: 36`);
  }
}

if (errors.length > 0) {
  console.error('VALIDATION FAILED:');
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}

console.log(`✅ Validation passed! Core scripts OK, 10 castles registered (360-stage architecture), Castle 1 has ${c1.stages.length}/36 handcrafted stages with 4 hints + Truth Gem + real exit door each.`);
