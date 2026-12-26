/**
 * Castle 1: The Welcome Keep — OVERHAULED (Stages 1–36 on 1280×720)
 * Zero 1-second clears! Zero generators! Every single stage is an individually
 * hand-designed multi-floor dungeon room requiring 2–4 clever steps/discoveries,
 * reactive betrayals, hanging chains, banners, torches, a hidden Truth Gem,
 * and 4 handcrafted progressive hints.
 */
(function () {
  const WL = { x: 0, y: 0, w: 40, h: 720 };
  const WR = { x: 1240, y: 0, w: 40, h: 720 };
  const CEIL = { x: 0, y: 0, w: 1280, h: 40 };
  const FLOOR = (x, w, extra) => Object.assign({ x, y: 600, w, h: 120 }, extra || {});
  const LEDGE = (x, y, w, h, extra) => Object.assign({ x, y, w, h: h || 24 }, extra || {});
  const BRIDGE = (x, y, w, extra) => Object.assign({ x, y, w, h: 20, oneWay: true, style: 'bridge' }, extra || {});
  const GATE = (x, y, h, id, extra) => Object.assign({ x, y, w: 28, h, id, style: 'gate' }, extra || {});
  const ROOM = (list) => [WL, WR, CEIL].concat(list || []);
  const DOOR = (x, y, extra) => Object.assign({ x, y, w: 64, h: 86 }, extra || {});
  const TORCHES = (...xs) => xs.map(x => ({ x, y: 240 }));
  const BANNERS = (...xs) => xs.map(x => ({ x, y: 40 }));
  const CHAINS = (...xs) => xs.map(x => ({ x, y: 40, h: 150 }));
  const H = (a, b, c) => [a, b, c, 'Skip & Go to Next Stage'];

  const stages = [
    // ==================== STAGE 1: Multi-floor lever bridge + foam fake-out + upper key ====================
    {
      stage: 1,
      title: 'The Grand Welcome Lie',
      theme: 'adventure',
      narrator: 'Welcome! Step 1: pull the brass lever. Step 2: stop trusting signs.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 480), FLOOR(720, 560),
        BRIDGE(480, 600, 240, { id: 'br1', active: false }),
        LEDGE(120, 490, 140, 24, { oneWay: true }),
        LEDGE(290, 385, 160, 24, { oneWay: true }),
        LEDGE(500, 290, 260, 28, { moss: true }),
        LEDGE(880, 390, 160, 24, { oneWay: true })
      ]),
      banners: BANNERS(160, 620, 1080),
      chains: CHAINS(420, 860),
      torches: TORCHES(180, 480, 800, 1120),
      signs: [{ x: 350, y: 576, label: 'LETHAL', lying: true, text: 'DANGER: Razor spikes! (Actually they are foam pool noodles.)' }],
      spikes: [{ x: 240, y: 576, w: 120, h: 24, decoy: true }],
      levers: [{ x: 960, y: 368, id: 'lv1', targetId: 'br1', action: 'showPlatform', label: 'BRIDGE', text: 'Bridge extended! Wait... did you grab the top key?' }],
      keys: [{ x: 630, y: 245, id: 'k1', targetId: 'd1' }],
      gem: { x: 630, y: 170 },
      doors: [DOOR(1110, 514, { id: 'd1', locked: true, lockText: 'GET KEY' })],
      triggers: [
        { on: 'onEnterZone', rect: { x: 740, y: 520, w: 80, h: 80 }, text: 'Door is locked! Climb the mezzanine for the golden key!', action: 'gotcha' }
      ],
      hints: H(
        'The ground spikes wobble like mint foam — bounce right past them to climb the left ledges.',
        'Climb to the top stone deck (x=500, y=290) for the golden Key, and jump straight across to the lever at x=960!',
        'Climb left ledges → grab Key & Truth Gem at top center → jump right to pull the brass lever (extends the bridge) → drop to the unlocked golden door.'
      )
    },

    // ==================== STAGE 2: Collapsing bridge bait + hidden lower detour with pushable crate ====================
    {
      stage: 2,
      title: 'Trapdoor Hospitality',
      theme: 'adventure',
      narrator: 'Oh, you wanted the upper bridge? How adorable.',
      spawn: { x: 80, y: 350 },
      solids: ROOM([
        LEDGE(40, 405, 290, 315),
        LEDGE(330, 405, 360, 32, { id: 'trap2' }),
        LEDGE(690, 405, 550, 315),
        // Lower secret detour cavern!
        FLOOR(330, 360),
        LEDGE(370, 505, 110, 24, { oneWay: true }),
        GATE(960, 220, 185, 'g2')
      ]),
      banners: BANNERS(170, 1080),
      chains: CHAINS(390, 610),
      torches: TORCHES(190, 510, 820, 1120),
      boxes: [{ x: 410, y: 556, w: 44, h: 44 }],
      plates: [{ x: 590, y: 592, w: 66, h: 8, targetId: 'g2', action: 'open', latch: true, text: 'Lower gate clicked open!' }],
      springs: [{ x: 350, y: 582, w: 46, h: 18, power: 780 }],
      triggers: [
        { on: 'onEnterZone', rect: { x: 360, y: 340, w: 120, h: 65 }, text: 'Whoops! The bridge had a reservation in the basement!', actions: [{ type: 'collapseFloor', targetId: 'trap2', delay: 0.22 }, { type: 'gotcha' }] }
      ],
      keys: [{ x: 520, y: 530, id: 'k2', targetId: 'd2' }],
      gem: { x: 425, y: 455 },
      doors: [DOOR(1110, 319, { id: 'd2', locked: true, lockText: 'NEED KEY' })],
      hints: H(
        'Watch the middle upper bridge — it collapses right beneath your boots, dropping you into a useful basement!',
        'Down below, push the wooden crate onto the golden floor plate to open the upper iron gate, and grab the Key.',
        'Drop through the collapsing bridge → push crate right onto the plate (opens upper gate) → grab Key & Truth Gem → ride the teal spring back up to the unlocked door.'
      )
    },

    // ==================== STAGE 3: The Fleeing Key (trap it with a lever gate!) ====================
    {
      stage: 3,
      title: 'The Fleeing Key',
      theme: 'adventure',
      narrator: 'Catch the key! It has wings and trust issues.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(160, 485, 220, 24, { oneWay: true }),
        LEDGE(480, 395, 260, 24, { oneWay: true }),
        LEDGE(840, 310, 320, 24),
        GATE(840, 160, 150, 'cage3', { active: false })
      ]),
      banners: BANNERS(220, 620, 1060),
      chains: CHAINS(520, 960),
      torches: TORCHES(160, 460, 760, 1140),
      levers: [{ x: 240, y: 463, id: 'lv3', targetId: 'cage3', action: 'showPlatform', label: 'TRAP GATE', text: 'Corner gate sealed! Now go grab that sneaky key!' }],
      keys: [{
        x: 610, y: 350, id: 'k3', targetId: 'd3', flee: true, fleeDist: 120, blockGateId: 'cage3',
        waypoints: [{ x: 1020, y: 265 }, { x: 610, y: 350 }]
      }],
      gem: { x: 1090, y: 230 },
      doors: [DOOR(1110, 514, { id: 'd3', locked: true, lockText: 'TRAP KEY' })],
      hints: H(
        'Whenever you approach the winged golden Key, it zips between the middle ledge and the top-right corner!',
        'Pull the brass lever on the left ledge to drop an iron trap gate at x=840 — right across the key’s flight path.',
        'Jump up to x=240 and pull the lever to close the iron gate. Approach the key so it tries to flee and gets trapped, or corner it on the top-right shelf, grab the Truth Gem, and unlock the door!'
      )
    },

    // ==================== STAGE 4: Wall Arrow Gauntlet + Stone Shield ====================
    {
      stage: 4,
      title: 'Arrow Slit Etiquette',
      theme: 'adventure',
      narrator: 'Four gargoyles, one stone shield, zero mercy.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(260, 490, 130, 24, { oneWay: true }),
        LEDGE(490, 410, 140, 24, { oneWay: true }),
        LEDGE(730, 490, 140, 24, { oneWay: true }),
        GATE(1000, 380, 220, 'g4')
      ]),
      banners: BANNERS(180, 640, 1100),
      torches: TORCHES(150, 450, 750, 1080),
      boxes: [{ x: 170, y: 556, w: 44, h: 44, metal: true }],
      shooters: [
        { x: 1204, y: 558, dir: 'left', interval: 1.7, delay: 0.4, speed: 460, id: 's4a' },
        { x: 1204, y: 462, dir: 'left', interval: 2.3, delay: 1.1, speed: 430, id: 's4b' }
      ],
      buttons: [
        { x: 544, y: 386, w: 32, h: 24, targetId: 'g4', action: 'open', text: 'GATE OPEN!', say: 'Shield up! Now cross the arrow lane!' }
      ],
      keys: [{ x: 784, y: 445, id: 'k4', targetId: 'd4' }],
      gem: { x: 560, y: 295 },
      doors: [DOOR(1110, 514, { id: 'd4', locked: true, lockText: 'LOCKED' })],
      hints: H(
        'Pushable knight-crest stone blocks completely stop arrows! Watch for the 0.25s red glint before shots.',
        'Climb the elevated ledges to hit the red button (opens the iron gate) and grab the Key away from the low arrows.',
        'Jump across the 3 ledges to hit the button (and high Truth Gem), grab the Key on the third ledge, drop behind the stone shield box, push it right to block arrows, and enter the unlocked door.'
      )
    },

    // ==================== STAGE 5: The Running Door + crumbling chase ====================
    {
      stage: 5,
      title: 'The Running Door',
      theme: 'adventure',
      narrator: 'Grab the key and try to keep up with your own exit.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 320), FLOOR(960, 320),
        LEDGE(120, 485, 160, 24, { oneWay: true }),
        LEDGE(360, 385, 180, 24, { oneWay: true }),
        LEDGE(640, 300, 240, 24, { moss: true }),
        LEDGE(920, 405, 140, 24, { oneWay: true })
      ]),
      crumble: [
        { x: 340, y: 600, w: 120, h: 28, delay: 0.36, respawn: 2.4 },
        { x: 500, y: 600, w: 120, h: 28, delay: 0.36, respawn: 2.4 },
        { x: 660, y: 600, w: 120, h: 28, delay: 0.36, respawn: 2.4 },
        { x: 820, y: 600, w: 120, h: 28, delay: 0.36, respawn: 2.4 }
      ],
      banners: BANNERS(160, 560, 1080),
      chains: CHAINS(420, 880),
      torches: TORCHES(150, 500, 820, 1140),
      keys: [{ x: 760, y: 255, id: 'k5', targetId: 'd5' }],
      doors: [DOOR(180, 514, { id: 'd5', locked: true, running: true, requireKey: true, runDist: 520, runToX: 1110, runToY: 514, say: 'Aha! Legs engaged — chase me across the cracked bridge!' })],
      triggers: [
        { on: 'onKeyPickup', actions: [{ type: 'doorFlees', targetId: 'd5', toX: 1110, toY: 514, text: 'Door sprouted legs and bolted right!' }] }
      ],
      gem: { x: 760, y: 170 },
      hints: H(
        'The golden door starts locked right next to spawn — wait until you pick up the top-floor Key!',
        'Grabbing the Key makes the door sprout legs and sprint across the room! Don’t stop on the cracked floor slabs.',
        'Climb up to x=760 for the Key (and high Truth Gem), watch the door bolt right, then drop and sprint across the 4 crumbling slabs to corner it at x=1110.'
      )
    },

    // ==================== STAGE 6: Gargoyle Crusher Stepping Stone ====================
    {
      stage: 6,
      title: 'Crusher Stepping Stone',
      theme: 'adventure',
      narrator: 'Giant angry stone blocks are great ladders once they calm down.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(500, 290, 240, 28, { moss: true }),
        LEDGE(880, 380, 220, 24),
        GATE(1040, 404, 196, 'g6')
      ]),
      banners: BANNERS(160, 740, 1120),
      torches: TORCHES(150, 460, 820, 1140),
      crushers: [
        { x: 350, y: 160, w: 84, h: 68, targetY: 532, triggerDist: 95, autoReturn: false },
        { x: 760, y: 160, w: 84, h: 68, targetY: 532, triggerDist: 95, autoReturn: false }
      ],
      keys: [{ x: 620, y: 245, id: 'k6', targetId: 'd6' }],
      levers: [{ x: 980, y: 358, id: 'lv6', targetId: 'g6', action: 'open', label: 'EXIT GATE' }],
      gem: { x: 620, y: 150 },
      doors: [DOOR(1110, 514, { id: 'd6', locked: true, lockText: 'LOCKED' })],
      hints: H(
        'The high key pedestal at y=290 is too tall to jump from the ground directly.',
        'Walk close to each ceiling crusher and step back to bait it down — then jump straight onto its back!',
        'Bait crusher #1 down → climb onto it to jump to the Key pedestal (grab Key & Truth Gem) → bait crusher #2 down → hop onto crusher #2 → pull the gate lever → enter the unlocked exit.'
      )
    },

    // ==================== STAGE 7: "DO NOT PRESS" Reverse Psychology Room ====================
    {
      stage: 7,
      title: 'DO NOT PRESS',
      theme: 'adventure',
      narrator: 'Four buttons. Three huge lies. One honest coward.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(210, 475, 160, 24, { oneWay: true }),
        LEDGE(490, 475, 160, 24, { oneWay: true }),
        LEDGE(770, 475, 160, 24, { oneWay: true }),
        LEDGE(490, 315, 160, 24, { oneWay: true }),
        GATE(1040, 380, 220, 'g7')
      ]),
      banners: BANNERS(160, 560, 960),
      torches: TORCHES(150, 440, 740, 1120),
      shooters: [{ x: 1204, y: 445, dir: 'left', manualOnly: true, id: 's7', speed: 520 }],
      buttons: [
        { x: 274, y: 451, w: 32, h: 24, decoy: true, label: 'SAFE!', fakeEffect: 'arrows', fakeText: 'LIAR!', say: 'I wrote SAFE! Surely you knew better.' },
        { x: 554, y: 451, w: 32, h: 24, decoy: true, label: 'EXIT', fakeEffect: 'confetti', fakeText: 'PARTY!' },
        { x: 834, y: 451, w: 32, h: 24, decoy: true, label: 'FREE KEY', fakeEffect: 'arrows', fakeText: 'NOPE!' },
        { x: 554, y: 291, w: 32, h: 24, label: 'DO NOT', text: 'REAL ONE!', say: 'Reverse psychology works every single time!', actions: [{ type: 'open', targetId: 'g7' }, { type: 'unlockDoor', targetId: 'd7' }] }
      ],
      gem: { x: 850, y: 365 },
      doors: [DOOR(1110, 514, { id: 'd7', locked: true, lockText: 'LOCKED' })],
      hints: H(
        'Check the three tilted orange lower buttons — every promising label is a prank.',
        'There is a fourth glossy red button high up labeled "DO NOT".',
        'Ignore the lower prank buttons, hop up to the middle ledge then up to y=315, press "DO NOT" to open the gate & unlock the exit (grab the gem right of x=850), and escape!'
      )
    },

    // ==================== STAGE 8: Decoy Keys & Real Mimic Hunt ====================
    {
      stage: 8,
      title: 'Keys of Betrayal',
      theme: 'adventure',
      narrator: 'Shiny pink keys shoot arrows. Calm chests hold truth.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(240, 470, 170, 24, { oneWay: true }),
        LEDGE(540, 380, 180, 24, { oneWay: true }),
        LEDGE(840, 470, 170, 24, { oneWay: true })
      ]),
      banners: BANNERS(160, 620, 1060),
      torches: TORCHES(150, 450, 750, 1140),
      shooters: [{ x: 1204, y: 350, dir: 'left', manualOnly: true, id: 's8', speed: 480 }],
      keys: [
        { x: 325, y: 425, decoy: true, onPickupAction: { type: 'fireArrowVolley', targetId: 's8' }, say: 'Pink key triggered my arrow slit! Try the calm chest!' },
        { x: 925, y: 425, decoy: true, onPickupAction: { type: 'fireArrowVolley', targetId: 's8' } }
      ],
      mimics: [
        { x: 300, y: 566, mimic: true },
        { x: 608, y: 346, mimic: false, drops: 'key', text: 'Finally, an honest wooden chest!' },
        { x: 900, y: 566, mimic: true }
      ],
      gem: { x: 630, y: 245 },
      doors: [DOOR(1110, 514, { id: 'd8', locked: true, lockText: 'REAL KEY' })],
      hints: H(
        'Two floor chests are breathing with peeking teeth (Mimics!), and pink keys fire arrows.',
        'Climb to the middle elevated platform — the chest there sits completely still!',
        'Skip the breathing floor chests and pink decoy keys. Jump up to x=540, y=380, open the calm chest to unlock the exit, grab the Truth Gem above it, and walk out.'
      )
    },

    // ==================== STAGE 9: Shy Ghost Shaft ====================
    {
      stage: 9,
      title: 'Don’t Blink in the Shaft',
      theme: 'ghost',
      narrator: 'He’s terrifying... unless you look straight at him.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 320), FLOOR(960, 320),
        LEDGE(380, 540, 120, 24),
        LEDGE(580, 470, 120, 24),
        LEDGE(780, 400, 120, 24),
        LEDGE(500, 290, 220, 24, { oneWay: true })
      ]),
      banners: BANNERS(160, 1080),
      chains: CHAINS(420, 840),
      torches: TORCHES(150, 620, 1120),
      ghosts: [{ x: 980, y: 340, speed: 120, radius: 950 }],
      keys: [{ x: 610, y: 245, id: 'k9', targetId: 'd9' }],
      gem: { x: 440, y: 455 },
      doors: [DOOR(1110, 514, { id: 'd9', locked: true, lockText: 'NEED KEY' })],
      hints: H(
        'Face the white ghost and it blushes & freezes immediately!',
        'Jump across the climbing stones to the upper Key deck while glancing right whenever the ghost drifts close.',
        'Climb right stepping stones (grab gem on x=440), jump left to y=290 for the Key while keeping the ghost frozen in sight, then drop right and keep peeking back while entering the door.'
      )
    },

    // ==================== STAGE 10: Pushable Mimic Pressure Plate ====================
    {
      stage: 10,
      title: 'Put the Mimic to Work',
      theme: 'adventure',
      narrator: 'Heavy golden plate, grumpy toothy chest. You do the math.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(200, 480, 180, 24, { oneWay: true }),
        LEDGE(480, 390, 220, 24, { oneWay: true }),
        GATE(960, 360, 240, 'g10')
      ]),
      banners: BANNERS(180, 680, 1080),
      torches: TORCHES(150, 460, 780, 1120),
      mimics: [{ x: 300, y: 566, mimic: true, pushable: true }],
      plates: [{ x: 680, y: 592, w: 68, h: 8, targetId: 'g10', action: 'open', holdOnly: true, text: 'Good mimic! Stay right there!' }],
      keys: [{ x: 590, y: 345, id: 'k10', targetId: 'd10' }],
      gem: { x: 590, y: 245 },
      doors: [DOOR(1110, 514, { id: 'd10', locked: true, lockText: 'NEED KEY' })],
      hints: H(
        'Normally mimics bite — this heavy one can be slid across the floor safely!',
        'Push the mimic chest onto the golden plate at x=680 so the iron gate stays open.',
        'Push the mimic right onto the plate → climb the left ledges to grab the Key & Truth Gem at x=590 → walk right through the open gate to the exit.'
      )
    },

    // ==================== STAGE 11: Friendly Boost vs Hostile Shy Ghost ====================
    {
      stage: 11,
      title: 'Good Ghost, Bad Ghost',
      theme: 'ghost',
      narrator: 'Teal smiles give lifts. White eyes take lives.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(460, 310, 240, 28, { moss: true }),
        LEDGE(880, 260, 360, 28, { moss: true }),
        LEDGE(880, 288, 360, 312)
      ]),
      banners: BANNERS(180, 600, 1060),
      torches: TORCHES(150, 480, 820, 1120),
      ghosts: [
        { x: 340, y: 515, friendly: true, boost: true, patrol: 20, speed: 1.3, text: 'Up you go, friend!' },
        { x: 760, y: 220, speed: 110, radius: 420 }
      ],
      keys: [{ x: 580, y: 265, id: 'k11', targetId: 'd11' }],
      gem: { x: 580, y: 155 },
      doors: [DOOR(1110, 174, { id: 'd11', locked: true, lockText: 'KEY!' })],
      hints: H(
        'The smiling teal ghost launches you sky-high straight up onto the mossy stone deck!',
        'The white ghost up high freezes whenever you stare right at it.',
        'Jump into the smiling teal ghost at x=340 to bounce onto the center deck → grab the Key & Truth Gem → stare at the white ghost while timing your leap onto the upper-right exit deck.'
      )
    },

    // ==================== STAGE 12: Dual-Floor Lever Switch Puzzle ====================
    {
      stage: 12,
      title: 'Double Cross Levers',
      theme: 'adventure',
      narrator: 'One lever opens the gate. One lever betrays your bridge.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(180, 470, 240, 24),
        LEDGE(540, 470, 220, 24, { id: 'br12' }),
        LEDGE(860, 470, 200, 24),
        LEDGE(480, 330, 300, 24),
        GATE(1030, 360, 240, 'g12')
      ]),
      banners: BANNERS(160, 620, 1080),
      torches: TORCHES(140, 460, 780, 1140),
      levers: [
        { x: 260, y: 448, id: 'lv12a', label: 'A', actions: [{ type: 'togglePlatform', targetId: 'br12' }, { type: 'open', targetId: 'g12' }], text: 'Gate open, bridge flipped!' },
        { x: 960, y: 448, id: 'lv12b', label: 'B', actions: [{ type: 'showPlatform', targetId: 'br12' }, { type: 'unlockDoor', targetId: 'd12' }], text: 'Exit unlocked!' }
      ],
      keys: [{ x: 630, y: 285, id: 'k12', noAutoUnlock: true }],
      gem: { x: 630, y: 195 },
      doors: [DOOR(1110, 514, { id: 'd12', locked: true, lockText: 'LEVER B' })],
      hints: H(
        'Pulling Lever A toggles the middle bridge OFF, so climb up to the top deck FIRST if needed.',
        'You can drop off the high deck right onto Lever B at x=960!',
        'Climb to x=260 and pull Lever A (opens lower gate) → jump up via center top deck (grab Key & Truth Gem!) → drop right to Lever B to unlock the door → exit bottom right.'
      )
    },

    // ==================== STAGE 13: Swap Fake Door Explosion (Bats & Confetti!) ====================
    {
      stage: 13,
      title: 'The Exploding Exit',
      theme: 'ghost',
      narrator: 'Walk through the door! I promise it’s not full of bats.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(200, 470, 180, 24, { oneWay: true }),
        LEDGE(480, 380, 200, 24, { oneWay: true }),
        LEDGE(840, 310, 280, 24, { moss: true })
      ]),
      banners: BANNERS(160, 620, 1080),
      torches: TORCHES(150, 480, 820, 1140),
      doors: [
        DOOR(980, 514, { id: 'fake13', decoy: true, fakeText: 'BATS!!', say: 'HAHA! Bats! The real door just unlocked upstairs!' }),
        DOOR(960, 224, { id: 'real13', locked: true, hidden: true })
      ],
      triggers: [
        { on: 'onEnterZone', rect: { x: 920, y: 510, w: 140, h: 90 }, actions: [{ type: 'swapFakeDoor', fakeId: 'fake13', realId: 'real13' }, { type: 'say', text: 'BOOM! Bats! Real exit appeared on the top balcony!' }] }
      ],
      springs: [{ x: 740, y: 582, w: 48, h: 18, power: 950 }],
      gem: { x: 580, y: 270 },
      hints: H(
        'The ground-floor golden door looks suspiciously flat and painted.',
        'Approach the fake ground door to detonate it into bats — that reveals the real exit up on the top balcony!',
        'Walk near the fake door at x=980 to reveal the real balcony door → ride the teal spring at x=740 onto the upper platforms (snag Truth Gem at x=580) → enter the top exit!'
      )
    },

    // ==================== STAGE 14: Spikes Pop Under Key ====================
    {
      stage: 14,
      title: 'Spring-Loaded Greed',
      theme: 'adventure',
      narrator: 'Grab the key and hop IMMEDIATELY. Thank me later.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(360, 470, 200, 24),
        LEDGE(660, 380, 200, 24),
        LEDGE(940, 470, 200, 24)
      ]),
      banners: BANNERS(160, 620, 1060),
      torches: TORCHES(150, 460, 760, 1140),
      spikes: [
        { x: 380, y: 446, w: 160, h: 24, id: 'sp14a', active: false },
        { x: 680, y: 576, w: 180, h: 24, id: 'sp14b', active: false }
      ],
      keys: [{ x: 460, y: 425, id: 'k14', targetId: 'd14' }],
      triggers: [
        { on: 'onKeyPickup', actions: [{ type: 'popSpikes', targetId: 'sp14a' }, { type: 'popSpikes', targetId: 'sp14b' }, { type: 'gotcha', text: 'SURPRISE! Floor spikes engaged!' }] }
      ],
      gem: { x: 760, y: 275 },
      doors: [DOOR(1110, 514, { id: 'd14', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Grabbing the key on the left ledge triggers spring-loaded spikes directly underneath you!',
        'Approach the key from the side while jumping right toward the higher center platform.',
        'Jump across the Key at x=460 directly onto x=660, y=380 (avoids popped spikes!) → grab Truth Gem above → leap to x=940 → drop cleanly right of the floor spikes into the door.'
      )
    },

    // ==================== STAGE 15: Multi-Switch Shrine ====================
    {
      stage: 15,
      title: 'The Honest Trio',
      theme: 'adventure',
      narrator: 'One crate, one lever, one shy ghost. Play nice!',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(220, 470, 200, 24),
        LEDGE(560, 390, 180, 24),
        GATE(980, 380, 220, 'g15')
      ]),
      banners: BANNERS(160, 580, 1080),
      torches: TORCHES(150, 460, 780, 1140),
      boxes: [{ x: 240, y: 556, w: 44, h: 44 }],
      plates: [{ x: 540, y: 592, w: 68, h: 8, targetId: 'g15', action: 'open', holdOnly: true }],
      levers: [{ x: 650, y: 368, id: 'lv15', targetId: 'd15', action: 'unlockDoor', label: 'UNLOCK' }],
      ghosts: [{ x: 820, y: 330, speed: 95, radius: 420 }],
      gem: { x: 320, y: 375 },
      doors: [DOOR(1110, 514, { id: 'd15', locked: true, lockText: 'LOCKED' })],
      hints: H(
        'Push the floor crate onto the golden plate to hold the right gate open.',
        'Watch the shy ghost floating near the upper lever — face it whenever it gets close.',
        'Push crate onto plate (x=540) → jump up left ledge (grab Truth Gem!) → leap to center platform & pull the brass lever to unlock the exit while glancing right at the ghost → walk out!'
      )
    },

    // ==================== STAGE 16: Moving Platforms That Reverse on Jump! ====================
    {
      stage: 16,
      title: 'Jump-Reactive Ferry',
      theme: 'arcane',
      narrator: 'Every time you jump, my platforms change their minds.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 260), FLOOR(1000, 280),
        { x: 310, y: 540, w: 130, h: 22, moving: true, reverseOnJump: true, speed: 150, path: [{ x: 310, y: 540 }, { x: 520, y: 390 }] },
        { x: 680, y: 390, w: 130, h: 22, moving: true, reverseOnJump: true, speed: 150, path: [{ x: 680, y: 390 }, { x: 860, y: 540 }] },
        LEDGE(520, 240, 140, 24, { oneWay: true })
      ]),
      banners: BANNERS(150, 1100),
      torches: TORCHES(140, 620, 1140),
      keys: [{ x: 590, y: 195, id: 'k16', targetId: 'd16' }],
      gem: { x: 590, y: 120 },
      doors: [DOOR(1110, 514, { id: 'd16', locked: true, lockText: 'TOP KEY' })],
      hints: H(
        'Both floating stone ferries flip direction every single time you jump!',
        'Use short patient rides to bring the first ferry up near x=520, y=390 so you can reach the top Key ledge.',
        'Board ferry #1 → jump to grab the Key & Truth Gem at x=590 → land on ferry #2 → ride it down-right near x=860 → hop to the exit!'
      )
    },

    // ==================== STAGE 17: Ice + Wind Corridor with Arrows ====================
    {
      stage: 17,
      title: 'Slippery Headwind',
      theme: 'adventure',
      narrator: 'Ice, gale-force wind, and pointy arrows. Classic spa day.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 240),
        { x: 240, y: 600, w: 720, h: 120, ice: true },
        FLOOR(960, 320),
        LEDGE(480, 460, 160, 24, { oneWay: true }),
        LEDGE(740, 380, 160, 24, { oneWay: true })
      ]),
      winds: [{ x: 260, y: 200, w: 680, h: 400, fx: -140, fy: -820 }],
      shooters: [{ x: 1204, y: 556, dir: 'left', interval: 2.2, delay: 0.5, speed: 420 }],
      keys: [{ x: 820, y: 335, id: 'k17', targetId: 'd17' }],
      gem: { x: 560, y: 330 },
      torches: TORCHES(150, 500, 820, 1140),
      doors: [DOOR(1110, 514, { id: 'd17', locked: true, lockText: 'KEY!' })],
      hints: H(
        'The rushing wind blows LEFT and gently UP — jump inside it to reach the high Key ledge effortlessly!',
        'Low arrows only sweep across the ice floor — stay aloft on the elevated bridges.',
        'Glide into the wind onto x=480 (grab Truth Gem above) → float up to x=740 for the Key → ride down right past an arrow to the unlocked door.'
      )
    },

    // ==================== STAGE 18: Shifting Portals on Jump ====================
    {
      stage: 18,
      title: 'Portal Musical Chairs',
      theme: 'arcane',
      narrator: 'Jump once and the purple portals swap rooms.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(460, 260, 40, 340),
        LEDGE(880, 260, 40, 340),
        LEDGE(120, 470, 160, 24, { oneWay: true }),
        LEDGE(580, 440, 180, 24, { oneWay: true })
      ]),
      portals: [
        { x: 300, y: 525, w: 46, h: 72, pairId: 'A', color: '#a78bfa' },
        { x: 580, y: 525, w: 46, h: 72, pairId: 'A', color: '#a78bfa', altX: 980, altY: 525 },
        { x: 760, y: 525, w: 46, h: 72, pairId: 'B', color: '#72efdd' },
        { x: 1000, y: 340, w: 46, h: 72, pairId: 'B', color: '#72efdd' }
      ],
      triggers: [
        { on: 'onEachJump', action: 'shiftPortals' }
      ],
      keys: [{ x: 670, y: 395, id: 'k18', targetId: 'd18' }],
      gem: { x: 200, y: 385 },
      torches: TORCHES(150, 620, 1140),
      doors: [DOOR(1110, 514, { id: 'd18', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Watch the purple destination portal — it swaps between the middle chamber and the exit room every time you jump!',
        'Grab the Key inside the middle chamber first, then jump ONCE so the purple portal shifts to the exit room!',
        'Walk into the purple portal (or grab Truth Gem on left ledge first!) → enter middle chamber → grab the Key → jump once → step back through the shifted portal into the exit room!'
      )
    },

    // ==================== STAGE 19: Cursed Control-Flip Rune ====================
    {
      stage: 19,
      title: 'Backwards Brain',
      theme: 'arcane',
      narrator: 'Left is right, right is left. Try not to drop the key!',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(240, 475, 160, 24, { oneWay: true }),
        LEDGE(500, 405, 180, 24, { oneWay: true }),
        LEDGE(800, 475, 160, 24, { oneWay: true })
      ]),
      triggers: [
        { on: 'onEnterZone', rect: { x: 300, y: 500, w: 80, h: 100 }, text: 'CURSED! Left & Right are flipped!', action: 'invertControls' },
        { on: 'onKeyPickup', text: 'Curse lifted! Back to normal!', action: 'invertControls' }
      ],
      spikes: [{ x: 540, y: 576, w: 120, h: 24, decoy: true }],
      keys: [{ x: 590, y: 360, id: 'k19', targetId: 'd19' }],
      gem: { x: 880, y: 385 },
      torches: TORCHES(150, 480, 820, 1140),
      doors: [DOOR(1110, 514, { id: 'd19', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Passing x=300 flips your Left and Right controls until you pick up the golden Key!',
        'The ground spikes below are safe foam decoys — take your time climbing to the middle platform.',
        'Cross x=300 → use reversed controls to climb onto x=500, y=405 → grab the Key (curse immediately lifts!) → snag the Truth Gem right → walk out!'
      )
    },

    // ==================== STAGE 20: Lantern-Off Secret Glowing Path ====================
    {
      stage: 20,
      title: 'Darkness Builds Bridges',
      theme: 'ghost',
      darkness: 0.56,
      narrator: 'Turn off your lantern! Light ruins my best bridges.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 250), FLOOR(1000, 280),
        LEDGE(540, 410, 160, 24)
      ]),
      lanternSecrets: [
        { x: 270, y: 560, w: 130, h: 22, kind: 'solidWhenOff' },
        { x: 420, y: 495, w: 120, h: 22, kind: 'solidWhenOff' },
        { x: 720, y: 465, w: 130, h: 22, kind: 'solidWhenOff' },
        { x: 865, y: 540, w: 125, h: 22, kind: 'solidWhenOff' },
        { x: 520, y: 290, w: 200, h: 30, kind: 'runeWhenOff', label: 'BRIDGES SOLID!' }
      ],
      keys: [{ x: 620, y: 365, id: 'k20', targetId: 'd20' }],
      gem: { x: 620, y: 235 },
      torches: TORCHES(130, 1140),
      doors: [DOOR(1110, 514, { id: 'd20', locked: true, lockText: 'KEY!' })],
      hints: H(
        'See the dashed cyan bridge outlines across the abyss?',
        'Toggle your Lantern OFF (X / B / Lantern button / L key) to make those bridges rock solid!',
        'Turn Lantern OFF → hop across the two blue glowing bridges onto the solid center island → grab Key & Truth Gem → cross the last two blue bridges to the exit.'
      )
    },

    // ==================== STAGE 21: Don't Move for 3 Seconds! ====================
    {
      stage: 21,
      title: 'Patience Test',
      theme: 'adventure',
      narrator: 'Stop sprinting everywhere! Try standing completely still for 3 seconds.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        GATE(780, 320, 280, 'g21')
      ]),
      banners: BANNERS(160, 620, 1080),
      torches: TORCHES(150, 480, 820, 1140),
      settingsTricks: [
        { kind: 'muteGuard', x: 690, y: 526, w: 54, h: 74, targetId: 'g21', guardText: 'HEY! Stand dead still for 3 sec... OR mute me in Settings!' }
      ],
      triggers: [
        { on: 'onStandStill', sec: 3.0, text: 'ZZZ... Your stillness bored the guard straight to sleep!', actions: [{ type: 'sleepGuard' }, { type: 'unlockDoor', targetId: 'd21' }] }
      ],
      gem: { x: 400, y: 420 },
      doors: [DOOR(1110, 514, { id: 'd21', locked: true, lockText: 'GUARD' })],
      hints: H(
        'The angry crimson guard shoves you away every time you rush him.',
        'Either stand completely still for 3 full seconds OR turn SFX/Music to 0 in Settings!',
        'Jump for the Truth Gem at x=400 first, then stop moving for 3 seconds until the guard nods off and opens the gate — or mute Volume in Settings to nap him instantly!'
      )
    },

    // ==================== STAGE 22: Shrink Portal & Secret Mouse Hole ====================
    {
      stage: 22,
      title: 'Honey, I Shrunk the Explorer',
      theme: 'arcane',
      narrator: 'Too chunky for that tunnel? Press the purple button.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(560, 40, 60, 520), // Leaves a tiny 40px mouse-hole at y=560..600!
        LEDGE(200, 460, 180, 24, { oneWay: true }),
        LEDGE(840, 470, 200, 24, { oneWay: true })
      ]),
      buttons: [
        { x: 274, y: 436, w: 32, h: 24, color: '#a78bfa', action: 'shrinkPlayer', label: 'TINY', text: 'SHRUNK!', say: 'So tiny! Zip right under the wall gap!' },
        { x: 924, y: 446, w: 32, h: 24, color: '#6ef2b4', action: 'shrinkPlayer', label: 'GROW', text: 'NORMAL!' }
      ],
      keys: [{ x: 740, y: 555, id: 'k22', targetId: 'd22' }],
      gem: { x: 940, y: 365 },
      torches: TORCHES(150, 440, 800, 1140),
      doors: [DOOR(1110, 514, { id: 'd22', locked: true, lockText: 'KEY!' })],
      hints: H(
        'That solid stone divider wall stops just 40px above the floor — too low for normal height.',
        'Hit the purple TINY button on the left platform to shrink small enough to slide right under!',
        'Climb to x=274 and press TINY → dash under the wall gap at x=560 → collect the Key → climb to press GROW & grab the Truth Gem → exit!'
      )
    },

    // ==================== STAGE 23: Jump-Count Betrayal ====================
    {
      stage: 23,
      title: 'Count Your Jumps',
      theme: 'adventure',
      narrator: 'I get cranky on your 4th jump. Try reaching the key efficiently.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(260, 480, 180, 24, { oneWay: true }),
        LEDGE(540, 390, 220, 24, { oneWay: true }),
        LEDGE(860, 480, 180, 24, { oneWay: true })
      ]),
      spikes: [
        { x: 460, y: 576, w: 120, h: 24, id: 'sp23', active: false }
      ],
      triggers: [
        { on: 'onJumpCount', count: 4, text: 'Jump #4! Floor spikes deployed because I felt spicy.', actions: [{ type: 'popSpikes', targetId: 'sp23' }, { type: 'gotcha' }] }
      ],
      keys: [{ x: 650, y: 345, id: 'k23', targetId: 'd23' }],
      gem: { x: 650, y: 240 },
      torches: TORCHES(150, 480, 820, 1140),
      doors: [DOOR(1110, 514, { id: 'd23', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Watch out — your 4th jump triggers ground spikes in the middle of the floor!',
        'Stay on the raised wooden bridges while crossing to the Key and exit.',
        'Jump onto x=260 → jump to x=540 (grab Key & Truth Gem!) → jump right onto x=860 → drop cleanly past the spikes into the golden door.'
      )
    },

    // ==================== STAGE 24: Gravity Flip Vault ====================
    {
      stage: 24,
      title: 'Ceiling Vault',
      theme: 'arcane',
      narrator: 'Floor is overrated. Walk on my chandelier ceiling!',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 380), FLOOR(920, 360),
        LEDGE(480, 310, 280, 28, { moss: true })
      ]),
      gravityZones: [
        { x: 240, y: 380, w: 100, h: 220, dir: -1 },
        { x: 960, y: 40, w: 120, h: 240, dir: 1 }
      ],
      spikes: [
        { x: 520, y: 40, w: 100, h: 24, dir: 'down', decoy: true }
      ],
      keys: [{ x: 620, y: 120, id: 'k24', targetId: 'd24' }],
      gem: { x: 760, y: 120 },
      torches: TORCHES(160, 620, 1120),
      doors: [DOOR(1110, 514, { id: 'd24', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Enter the purple ▲ zone to flip straight up to the ceiling!',
        'The ceiling spikes are soft wobbly foam decoys — walk right over them to grab the Key and Truth Gem.',
        'Walk into the ▲ gravity zone at x=240 → cross upside-down past the foam spikes grabbing the Key & Gem → hit the green ▼ zone at x=960 to drop right beside the unlocked door.'
      )
    },

    // ==================== STAGE 25: Fourth-Wall Stage Banner Drops the Key! ====================
    {
      stage: 25,
      title: 'Headbonk the UI',
      theme: 'arcane',
      narrator: 'No key anywhere! Totally softlocked. Don’t jump into that UI banner.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(460, 480, 180, 24, { oneWay: true })
      ]),
      hudBlocks: [
        { id: 'hb25', x: 420, y: 345, w: 280, h: 46, text: 'STAGE 25: NO KEY HERE', dropsKey: true }
      ],
      banners: BANNERS(160, 620, 1080),
      torches: TORCHES(150, 460, 800, 1140),
      gem: { x: 560, y: 235 },
      doors: [DOOR(1110, 514, { id: 'd25', locked: true, lockText: 'NO KEY?' })],
      hints: H(
        'Look at the glowing framed HUD banner hovering above the middle ledge: "STAGE 25: NO KEY HERE".',
        'Jump straight up and head-bonk the bottom of that HUD banner like a classic mystery block!',
        'Hop onto the middle ledge (x=460, y=480) → jump UP into the "STAGE 25" banner to knock the hidden golden Key straight out (plus jump over it for the Truth Gem!) → unlock the door!'
      )
    },

    // ==================== STAGE 26: Dropping Pause Icon Stepping Stone ====================
    {
      stage: 26,
      title: 'Pause for a Platform',
      theme: 'arcane',
      narrator: 'That chasm is absurd. Pull the lever and borrow my Pause block.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 320), FLOOR(960, 320),
        LEDGE(120, 470, 160, 24, { oneWay: true })
      ]),
      hudBlocks: [
        { id: 'pause26', x: 540, y: 90, w: 200, h: 44, text: '⏸ PAUSE BLOCK', active: true }
      ],
      levers: [
        { x: 200, y: 448, id: 'lv26', label: 'DROP UI', actions: [{ type: 'hudInteract', targetId: 'pause26', drop: true }, { type: 'say', text: 'Dropped the Pause icon into the pit for you!' }] }
      ],
      springs: [{ x: 260, y: 582, w: 48, h: 18, power: 780 }],
      keys: [{ x: 640, y: 420, id: 'k26', targetId: 'd26' }],
      gem: { x: 640, y: 310 },
      torches: TORCHES(150, 1140),
      doors: [DOOR(1110, 514, { id: 'd26', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Notice the floating "⏸ PAUSE BLOCK" stuck up near the ceiling at x=540?',
        'Pull the brass lever on the left ledge to drop it cleanly down as a bridge across the abyss!',
        'Pull the lever at x=200 → wait for the PAUSE BLOCK to slam down at y=480 → leap onto it (grab Key & Truth Gem!) → jump right to the unlocked door.'
      )
    },

    // ==================== STAGE 27: Settings Trick — Mute the Noisy Guard ====================
    {
      stage: 27,
      title: 'Shhh, Check Settings',
      theme: 'adventure',
      narrator: 'This guard won’t nap for standing still. Silence the ACTUAL game!',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(640, 40, 140, 440),
        GATE(800, 480, 120, 'g27')
      ]),
      settingsTricks: [
        { kind: 'muteGuard', x: 682, y: 526, w: 54, h: 74, targetId: 'g27', guardText: 'TOO LOUD!! Open Settings and mute SFX or Music Volume to 0!' }
      ],
      keys: [{ x: 340, y: 420, id: 'k27', targetId: 'd27' }],
      gem: { x: 960, y: 410 },
      torches: TORCHES(150, 440, 960, 1140),
      doors: [DOOR(1110, 514, { id: 'd27', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Read what the shouting crimson guard says when you approach him!',
        'This puzzle breaks the fourth wall — open the real in-game Settings menu (⚙ icon or Start button).',
        'Grab the Key at x=340 → open Settings → drag SFX Volume (or Music Volume) to 0% to lull the guard to sleep and open the gate → walk past for the Truth Gem & exit!'
      )
    },

    // ==================== STAGE 28: Settings Trick — Borrow the Loose Gear! ====================
    {
      stage: 28,
      title: 'The Missing Settings Gear',
      theme: 'arcane',
      narrator: 'Drawbridge broken! Maybe check if Settings has a spare gear lying around.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 420), FLOOR(860, 420),
        BRIDGE(420, 600, 440, { id: 'br28', active: false })
      ]),
      settingsTricks: [
        { kind: 'missingGear', x: 330, y: 528, w: 56, h: 56, targetId: 'br28', unlockDoor: true }
      ],
      signs: [{ x: 210, y: 576, label: 'GEAR?', text: 'Broken bridge! Open Settings — a golden Gear is loose in there!' }],
      gem: { x: 640, y: 420 },
      torches: TORCHES(160, 1120),
      doors: [DOOR(1110, 514, { id: 'd28', locked: true, lockText: 'FIX BRIDGE' })],
      hints: H(
        'See the dashed golden Gear socket in front of the missing bridge?',
        'Open the real in-game Settings menu — there’s a glowing pulsing "Take Gear" button inside!',
        'Open Settings → tap "⚙ Take Gear" → close Settings → walk your Explorer into the dashed Gear socket at x=330 to build the bridge & unlock the door → jump for the Truth Gem and exit!'
      )
    },

    // ==================== STAGE 29: Settings Trick — Hidden Gravity Switch ====================
    {
      stage: 29,
      title: 'Settings Controls Gravity',
      theme: 'arcane',
      narrator: 'No gravity button in this room! Good thing Settings is lying to you.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(540, 260, 120, 340) // Tall wall blocking ground path!
      ]),
      settingsTricks: [
        { kind: 'settingsGravity' }
      ],
      signs: [{ x: 260, y: 576, label: 'WALL?', text: 'Way too tall! Check your Settings menu for "Castle Gravity"...' }],
      keys: [{ x: 600, y: 120, id: 'k29', targetId: 'd29' }],
      gem: { x: 860, y: 120 },
      torches: TORCHES(150, 440, 860, 1140),
      doors: [DOOR(1110, 514, { id: 'd29', locked: true, lockText: 'TOP KEY' })],
      hints: H(
        'That stone pillar wall is way too tall to jump over normally.',
        'Open Settings — a secret "🙃 Castle Gravity" checkbox appeared right inside!',
        'Open Settings → check "Castle Gravity" ON to float to the ceiling → collect the Key & Truth Gem above the wall → open Settings & uncheck it to drop straight down to the unlocked door!'
      )
    },

    // ==================== STAGE 30: Fake "YOU DIED — Retry" Screen (Retry IS the Exit!) ====================
    {
      stage: 30,
      title: 'Connection Lost to Reality',
      theme: 'ghost',
      narrator: 'Careful! Touching the trapdoor triggers a total, permanent fake death.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(360, 470, 220, 24, { oneWay: true })
      ]),
      banners: BANNERS(160, 620, 1080),
      torches: TORCHES(150, 480, 820, 1140),
      buttons: [
        { x: 454, y: 446, w: 32, h: 24, color: '#ff5e73', label: 'CRASH?', text: 'OH NO!', action: 'fakeDeath' }
      ],
      gem: { x: 760, y: 410 },
      doors: [DOOR(1110, 514, { id: 'd30', locked: true, lockText: 'ERROR 404' })],
      hints: H(
        'The golden door says "ERROR 404" — you can’t leave through the door at all!',
        'Look at the red button labeled "CRASH?" on the middle platform.',
        'Grab the Truth Gem at x=760 first, then press the "CRASH?" button to trigger the fake "YOU DIED" screen — tap "Retry" to escape straight to Stage 31!'
      )
    },

    // ==================== STAGE 31: Mirror Clone Double-Button Room ====================
    {
      stage: 31,
      title: 'Teamwork With Myself',
      theme: 'arcane',
      narrator: 'Your blue reflection copies every step across the hall. Sync up!',
      spawn: { x: 840, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(620, 40, 40, 560),
        GATE(1020, 360, 240, 'g31')
      ]),
      mirrorClones: [{ axisX: 640 }],
      plates: [
        { x: 250, y: 592, w: 72, h: 8, targetId: 'g31', action: 'open', latch: true, text: 'Mirror clone opened your gate!' }
      ],
      buttons: [
        { x: 380, y: 576, w: 32, h: 24, targetId: 'd31', action: 'unlockDoor', text: 'SYNCED!' }
      ],
      gem: { x: 760, y: 410 },
      torches: TORCHES(220, 1020),
      doors: [DOOR(1110, 514, { id: 'd31', locked: true, lockText: 'SYNC!' })],
      hints: H(
        'Every step RIGHT sends your blue mirror clone LEFT across the center dividing wall.',
        'Walk RIGHT until your clone hits both the red button (unlocks door) and the golden plate (opens gate)!',
        'Walk RIGHT across x=880 → x=1000 so your clone triggers both the button and pressure plate on the left → jump for the Truth Gem → exit right!'
      )
    },

    // ==================== STAGE 32: Time-Echo Past Self Holds the Switch! ====================
    {
      stage: 32,
      title: 'Echo of Your Past Mistake',
      theme: 'ghost',
      narrator: 'Stand on the switch, press Restart (↻), and let your past ghost hold it!',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        GATE(960, 360, 240, 'g32'),
        LEDGE(200, 480, 180, 24, { oneWay: true })
      ]),
      timeEcho: true,
      plates: [
        { x: 256, y: 592, w: 72, h: 8, targetId: 'g32', action: 'open', holdOnly: true, text: 'Gate open while someone stands here!' }
      ],
      levers: [
        { x: 290, y: 458, id: 'lv32', targetId: 'd32', action: 'unlockDoor', label: 'UNLOCK' }
      ],
      gem: { x: 640, y: 415 },
      torches: TORCHES(150, 560, 1100),
      doors: [DOOR(1110, 514, { id: 'd32', locked: true, lockText: 'ECHO' })],
      hints: H(
        'The iron gate closes the second you step off the golden floor plate at x=256.',
        'This room records your previous run! Stand on the golden plate for a few seconds, then hit Restart (↻).',
        'Climb up to pull the UNLOCK lever first → stand on the golden plate (x=256) for ~5 seconds → tap Restart (↻) → watch your translucent Time-Echo ghost stand on the plate for you while you sprint right to the exit!'
      )
    },

    // ==================== STAGE 33: Settings Brightness Secret Ink ====================
    {
      stage: 33,
      title: 'Invisible Ink Bridge',
      theme: 'ghost',
      darkness: 0.45,
      narrator: 'Bridge invisible? Crank Brightness WAY UP (or down!) in Settings.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 260), FLOOR(960, 320),
        LEDGE(310, 540, 260, 24, { id: 'ink33a', active: false }),
        LEDGE(640, 480, 260, 24, { id: 'ink33b', active: false })
      ]),
      settingsTricks: [
        { kind: 'settingsBrightness', targetId: 'ink33a' }
      ],
      triggers: [
        { on: 'onSettingsChange', actions: [{ type: 'showPlatform', targetId: 'ink33a' }, { type: 'showPlatform', targetId: 'ink33b' }, { type: 'unlockDoor', targetId: 'd33' }] }
      ],
      gem: { x: 605, y: 360 },
      torches: TORCHES(140, 1140),
      doors: [DOOR(1110, 514, { id: 'd33', locked: true, lockText: 'BRIGHT!' })],
      hints: H(
        'There’s a huge empty pit — look at the faint dotted bridge outlines across it.',
        'Open the real in-game Settings menu and adjust the Brightness slider!',
        'Open Settings → slide Brightness up to 120%+ (or down below 55%) to reveal both secret ink bridges and unlock the door → jump across for the Truth Gem and exit!'
      )
    },

    // ==================== STAGE 34: Gauntlet of Lies (Crushers + Fleeing Door + Foam!) ====================
    {
      stage: 34,
      title: 'The Grand Deception',
      theme: 'adventure',
      narrator: 'Every trick in Castle 1... invited to the same dinner party.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(200, 470, 180, 24, { oneWay: true }),
        LEDGE(540, 350, 200, 24, { moss: true }),
        LEDGE(880, 450, 180, 24, { oneWay: true })
      ]),
      spikes: [{ x: 410, y: 576, w: 120, h: 24, decoy: true }],
      crushers: [{ x: 600, y: 120, w: 80, h: 64, targetY: 286, triggerDist: 90, autoReturn: true }],
      mimics: [{ x: 260, y: 566, mimic: true }],
      ghosts: [{ x: 960, y: 330, speed: 95, radius: 420 }],
      keys: [{ x: 640, y: 305, id: 'k34', targetId: 'd34' }],
      doors: [
        DOOR(470, 514, { decoy: true, fakeText: 'NOPE!' }),
        DOOR(1110, 514, { id: 'd34', locked: true, lockText: 'KEY!' })
      ],
      gem: { x: 960, y: 245 },
      torches: TORCHES(150, 480, 820, 1140),
      hints: H(
        'Ignore the breathing floor mimic and the flat fake door at x=470.',
        'Watch the cycling ceiling crusher above the center Key ledge, and stare down the ghost on the right.',
        'Walk over the safe foam spikes → climb onto x=540, y=350 right after the crusher rises → grab the Key → hop right for the Truth Gem while glancing at the ghost → unlock the real door!'
      )
    },

    // ==================== STAGE 35: Throne Room Antechamber ====================
    {
      stage: 35,
      title: 'Before the Warden',
      theme: 'ghost',
      narrator: 'Four steps to the Boss Gate. Don’t blink, don’t slip, don’t rush.',
      spawn: { x: 80, y: 545 },
      solids: ROOM([
        FLOOR(0, 260),
        { x: 260, y: 600, w: 240, h: 120, ice: true },
        FLOOR(740, 540),
        LEDGE(540, 450, 140, 24, { oneWay: true }),
        LEDGE(840, 350, 160, 24, { oneWay: true })
      ]),
      crumble: [{ x: 520, y: 600, w: 100, h: 28, delay: 0.4, respawn: 2.2 }, { x: 630, y: 600, w: 100, h: 28, delay: 0.4, respawn: 2.2 }],
      shooters: [{ x: 1204, y: 556, dir: 'left', interval: 2.1, delay: 0.5, speed: 440 }],
      falseWalls: [{ x: 960, y: 490, w: 32, h: 110 }],
      keys: [{ x: 920, y: 305, id: 'k35', targetId: 'd35' }],
      gem: { x: 610, y: 355 },
      torches: TORCHES(150, 500, 820, 1140),
      doors: [DOOR(1110, 514, { id: 'd35', locked: true, lockText: 'KEY!' })],
      hints: H(
        'Glide over the ice onto the upper center platform to avoid the crumbling bridge & arrow lane.',
        'The stone wall pillar at x=960 shimmers subtly — it’s a false wall you can walk straight through!',
        'Ice → jump to x=540 (grab Truth Gem!) → jump right to x=840 for the Key → drop safely behind an arrow → walk straight through the shimmering false wall into the Boss Gate!'
      )
    },

    // ==================== STAGE 36: BOSS — THE LYING WARDEN ====================
    {
      stage: 36,
      title: 'Boss: The Lying Warden',
      theme: 'boss',
      narrator: 'THE LYING WARDEN! Bait the 3 crushers onto his glowing Lie Crystals!',
      spawn: { x: 90, y: 545 },
      solids: ROOM([
        FLOOR(0, 1280),
        LEDGE(160, 440, 150, 24, { oneWay: true }),
        LEDGE(970, 440, 150, 24, { oneWay: true })
      ]),
      banners: BANNERS(160, 440, 800, 1080),
      torches: TORCHES(150, 420, 840, 1140),
      springs: [
        { x: 110, y: 582, w: 46, h: 18, power: 820 },
        { x: 1090, y: 582, w: 46, h: 18, power: 820 }
      ],
      crushers: [
        { x: 320, y: 120, w: 80, h: 64, targetY: 536, triggerDist: 95, autoReturn: true, restTime: 2.2 },
        { x: 600, y: 120, w: 80, h: 64, targetY: 536, triggerDist: 95, autoReturn: true, restTime: 2.2 },
        { x: 880, y: 120, w: 80, h: 64, targetY: 536, triggerDist: 95, autoReturn: true, restTime: 2.2 }
      ],
      crystals: [
        { x: 360, y: 560 },
        { x: 640, y: 560 },
        { x: 920, y: 560 }
      ],
      ghosts: [{ x: 1020, y: 310, speed: 78, radius: 700 }],
      shooters: [
        { x: 40, y: 400, dir: 'right', interval: 4.0, delay: 1.5, speed: 380 },
        { x: 1204, y: 400, dir: 'left', interval: 4.0, delay: 3.0, speed: 380 }
      ],
      boss: {
        x: 590, y: 492, hp: 3,
        name: 'The Lying Warden',
        title: 'Lord of Castle 1'
      },
      gem: { x: 640, y: 245 },
      doors: [DOOR(1150, 514, { id: 'bossDoor36', locked: true, lockText: '3 CRYSTALS' })],
      hints: H(
        'Watch the 3 glowing pink Lie Crystals directly beneath the 3 giant ceiling crushers!',
        'Run past each crystal and immediately step back — the crusher slams down and shatters it, hurting the Warden!',
        'Bait all 3 crushers (at x=320, x=600, x=880) onto the crystals while jumping over the Warden’s side arrows and facing the shy ghost. Jump onto the middle crusher for the high Truth Gem, then exit through the Grand Gate!'
      )
    }
  ];

  window.TLC_CASTLES = window.TLC_CASTLES || [];
  window.TLC_CASTLES[0] = {
    id: 1,
    name: 'The Welcome Keep',
    subtitle: 'Multi-floor lies, reactive traps & The Lying Warden',
    stageRange: '1–36',
    totalStages: 36,
    music: 'adventure',
    available: true,
    accent: '#f2b84b',
    icon: '🏰',
    stages
  };
})();
