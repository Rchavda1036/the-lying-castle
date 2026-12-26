/**
 * Castle 1: The Welcome Keep (Stages 1–36)
 * All 36 stages are 100% handcrafted, solvable, fair ("Aha!" tells only),
 * each with its own Castle narrator line, hidden Truth Gem, and 4 progressive hints.
 */
(function () {
  const FLOOR = (x, w, extra) => Object.assign({ x, y: 440, w, h: 100 }, extra || {});
  const WALL_L = { x: 0, y: 0, w: 28, h: 540 };
  const WALL_R = { x: 932, y: 0, w: 28, h: 540 };
  const CEIL = { x: 0, y: 0, w: 960, h: 24 };
  const ROOM = (extraSolids) => [WALL_L, WALL_R, CEIL].concat(extraSolids || []);
  const DOOR = (x, y, extra) => Object.assign({ x, y, w: 48, h: 68 }, extra || {});
  const TORCHES = (...xs) => xs.map(x => ({ x, y: 205 }));
  const H = (h1, h2, h3, h4) => [
    h1,
    h2,
    h3,
    h4 || 'Skip & Go to Next Stage'
  ];

  const stages = [
    // ==================== STAGE 1 ====================
    {
      stage: 1,
      title: 'Welcome, Definitely Safe',
      theme: 'adventure',
      narrator: 'Welcome! Those spikes ahead are TOTALLY lethal. Probably.',
      spawn: { x: 70, y: 396 },
      solids: ROOM([FLOOR(0, 960)]),
      torches: TORCHES(180, 480, 780),
      signs: [{ x: 250, y: 418, label: 'DANGER', text: 'DANGER: Ultra-sharp castle spikes ahead! (Source: trust me.)' }],
      spikes: [{ x: 370, y: 418, w: 128, h: 22, dir: 'up', decoy: true }],
      gem: { x: 434, y: 325 },
      doors: [DOOR(820, 372)],
      hints: H(
        'Watch the spikes closely — do they sit perfectly still like real metal?',
        'They wobble and have a soft mint-gray tint! Those are foam decoy spikes.',
        'Walk or bounce right across the wobbly foam spikes to reach the golden door. Jump high above them for the Truth Gem!',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 2 ====================
    {
      stage: 2,
      title: 'Painted Hospitality',
      theme: 'adventure',
      narrator: 'Exit is right there! Go on, slam your nose into it.',
      spawn: { x: 70, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 540, y: 360, w: 72, h: 20, oneWay: true },
        { x: 580, y: 280, w: 60, h: 20, oneWay: true },
        { x: 640, y: 240, w: 32, h: 120 },
        { x: 640, y: 200, w: 292, h: 40 }
      ]),
      torches: TORCHES(180, 500, 820),
      doors: [
        DOOR(470, 372, { decoy: true, fakeText: 'WET PAINT!', say: 'Ha! Wet paint. Look for the shimmering brick wall!' }),
        DOOR(820, 372, { label: 'REAL' })
      ],
      falseWalls: [{ x: 640, y: 360, w: 32, h: 80 }],
      gem: { x: 740, y: 162 },
      hints: H(
        'One door looks flatter than a pancake, and a wall section shimmers faintly.',
        'The middle door is painted on (decoy). The glowing cracked wall on the right is passable!',
        'Skip the painted door, walk straight through the shimmering wall at x=640, and enter the real golden door. Jump on top of the ledge for the Truth Gem.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 3 ====================
    {
      stage: 3,
      title: 'Just Keep Walking',
      theme: 'adventure',
      narrator: 'Half this floor is real. Good luck guessing which half!',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 220),
        FLOOR(520, 440),
        { x: 300, y: 350, w: 120, h: 24, oneWay: true }
      ]),
      torches: TORCHES(140, 480, 810),
      spikes: [
        { x: 250, y: 420, w: 224, h: 22, dir: 'up', decoy: true }
      ],
      fakeFloors: [],
      crumble: [
        { x: 220, y: 440, w: 80, h: 26, delay: 0.45, respawn: 2.2 },
        { x: 330, y: 440, w: 80, h: 26, delay: 0.45, respawn: 2.2 },
        { x: 440, y: 440, w: 80, h: 26, delay: 0.45, respawn: 2.2 }
      ],
      gem: { x: 360, y: 305 },
      doors: [DOOR(810, 372)],
      hints: H(
        'Notice the jagged cracks in the bridge tiles — they still hold you briefly!',
        'Don’t stop! Cracked crumbling floors fall after a moment, and the spikes above are foam decoys.',
        'Sprint continuously across the three cracked bridge slabs (or jump to the floating platform for the Truth Gem) and head through the exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 4 ====================
    {
      stage: 4,
      title: 'The Shy Exit',
      theme: 'adventure',
      narrator: 'Oh, you wanted the door? It has commitment issues.',
      spawn: { x: 70, y: 396 },
      solids: ROOM([
        FLOOR(0, 430),
        FLOOR(530, 430),
        { x: 640, y: 340, w: 120, h: 20, oneWay: true }
      ]),
      torches: TORCHES(200, 480, 790),
      doors: [
        DOOR(330, 372, { running: true, runDist: 100, runDx: 485, runDy: 0, say: 'Psyche! Come chase me across the gap!' })
      ],
      gem: { x: 700, y: 295 },
      hints: H(
        'Approach the golden door slowly and watch where it panics and slides.',
        'The door runs once to the right side of the gap! The gap is only 100px wide.',
        'Trigger the door to bolt right, leap across the gap to the right ledge, hop up for the Truth Gem, and walk into the cornered door.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 5 ====================
    {
      stage: 5,
      title: 'Cracked Promises',
      theme: 'adventure',
      narrator: 'My contractor guaranteed these ledges last forever.',
      spawn: { x: 64, y: 396 },
      solids: ROOM([
        FLOOR(0, 170),
        FLOOR(780, 180),
        { x: 430, y: 360, w: 90, h: 22 }
      ]),
      crumble: [
        { x: 200, y: 420, w: 90, h: 24, delay: 0.36, respawn: 2.0 },
        { x: 320, y: 390, w: 90, h: 24, delay: 0.36, respawn: 2.0 },
        { x: 545, y: 390, w: 90, h: 24, delay: 0.36, respawn: 2.0 },
        { x: 665, y: 420, w: 90, h: 24, delay: 0.36, respawn: 2.0 }
      ],
      torches: TORCHES(120, 475, 840),
      gem: { x: 475, y: 295 },
      doors: [DOOR(835, 372)],
      hints: H(
        'Only the center stone ledge is solid — the four flanking slabs are cracked.',
        'Each crumbling slab shakes before dropping. Use steady rhythm jumps!',
        'Hop left-to-right across the two cracked slabs onto the solid center block, jump up for the Truth Gem, then cross the last two crumbling slabs to the exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 6 ====================
    {
      stage: 6,
      title: 'Left Is the New Right',
      theme: 'adventure',
      narrator: 'Big arrow says RIGHT. I never lie. (Wink.)',
      spawn: { x: 210, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 118, y: 260, w: 28, h: 100 },
        { x: 28, y: 240, w: 118, h: 24 }
      ]),
      falseWalls: [{ x: 118, y: 360, w: 28, h: 80 }],
      signs: [{ x: 360, y: 418, label: 'EXIT →', lying: true, text: 'EXIT → Definitely to the right! Don’t even glance left.' }],
      doors: [
        DOOR(810, 372, { decoy: true, fakeText: 'GOTCHA!', say: 'I literally warned you by winking! Check the LEFT wall.' }),
        DOOR(50, 372, { label: 'REAL' })
      ],
      gem: { x: 80, y: 195 },
      torches: TORCHES(280, 560, 820),
      hints: H(
        'Why is there a suspicious shimmering wall right behind where you started?',
        'The sign pointing right leads to a painted decoy door. The real exit is behind you on the left!',
        'Walk LEFT from spawn straight through the shimmering false wall at x=118 to enter the real door. Jump over the wall top for the Truth Gem.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 7 ====================
    {
      stage: 7,
      title: 'Arrow Etiquette',
      theme: 'adventure',
      narrator: 'Mind the breeze. It’s pointy.',
      spawn: { x: 64, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 320, y: 372, w: 110, h: 68 },
        { x: 560, y: 320, w: 110, h: 120 }
      ]),
      shooters: [
        { x: 904, y: 344, dir: 'left', interval: 2.0, delay: 0.4, speed: 320 }
      ],
      torches: TORCHES(180, 480, 790),
      gem: { x: 615, y: 245 },
      doors: [DOOR(810, 372)],
      hints: H(
        'See the dark slit on the right wall? That shoots arrows at chest height.',
        'Time your climb over the two stone steps right after an arrow zips past.',
        'Wait for the arrow to pass, jump onto the first ledge (x=320), hop to the second ledge (x=560) for the Truth Gem, then drop right behind the next arrow into the door.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 8 ====================
    {
      stage: 8,
      title: 'Bring a Shield',
      theme: 'adventure',
      narrator: 'Arrows hurt. Wooden crates are remarkably arrow-proof.',
      spawn: { x: 64, y: 396 },
      solids: ROOM([FLOOR(0, 960)]),
      boxes: [{ x: 185, y: 398, w: 42, h: 42 }],
      shooters: [
        { x: 904, y: 406, dir: 'left', interval: 1.45, delay: 0.3, speed: 370 }
      ],
      gem: { x: 480, y: 300 },
      torches: TORCHES(180, 480, 780),
      doors: [DOOR(810, 372)],
      hints: H(
        'That wooden crate is heavier than it looks — and right in the arrow’s path.',
        'Pushable boxes completely block arrows with a thunk!',
        'Walk behind the crate and push it right across the hall as a mobile shield until you reach the exit door. Jump up at the center for the Truth Gem.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 9 ====================
    {
      stage: 9,
      title: 'Heavy Thoughts',
      theme: 'adventure',
      narrator: 'Stand on the plate? Sure — just stay there forever!',
      spawn: { x: 64, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 650, y: 260, w: 28, h: 180, id: 'gate9', style: 'gate' }
      ]),
      boxes: [{ x: 210, y: 398, w: 42, h: 42 }],
      plates: [{ x: 440, y: 432, w: 56, h: 8, targetId: 'gate9', action: 'open', releaseAction: 'close', holdOnly: true }],
      gem: { x: 550, y: 300 },
      torches: TORCHES(180, 460, 810),
      doors: [DOOR(810, 372)],
      hints: H(
        'Stepping off the golden pressure plate slams the gate right back shut.',
        'Something else needs to keep the plate pressed down while you walk through.',
        'Push the wooden crate onto the golden pressure plate at x=440 so the gate stays open, grab the Truth Gem above, and exit right.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 10 ====================
    {
      stage: 10,
      title: 'Foam Party',
      theme: 'adventure',
      narrator: 'Spot the difference! One group wobbles. One ends your run.',
      spawn: { x: 60, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 280, y: 372, w: 80, h: 68 },
        { x: 540, y: 372, w: 80, h: 68 }
      ]),
      spikes: [
        { x: 170, y: 418, w: 80, h: 22, decoy: true },
        { x: 378, y: 418, w: 112, h: 22, decoy: false },
        { x: 640, y: 418, w: 112, h: 22, decoy: true }
      ],
      gem: { x: 440, y: 268 },
      torches: TORCHES(180, 450, 790),
      doors: [DOOR(830, 372)],
      hints: H(
        'Look at the tips and motion: real spikes glint red and stay rigid.',
        'First and third spike pits are wobbly foam decoys. The middle pit (between the stone pillars) is REAL!',
        'Walk over the first foam spikes, jump cleanly from pillar to pillar over the lethal middle spikes (snag the Truth Gem!), bounce past the last foam spikes, and exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 11 ====================
    {
      stage: 11,
      title: 'Boo! (Don’t Blink)',
      theme: 'arcane',
      narrator: 'Meet Caspar’s introverted cousin. He hates eye contact.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 360, y: 372, w: 96, h: 68 },
        { x: 600, y: 372, w: 96, h: 68 }
      ]),
      ghosts: [
        { x: 690, y: 310, speed: 92, radius: 720 }
      ],
      gem: { x: 528, y: 280 },
      torches: TORCHES(160, 480, 810),
      doors: [DOOR(820, 372)],
      hints: H(
        'Turn to face the ghost — notice how it blushes and stops cold?',
        'This shy ghost only moves when your back is turned to it!',
        'Walk right quickly while peeking back whenever it closes in. Once you pass it, walk toward the door — turn around briefly if needed to freeze it behind you.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 12 ====================
    {
      stage: 12,
      title: 'The Polite Ghost',
      theme: 'arcane',
      narrator: 'Not every ghost wants to spook you. Just most of them.',
      spawn: { x: 64, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 680, y: 260, w: 252, h: 40 },
        { x: 680, y: 300, w: 252, h: 140 }
      ]),
      ghosts: [
        { x: 460, y: 380, friendly: true, boost: true, patrol: 25, speed: 1.4, text: 'Hi friend! Here’s a spectral boost up to the ledge!' }
      ],
      gem: { x: 580, y: 175 },
      torches: TORCHES(180, 460, 800),
      doors: [DOOR(815, 192)],
      hints: H(
        'The high ledge is way too tall for a normal jump — look at the smiling teal ghost.',
        'Teal smiling ghosts are friendly! This one gives you an upward jump boost.',
        'Jump straight into the friendly teal ghost near x=460 to bounce onto the upper ledge, grabbing the Truth Gem along the way to the golden door.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 13 ====================
    {
      stage: 13,
      title: 'Two Buttons, One Lie',
      theme: 'adventure',
      narrator: 'Press the shiny red button. Or the orange one. I’m not your boss.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 690, y: 200, w: 28, h: 240, id: 'gate13', style: 'gate' },
        { x: 340, y: 340, w: 100, h: 20, oneWay: true }
      ]),
      buttons: [
        { x: 250, y: 416, w: 32, h: 24, decoy: true, fakeEffect: 'confetti', fakeText: 'PARTY!', say: 'Ooh, confetti! Gate is still shut though.' },
        { x: 374, y: 316, w: 32, h: 24, targetId: 'gate13', action: 'open', text: 'OPEN!', say: 'There you go! Never trust a crooked orange button.' }
      ],
      gem: { x: 540, y: 250 },
      torches: TORCHES(180, 480, 810),
      doors: [DOOR(815, 372)],
      hints: H(
        'One button is slightly tilted and matte orange. The other is level and glossy red.',
        'The floor button is a confetti decoy! The upper platform button actually opens the gate.',
        'Jump onto the platform at x=340, press the glossy red button to raise the gate, snag the Truth Gem right of it, and exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 14 ====================
    {
      stage: 14,
      title: 'Ceiling Check',
      theme: 'adventure',
      narrator: 'Definitely don’t look up. Nothing pointy hangs there.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 300, y: 392, w: 40, h: 48 }
      ]),
      spikes: [
        { x: 420, y: 24, w: 64, h: 32, dir: 'down', triggerDrop: true, triggerDist: 64, dropDelay: 0.25 },
        { x: 600, y: 24, w: 64, h: 32, dir: 'down', triggerDrop: true, triggerDist: 64, dropDelay: 0.25 }
      ],
      gem: { x: 525, y: 315 },
      torches: TORCHES(180, 480, 800),
      doors: [DOOR(820, 372)],
      hints: H(
        'Two heavy spike clusters hang right from the stone ceiling.',
        'They rattle briefly when you walk close, then plummet straight down!',
        'Inch toward x=420 and immediately back up to bait the first drop, repeat at x=600, then stroll cleanly to the door (jump between them for the Truth Gem).',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 15 ====================
    {
      stage: 15,
      title: 'Step Gently',
      theme: 'adventure',
      narrator: 'Some of these bricks are made of pure imagination.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 200),
        FLOOR(740, 220),
        { x: 260, y: 380, w: 80, h: 24 },
        { x: 440, y: 330, w: 80, h: 24 },
        { x: 600, y: 380, w: 80, h: 24 }
      ]),
      fakeFloors: [
        { x: 200, y: 440, w: 120, h: 40, delay: 0.12 },
        { x: 350, y: 440, w: 140, h: 40, delay: 0.12 },
        { x: 520, y: 440, w: 120, h: 40, delay: 0.12 }
      ],
      gem: { x: 480, y: 260 },
      torches: TORCHES(140, 480, 820),
      doors: [DOOR(815, 372)],
      hints: H(
        'Notice the faint shimmering dashed border on the lower floor segments?',
        'Those shimmering floor slabs are fake traps that snap away as soon as you step on them.',
        'Skip the ground completely! Hop across the three solid raised stone blocks (grabbing the Truth Gem above the middle one) to reach the exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 16 ====================
    {
      stage: 16,
      title: 'Chest of Trust',
      theme: 'adventure',
      narrator: 'One chest holds the key. One holds mild dental regret.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 320, y: 330, w: 110, h: 20, oneWay: true },
        { x: 520, y: 330, w: 110, h: 20, oneWay: true }
      ]),
      mimics: [
        { x: 356, y: 300, mimic: true },
        { x: 556, y: 300, mimic: false, drops: 'key', text: 'Real chest! Door unlocked!' }
      ],
      gem: { x: 470, y: 245 },
      torches: TORCHES(180, 475, 815),
      doors: [DOOR(820, 372, { locked: true, lockText: 'NEED KEY' })],
      hints: H(
        'Watch both treasure chests for a second — one of them is breathing!',
        'The left chest flashes white teeth (it’s a Mimic!). The calm right chest holds the Key.',
        'Skip the left chest, jump to the right platform (x=520) and open the calm chest to unlock the golden exit. Grab the Truth Gem between the ledges!',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 17 ====================
    {
      stage: 17,
      title: 'Spring Awakening',
      theme: 'adventure',
      narrator: 'Boing! Or... squeak.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 610, y: 240, w: 322, h: 200 }
      ]),
      springs: [
        { x: 260, y: 422, w: 48, h: 18, decoy: true },
        { x: 470, y: 422, w: 48, h: 18, power: 770 }
      ],
      gem: { x: 494, y: 120 },
      torches: TORCHES(160, 490, 810),
      doors: [DOOR(810, 172)],
      hints: H(
        'Compare the two spring pads: one is pale matte blue, the other bright teal.',
        'The left spring is a squeaky decoy! The bright teal spring launches you high up.',
        'Run past the squeaky left spring, bounce off the teal spring at x=470 (steal the high Truth Gem!), and land right onto the upper ledge exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 18 ====================
    {
      stage: 18,
      title: 'Slippery Logic',
      theme: 'adventure',
      narrator: 'Freshly polished ice! My insurance forbids running.',
      spawn: { x: 60, y: 396 },
      solids: ROOM([
        FLOOR(0, 180),
        { x: 180, y: 440, w: 470, h: 100, ice: true },
        FLOOR(650, 310),
        { x: 760, y: 200, w: 28, h: 240, id: 'gate18', style: 'gate' }
      ]),
      spikes: [
        { x: 520, y: 418, w: 48, h: 22 }
      ],
      buttons: [
        { x: 675, y: 416, w: 32, h: 24, targetId: 'gate18', action: 'open', text: 'OPEN!' }
      ],
      gem: { x: 410, y: 325 },
      torches: TORCHES(150, 470, 830),
      doors: [DOOR(835, 372)],
      hints: H(
        'The shiny blue floor is ice — you will slide way past where you let go!',
        'Hop gently over the spikes at x=520 while holding opposite direction to slow down.',
        'Tap right lightly to glide onto the ice, jump clean over the small spikes (or grab the gem above x=410 first), tap the red button on stone, and exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 19 ====================
    {
      stage: 19,
      title: 'Lights Out, Bridge In',
      theme: 'arcane',
      darkness: 0.42,
      narrator: 'Too bright in here! Try dimming your lantern.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 220),
        FLOOR(700, 260)
      ]),
      lanternSecrets: [
        { x: 240, y: 420, w: 120, h: 22, kind: 'solidWhenOff' },
        { x: 400, y: 390, w: 120, h: 22, kind: 'solidWhenOff' },
        { x: 550, y: 420, w: 130, h: 22, kind: 'solidWhenOff' },
        { x: 390, y: 300, w: 140, h: 30, kind: 'runeWhenOff', label: 'SOLID IN DARK!' }
      ],
      gem: { x: 460, y: 335 },
      torches: TORCHES(140, 820),
      doors: [DOOR(815, 372)],
      hints: H(
        'Notice the dashed glowing blue outlines across the chasm?',
        'Toggle your Lantern OFF (X / B / Lantern button / L key) to turn those outlines into solid bridges!',
        'Turn your lantern OFF, hop across the three glowing blue bridges (collect the Truth Gem in the middle!), then relight your lantern if you like and exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 20 ====================
    {
      stage: 20,
      title: 'A Windy Opinion',
      theme: 'adventure',
      narrator: 'The castle disagrees with your direction. Strongly.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 300, y: 350, w: 90, h: 22 },
        { x: 500, y: 270, w: 90, h: 22 },
        { x: 700, y: 220, w: 232, h: 220 }
      ]),
      winds: [
        { x: 200, y: 120, w: 460, h: 320, fx: -110, fy: -1820 }
      ],
      gem: { x: 440, y: 155 },
      torches: TORCHES(140, 480, 810),
      doors: [DOOR(815, 152)],
      hints: H(
        'That rushing wind blows both LEFT and slightly UP — use it like an elevator!',
        'Instead of fighting the wind on the floor, jump INSIDE it to float upward.',
        'Jump into the wind column to glide up onto the platforms (x=300 → x=500), snatch the floating Truth Gem near the top, and push right onto the high exit ledge.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 21 ====================
    {
      stage: 21,
      title: 'Upside-Down Manners',
      theme: 'arcane',
      narrator: 'Gravity is merely a polite suggestion.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 320),
        FLOOR(660, 300),
        { x: 28, y: 24, w: 904, h: 36 }
      ]),
      buttons: [
        { x: 240, y: 416, w: 34, h: 24, targetId: 'GRAVITY', action: 'flipGravity', text: 'FLIP!' }
      ],
      gravityZones: [
        { x: 720, y: 50, w: 120, h: 110, dir: 1 }
      ],
      spikes: [
        { x: 440, y: 60, w: 64, h: 22, dir: 'down' }
      ],
      gem: { x: 472, y: 135 },
      torches: TORCHES(180, 480, 810),
      doors: [DOOR(815, 372)],
      hints: H(
        'You can’t jump the giant chasm — check that bright button on the left ledge.',
        'Press the button to flip gravity upside-down and walk along the ceiling!',
        'Hit the button at x=240, float up to the ceiling, hop carefully under the hanging ceiling spikes (grabbing the Truth Gem!), and walk into the purple ▼ zone on the right to drop down to the door.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 22 ====================
    {
      stage: 22,
      title: 'Portal Pranks',
      theme: 'arcane',
      narrator: 'Swirly purple magic! What could possibly go wrong?',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 560),
        FLOOR(620, 340),
        { x: 620, y: 220, w: 32, h: 220 },
        { x: 240, y: 320, w: 100, h: 22 }
      ]),
      portals: [
        { x: 440, y: 382, w: 40, h: 56, pairId: 'A', color: '#ff6b9d' },
        { x: 140, y: 382, w: 40, h: 56, pairId: 'A', color: '#ff6b9d' },
        { x: 270, y: 262, w: 40, h: 56, pairId: 'B', color: '#72efdd' },
        { x: 690, y: 382, w: 40, h: 56, pairId: 'B', color: '#72efdd' }
      ],
      gem: { x: 520, y: 265 },
      torches: TORCHES(150, 480, 810),
      doors: [DOOR(820, 372)],
      hints: H(
        'Two portal pairs exist: pink swirls on the floor, and teal swirls higher up.',
        'The pink floor portal just loops you straight back to the start!',
        'Skip the pink portal, jump onto the platform at x=240, and step into the teal portal to warp behind the locked wall right next to the exit. (Jump right from the platform for the gem!)',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 23 ====================
    {
      stage: 23,
      title: 'Mirror, Mirror',
      theme: 'arcane',
      narrator: 'Your reflection actually does something useful for once.',
      spawn: { x: 680, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 468, y: 24, w: 24, h: 416 },
        { x: 760, y: 220, w: 24, h: 220, id: 'gate23', style: 'gate' }
      ]),
      mirrorClones: [
        { axisX: 480 }
      ],
      plates: [
        { x: 210, y: 432, w: 62, h: 8, targetId: 'gate23', action: 'open', latch: true, text: 'Nice teamwork, me!' }
      ],
      gem: { x: 560, y: 295 },
      torches: TORCHES(220, 740),
      doors: [DOOR(835, 372)],
      hints: H(
        'See the glowing blue clone mirroring every step you take across the center wall?',
        'Walking LEFT sends your mirror clone RIGHT — and walking RIGHT sends it LEFT!',
        'Walk RIGHT/LEFT so your blue clone steps onto the golden pressure plate at x=210 (left side) to permanently open your right-side gate. Then walk through to the exit!',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 24 ====================
    {
      stage: 24,
      title: 'The Honest Liar',
      theme: 'adventure',
      narrator: 'Three doors. Zero patience.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 28, y: 240, w: 120, h: 24 }
      ]),
      falseWalls: [{ x: 120, y: 264, w: 28, h: 100 }],
      keys: [{ x: 72, y: 318, id: 'k24' }],
      spikes: [{ x: 590, y: 418, w: 64, h: 22, decoy: true }],
      doors: [
        DOOR(340, 372, { decoy: true, fakeText: 'NOPE!' }),
        DOOR(520, 372, { decoy: true, fakeText: 'CARDBOARD!' }),
        DOOR(810, 372, { locked: true, id: 'd24', lockText: 'FIND KEY' })
      ],
      gem: { x: 72, y: 195 },
      torches: TORCHES(220, 480, 780),
      hints: H(
        'The first two doors are flat decoys, and the third golden door is locked.',
        'Where’s the key? Check the shimmering wall section right near the LEFT side!',
        'Jump up left through the shimmering wall at x=120 to grab the real Key (and top Truth Gem!), then walk straight across the wobbly foam spikes to unlock the far-right door.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 25 ====================
    {
      stage: 25,
      title: 'Arrow Ballet',
      theme: 'adventure',
      narrator: 'Try dancing! It won’t help, but it’s funny.',
      spawn: { x: 64, y: 396 },
      solids: ROOM([FLOOR(0, 960)]),
      boxes: [{ x: 190, y: 398, w: 42, h: 42 }],
      plates: [{ x: 370, y: 432, w: 58, h: 8, targetId: 'sh25b', action: 'disable', latch: true, text: 'Lower shooter jammed!' }],
      shooters: [
        { x: 904, y: 406, dir: 'left', interval: 1.5, delay: 0.3, speed: 350, id: 'sh25b' },
        { x: 904, y: 332, dir: 'left', interval: 2.3, delay: 1.0, speed: 320 }
      ],
      gem: { x: 610, y: 270 },
      torches: TORCHES(180, 480, 800),
      doors: [DOOR(820, 372)],
      hints: H(
        'The golden floor plate turns off the dangerous lower arrow-shooter.',
        'Push the crate in front of you to shield against arrows while moving it onto the plate!',
        'Push the crate right onto the plate at x=370 to shut off the bottom shooter, then simply walk under the high arrows (jump for the Truth Gem between shots!) to reach the door.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 26 ====================
    {
      stage: 26,
      title: 'Ghost & Lantern',
      theme: 'arcane',
      darkness: 0.52,
      narrator: 'Turn out the light and even the shadows get confused.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 360, y: 360, w: 120, h: 20, oneWay: true }
      ]),
      ghosts: [
        { x: 620, y: 310, speed: 88, radius: 700, shyInDark: false }
      ],
      lanternSecrets: [
        { x: 460, y: 416, w: 96, h: 24, kind: 'solidWhenOff' },
        { x: 580, y: 380, w: 96, h: 24, kind: 'solidWhenOff' }
      ],
      gem: { x: 420, y: 295 },
      torches: TORCHES(150, 820),
      doors: [DOOR(820, 372)],
      hints: H(
        'Keep your lantern ON while staring at the ghost to freeze it — or flip it OFF to cross the dark blue bridges.',
        'The ghost will chase when your lantern is off OR your back is turned, so jump cleanly onto the upper ledge first!',
        'Jump up at x=360 for the Truth Gem while facing the ghost, then sprint right to the exit — briefly look back once after turning off the lantern to jump over the bridge if needed.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 27 ====================
    {
      stage: 27,
      title: 'Button Avalanche',
      theme: 'adventure',
      narrator: 'Three shiny buttons! Only one isn’t a prank.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 220, y: 340, w: 90, h: 20, oneWay: true },
        { x: 420, y: 340, w: 90, h: 20, oneWay: true },
        { x: 620, y: 340, w: 90, h: 20, oneWay: true },
        { x: 760, y: 200, w: 28, h: 240, id: 'gate27', style: 'gate' }
      ]),
      buttons: [
        { x: 249, y: 316, w: 32, h: 24, decoy: true, fakeEffect: 'confetti', fakeText: 'YAY?' },
        { x: 449, y: 316, w: 32, h: 24, decoy: true, fakeEffect: 'say', say: 'That one just adjusts my ego. Try the right ledge!', fakeText: 'NOPE' },
        { x: 649, y: 316, w: 32, h: 24, targetId: 'gate27', action: 'open', text: 'REAL!' }
      ],
      gem: { x: 465, y: 220 },
      torches: TORCHES(180, 480, 810),
      doors: [DOOR(820, 372)],
      hints: H(
        'Two of the three buttons are slightly crooked matte orange decoys.',
        'Check the rightmost platform — its button is straight and glossy red!',
        'Skip the first two decoy buttons (grab the Truth Gem high above the middle ledge!), press the glossy red button at x=649 to open the gate, and exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 28 ====================
    {
      stage: 28,
      title: 'The Missing Gear',
      theme: 'arcane',
      narrator: 'Gate mechanism broken! If only you had a spare Settings Gear...',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 680, y: 180, w: 30, h: 260, id: 'gate28', style: 'gate' }
      ]),
      settingsTricks: [
        { kind: 'missingGear', x: 540, y: 376, w: 46, h: 46, targetId: 'gate28' }
      ],
      signs: [{ x: 260, y: 418, label: 'GEAR?', text: 'MISSING GEAR! Have you checked your actual Settings menu? Seriously!' }],
      gem: { x: 410, y: 295 },
      torches: TORCHES(160, 480, 820),
      doors: [DOOR(820, 372)],
      hints: H(
        'Notice the dashed empty Gear slot in front of the golden gate?',
        'This puzzle breaks the fourth wall! Open the game’s Settings menu (top-right gear button or Start/Pause).',
        'Inside Settings, tap the pulsing golden Gear icon to borrow it, close Settings, and walk your Explorer right into the dashed Gear slot at x=540 to open the gate!',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 29 ====================
    {
      stage: 29,
      title: 'Shhh, Sleeping Guard',
      theme: 'adventure',
      narrator: 'He hates loud games. Actually, ANY sound wakes him up!',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 480, y: 24, w: 120, h: 300 }
      ]),
      settingsTricks: [
        { kind: 'muteGuard', x: 518, y: 384, w: 46, h: 56, guardText: 'TOO LOUD! Turn SFX Volume down to 0 in Settings!' }
      ],
      gem: { x: 320, y: 290 },
      torches: TORCHES(160, 420, 810),
      doors: [DOOR(820, 372)],
      hints: H(
        'The angry guard blocks the entire hallway and shoves you back every time.',
        'Listen to his complaint! He says it’s too loud — check your Settings menu!',
        'Open Settings and drag the SFX Volume slider all the way to 0. The guard falls fast asleep (Zzz), letting you stroll right past him to the exit!',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 30 ====================
    {
      stage: 30,
      title: 'The Floating Title',
      theme: 'arcane',
      narrator: 'This chasm is 100% impossible. Unless you stand on the UI.',
      spawn: { x: 66, y: 396 },
      solids: ROOM([
        FLOOR(0, 210),
        FLOOR(740, 220)
      ]),
      hudTricks: [
        { kind: 'titlePlatform', x: 280, y: 376, w: 170, h: 34, text: 'STAGE 30: UNREACHABLE' },
        { kind: 'hintBlock', x: 510, y: 356, w: 165, h: 34, text: 'TOTALLY NOT A FLOOR' }
      ],
      gem: { x: 478, y: 248 },
      torches: TORCHES(130, 820),
      doors: [DOOR(815, 372)],
      hints: H(
        'Two glowing framed HUD text boxes are hovering over the bottomless pit.',
        'Those UI banners are physically solid platforms!',
        'Jump onto the "STAGE 30: UNREACHABLE" banner, leap to "TOTALLY NOT A FLOOR" (grab the Truth Gem above!), and hop onto the right ledge exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 31 ====================
    {
      stage: 31,
      title: 'Ice & Arrows',
      theme: 'adventure',
      narrator: 'Slippery floors meet pointy wood. Peak castle engineering.',
      spawn: { x: 60, y: 396 },
      solids: ROOM([
        FLOOR(0, 170),
        { x: 170, y: 440, w: 560, h: 100, ice: true },
        FLOOR(730, 230)
      ]),
      shooters: [
        { x: 904, y: 406, dir: 'left', interval: 2.1, delay: 0.4, speed: 310 }
      ],
      springs: [
        { x: 440, y: 422, w: 46, h: 18, power: 680 }
      ],
      gem: { x: 463, y: 215 },
      torches: TORCHES(140, 470, 830),
      doors: [DOOR(820, 372)],
      hints: H(
        'Low arrows zip right across the shiny ice floor.',
        'Time your jump over the arrow — the teal spring launches you high above the firing line!',
        'Wait for an arrow to pass, glide across the ice, use the teal spring at x=440 to snag the Truth Gem high up, and land past the shooter straight into the exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 32 ====================
    {
      stage: 32,
      title: 'Double Box Express',
      theme: 'adventure',
      narrator: 'Two boxes. One hallway. Maximum cardio.',
      spawn: { x: 60, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 710, y: 220, w: 28, h: 220, id: 'gate32', style: 'gate' }
      ]),
      boxes: [
        { x: 170, y: 398, w: 40, h: 40 },
        { x: 240, y: 398, w: 40, h: 40 }
      ],
      plates: [
        { x: 520, y: 432, w: 60, h: 8, targetId: 'gate32', action: 'open', latch: true, text: 'Click! Gate open.' }
      ],
      shooters: [
        { x: 904, y: 406, dir: 'left', interval: 1.65, delay: 0.4, speed: 340 }
      ],
      gem: { x: 550, y: 300 },
      torches: TORCHES(180, 490, 820),
      doors: [DOOR(820, 372)],
      hints: H(
        'The arrow-shooter fires steadily across the pressure plate.',
        'Push the front box forward as a shield until it lands right on the golden plate!',
        'Push the rightmost crate onto the plate at x=520 to latch the gate open while blocking arrows, jump for the Truth Gem, and jog through the open gate.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 33 ====================
    {
      stage: 33,
      title: 'Gravity Gauntlet',
      theme: 'arcane',
      narrator: 'Up, down, up, down... try not to get dizzy.',
      spawn: { x: 62, y: 396 },
      solids: ROOM([
        FLOOR(0, 290),
        FLOOR(650, 310),
        { x: 28, y: 24, w: 904, h: 36 },
        { x: 350, y: 250, w: 240, h: 24 }
      ]),
      gravityZones: [
        { x: 190, y: 260, w: 80, h: 180, dir: -1 },
        { x: 670, y: 60, w: 80, h: 210, dir: 1 }
      ],
      spikes: [
        { x: 420, y: 228, w: 80, h: 22, dir: 'up' },
        { x: 420, y: 60, w: 64, h: 22, dir: 'down', decoy: true }
      ],
      gem: { x: 452, y: 120 },
      torches: TORCHES(160, 480, 820),
      doors: [DOOR(820, 372)],
      hints: H(
        'Step into the purple ▲ zone to flip to the ceiling, and the green ▼ zone to drop back.',
        'The ceiling spikes are wobbly foam decoys! You can bounce straight through them.',
        'Walk into the left ▲ gravity zone, breeze across the ceiling past the foam spikes to grab the Truth Gem, and drop through the right ▼ zone beside the exit.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 34 ====================
    {
      stage: 34,
      title: 'The Hall of Everything Lies',
      theme: 'arcane',
      narrator: 'Everything you learned so far... all lying at once!',
      spawn: { x: 62, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 180, y: 295, w: 28, h: 65 },
        { x: 28, y: 275, w: 180, h: 24 },
        { x: 215, y: 358, w: 64, h: 20, oneWay: true }
      ]),
      falseWalls: [{ x: 180, y: 360, w: 28, h: 80 }],
      keys: [{ x: 80, y: 396, decoy: true }, { x: 80, y: 235, id: 'k34' }],
      mimics: [{ x: 430, y: 410, mimic: true }],
      spikes: [{ x: 560, y: 418, w: 96, h: 22, decoy: true }],
      ghosts: [{ x: 700, y: 320, speed: 78, radius: 420 }],
      doors: [
        DOOR(330, 372, { decoy: true, fakeText: 'FAKE!' }),
        DOOR(820, 372, { locked: true, lockText: 'REAL KEY!' })
      ],
      gem: { x: 608, y: 295 },
      torches: TORCHES(160, 480, 820),
      hints: H(
        'Ignore the mimic chest, the painted door, and the suspiciously pale pink decoy key!',
        'The real golden Key is up on the high left ledge — jump through/above the shimmering wall.',
        'Collect the real Key above x=80 (jump from the left ledge), cross the foam spikes (grab the Truth Gem!), stare down the shy ghost briefly, and unlock the far-right door.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 35 ====================
    {
      stage: 35,
      title: 'Royal Warm-Up',
      theme: 'adventure',
      narrator: 'Throne room is next door. Try not to trip on the welcome mat.',
      spawn: { x: 58, y: 396 },
      solids: ROOM([
        FLOOR(0, 170),
        { x: 290, y: 410, w: 130, h: 130, ice: true },
        FLOOR(740, 220),
        { x: 680, y: 210, w: 28, h: 160 },
        { x: 560, y: 340, w: 100, h: 20 }
      ]),
      crumble: [
        { x: 185, y: 428, w: 88, h: 24, delay: 0.4, respawn: 2.2 }
      ],
      lanternSecrets: [
        { x: 438, y: 390, w: 100, h: 22, kind: 'solidWhenOff' }
      ],
      falseWalls: [
        { x: 680, y: 370, w: 28, h: 70 }
      ],
      shooters: [
        { x: 904, y: 332, dir: 'left', interval: 2.2, delay: 0.6, speed: 300 }
      ],
      gem: { x: 610, y: 270 },
      torches: TORCHES(120, 460, 820),
      doors: [DOOR(820, 372)],
      hints: H(
        'Four mini-tricks in a row: crumble slab → ice → dark lantern bridge → shimmering false wall!',
        'Toggle your Lantern OFF when crossing x=438 so the blue bridge solidifies.',
        'Cross the cracked slab onto ice, turn Lantern OFF to hop the blue bridge to the platform (x=560) for the Truth Gem, then dodge/duck the arrow and walk through the shimmering wall at x=680.',
        'Skip & Go to Next Stage'
      )
    },

    // ==================== STAGE 36 (BOSS!) ====================
    {
      stage: 36,
      title: 'Boss: Sir Red Herring',
      theme: 'boss',
      narrator: 'Behold Sir Red Herring! Stomp his golden crown OR press his red buttons!',
      spawn: { x: 80, y: 396 },
      solids: ROOM([
        FLOOR(0, 960),
        { x: 120, y: 335, w: 110, h: 20, oneWay: true },
        { x: 730, y: 335, w: 110, h: 20, oneWay: true }
      ]),
      springs: [
        { x: 250, y: 422, w: 46, h: 18, power: 710 },
        { x: 660, y: 422, w: 46, h: 18, power: 710 }
      ],
      spikes: [
        { x: 420, y: 418, w: 96, h: 22, decoy: true }
      ],
      buttons: [
        { x: 159, y: 311, w: 32, h: 24, targetId: 'BOSS', action: 'hurtBoss', text: 'BONK!', cooldown: 1.5 },
        { x: 769, y: 311, w: 32, h: 24, targetId: 'BOSS', action: 'hurtBoss', text: 'BONK!', cooldown: 1.5 }
      ],
      boss: {
        x: 520,
        y: 348,
        hp: 3,
        name: 'Sir Red Herring',
        title: 'Gatekeeper of Castle 1'
      },
      gem: { x: 478, y: 180 },
      torches: TORCHES(150, 360, 600, 810),
      doors: [DOOR(845, 372, { locked: true, id: 'bossDoor36', lockText: 'DEFEAT BOSS' })],
      hints: H(
        'The foam spikes in the center are harmless! Watch the boss’s slam — it shoots two slow side arrows.',
        'You can defeat Sir Red Herring either by stomping his glowing crown OR hitting the two high red BONK buttons!',
        'Use the two teal springs to jump over his slams and grab the high Truth Gem, then hit the left/right platform buttons (or stomp his crown) 3 times to unlock the Grand Exit to Castle 2!',
        'Skip & Go to Next Stage'
      )
    }
  ];

  // Register Castle 1 cleanly into global registry
  window.TLC_CASTLES = window.TLC_CASTLES || [];
  window.TLC_CASTLES[0] = {
    id: 1,
    name: 'The Welcome Keep',
    subtitle: 'Foam traps, lying signs & Sir Red Herring',
    stageRange: '1–36',
    totalStages: 36,
    music: 'adventure',
    available: true,
    accent: '#f2b84b',
    icon: '🏰',
    stages
  };
})();
