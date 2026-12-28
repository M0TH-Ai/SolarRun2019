/* SOLAR RUN 2019 — a 16-bit style pseudo-3D arcade racer. */
(function () {
  'use strict';

  const W = 320, VIEW_H = 180, HUD_Y = 180, HUD_H = 44;
  // The road is wide: at the car's depth a lane is about 175 px on screen, so
  // the 88 px player car keeps clear tarmac on both sides. ROAD_HALF (playerX
  // units) is unchanged, so lanes, fork sides and collisions stay in the same
  // places; only the pixel scale of the road grows.
  const ROAD_W = 2800, ROAD_KEEP = 2200 / ROAD_W;
  const SEG_LEN = 200, LANES = 4, DRAW_DIST = 320, ROAD_HALF = 1.1;
  const ROAD_UNIT = ROAD_W / ROAD_HALF;    // world x per playerX unit: the road edge sits at ±ROAD_HALF
  // 104 degree field of view: the camera sits close behind the car and the far
  // road is drawn a little larger, so traffic on the far side of a two-way road
  // shows up sooner above the horizon. Player depth is CAM_HEIGHT * CAM_DEPTH,
  // so the road width at the car never changes with FOV.
  const CAM_HEIGHT = 1000, FOV = 104, CAM_DEPTH = 1 / Math.tan((FOV / 2) * Math.PI / 180);
  // View framing follows the high, top-down Lotus viewpoint: the horizon sits
  // just above the middle of the playfield (y 92 of 180) and the steeper
  // CAM_YSCALE looks down on the road, so more tarmac - and more of the
  // oncoming road - shows ahead of the car. The road is a little wider
  // (ROAD_HALF) while cars keep their size, so each lane has more room to dodge.
  const HORIZON_Y = 92, CAM_XSCALE = 0.78, CAM_YSCALE = 0.967;
  const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH;
  const STEP = 1 / 60;
  const MAX_SPEED = SEG_LEN / STEP;
  const BOOST_MULT = 1.36;
  const BOOST_MAX = MAX_SPEED * BOOST_MULT;
  // US OutRun 2019 speedometer: 341 km/h at normal top speed, 682 km/h at
  // the end of a rocket boost. Physics speed is unchanged; the readout maps
  // the normal range to 341 and the boost range on up to 682.
  const TOP_KMH = 341;
  const BOOST_KMH = 682;
  const ACCEL = MAX_SPEED / 4.6;
  const BRAKING = -MAX_SPEED / 1.15;
  const DECEL = -MAX_SPEED / 5.4;
  const OFFROAD_DECEL = -MAX_SPEED / 1.9;
  const OFFROAD_LIMIT = MAX_SPEED / 3.3;
  // Curve pull is off: bends never move the car on their own.
  // OutRun 2019 rocket gauge: the rainbow band fills at speed, then the white
  // TURBO band primes in high gear and fires the rocket by itself.
  const TURBO_CHARGE_TIME = 2.4;
  const TURBO_PRIME_TIME = 1.7;
  // Manual gearbox: LOW caps the car at 58% of top speed. The rainbow band can
  // fill in LOW, but the white TURBO band only fills in HIGH, which restores
  // full speed with 10% sharper acceleration.
  const LOW_GEAR = 0.58;
  const HIGH_ACCEL = 1.10;
  const TURBO_KICK = 1.7;
  const PLAYER_HALF = 0.14;
  // Car-to-car hit box: narrower and shorter than the car art, so a close pass
  // stays clean and only a real touch crashes the player.
  const PLAYER_HIT_HALF = 0.065, HIT_Z_FRONT = -170, HIT_Z_BACK = 290;
  const INTRO_DUR = 6.2;      // seconds of boot intro before the title menu
  // Race clock for the whole four-stage run. A clean run takes about 32
  // minutes; rushed runs about 20, slow runs close to 45. Checkpoints and the
  // stage extension keep the clock topped up.
  const START_TIME = 240;
  const TAU = Math.PI * 2;
  // Difficulty levels. Each one sets the stage timer, time extend, checkpoint
  // time multiplier, traffic density, rival pace, crash recovery, and how often
  // a police chase starts. The clock is generous on every level: a clean four-
  // stage run takes about 32 minutes, with ~20 minutes for a rushed run using
  // turbo and shortcuts and ~45 minutes for a slow, crash-heavy run.
  const DIFFS = [
    { name: 'EASY', time: 280, extend: 280, cpMul: 1.15, density: 0.78, rival: 0.855, crash: 0.68, chase: 0.35, chaseLen: 6 },
    { name: 'NORMAL', time: 240, extend: 240, cpMul: 1.0, density: 1.0, rival: 0.925, crash: 0.9, chase: 0.65, chaseLen: 8 },
    { name: 'HARD', time: 200, extend: 200, cpMul: 0.82, density: 1.22, rival: 0.975, crash: 1.1, chase: 0.85, chaseLen: 10 }
  ];
  const CONTINUES_PER_RACE = 3;
  const CONTINUE_TIME = 150;
  // Four rival racers share the road with the player: two Classic cars and two
  // NVintage cars. The tag colour is used for the name label over the car.
  const RIVAL_DEFS = [
    { name: 'VIPER', car: 7, paint: 1, tag: '#ff8a6a' },
    { name: 'NOVA', car: 4, paint: 3, tag: '#8fc8ff' },
    { name: 'RAZE', car: 1, paint: 2, tag: '#ffd45c' },
    { name: 'FLUX', car: 2, paint: 4, tag: '#8fe0a0' }
  ];
  const OPT_DEFAULTS = { difficulty: 1, muted: false, music: 8, sfx: 8, shake: 1, flash: 1, radio: 0, gearbox: 0 };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (n, m) => ((n % m) + m) % m;
  const pad = (n, len) => String(Math.max(0, Math.floor(n))).padStart(len, '0');
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mk(w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    return [cv, c];
  }
  function poly(c, x1, y1, x2, y2, x3, y3, x4, y4, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4);
    c.closePath(); c.fill();
  }

  // ---------------- stage definitions ----------------
  // Four main stages, run in order:
  //   1 CORAL BAY 19 -> 2 SUNSET COAST -> 3 SKYWAY 19 -> 4 PARADOX CITY (finale)
  // Each stage splits its road into 2-way or 3-way forks at checkpoints and
  // all branches rejoin one shared finish line before the next stage.
  // world = how the stage looks and what its air is in this time period:
  //   art     backdrop key for Art.buildStageAssets (sky + 3 skyline views)
  //   weather pool of air kinds; one entry is rolled at random for each run
  // A time-travel system can swap a stage's world block without touching its
  // route geometry, rules or art code.
  // theme = THEMES index; track = music track; traffic = density / class bias;
  // lanes = total lanes (default 4). The interstates (CORAL BAY 19, SKYWAY 19)
  // carry 5 lanes: 2 oncoming lanes plus 3 lanes for the player.
  const MAIN_STAGE_COUNT = 4;
  const NIGHT_STAGES = { skyway: 1, harbor: 1 };
  const RULE_INFO = {
    log: { name: 'LOG RAMPS', desc: 'HIT THE FLOODED DIP FAST TO JUMP THE LOG' },
    night: { name: 'NIGHT RUN', desc: 'HEADLIGHTS ON IN THE DARK - LIGHTS AND LOW GRIP' },
    storm: { name: 'TIME STORM', desc: 'LONG CHECKPOINT GAPS - GRAB TIME AND TURBO' }
  };
  // ---------------- time travel ----------------
  // Every stage and section can live in one of four eras. The present is the
  // stage you know; the other three are time-travel worlds with their own sky
  // and skylines (see Art.buildEraAssets). A race starts in the present and the
  // game picks the era of each new section from how you drove the last one.
  const ERAS = [
    { id: 'past', name: 'PAST', col: '#ffb46a' },
    { id: 'present', name: 'PRESENT', col: '#ffd36a' },
    { id: 'good', name: 'GOOD FUTURE', col: '#7fe8a0' },
    { id: 'bad', name: 'BAD FUTURE', col: '#ff6a6a' }
  ];
  function eraIndex(id) { for (let i = 0; i < ERAS.length; i++) if (ERAS[i].id === id) return i; return 1; }
  function eraInfo(id) { return ERAS[eraIndex(id)]; }
  // ---------------- era ground palettes ----------------
  // The skyline and sky change with the era; the ground and water are tinted
  // to match, so a BAD FUTURE road sits on night-blue ground and a PAST road on
  // dusty ground. basePalette keeps the authored palette of each stage.
  function eraMixCol(hex, f, sat, tr, tg, tb, amt) {
    const n = parseInt(String(hex).slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const l = r * 0.3 + g * 0.59 + b * 0.11;
    r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat;
    r = r + (tr - r) * amt; g = g + (tg - g) * amt; b = b + (tb - b) * amt;
    r = Math.max(0, Math.min(255, Math.round(r * f)));
    g = Math.max(0, Math.min(255, Math.round(g * f)));
    b = Math.max(0, Math.min(255, Math.round(b * f)));
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  // Per-stage ground tints per era. [light factor, saturation, tint r/g/b, tint amount]
  // so a BAD FUTURE road in the desert is rust, the refinery port is olive and
  // the storm coast is cold teal, and every GOOD FUTURE road takes its own light.
  const ERA_TINT = {
    coralbay:      { past: [1.0, 0.88, 236, 200, 128, 0.22], good: [1.08, 1.16, 206, 250, 186, 0.10], bad: [0.60, 0.55, 40, 34, 120, 0.56] },
    coast:      { past: [1.0, 0.90, 244, 180, 112, 0.28], good: [1.08, 1.10, 255, 214, 150, 0.16], bad: [0.60, 0.60, 70, 28, 104, 0.52] },
    skyway:     { past: [0.92, 0.82, 120, 120, 190, 0.34], good: [1.04, 1.10, 190, 240, 250, 0.12], bad: [0.58, 0.50, 34, 32, 112, 0.58] },
    paradox:    { past: [0.98, 0.86, 226, 170, 130, 0.26], good: [1.08, 1.12, 255, 236, 170, 0.16], bad: [0.58, 0.62, 54, 30, 116, 0.55] },
    mesa:       { past: [1.0, 0.86, 236, 176, 108, 0.30], good: [1.08, 1.06, 255, 226, 140, 0.16], bad: [0.66, 0.56, 118, 54, 40, 0.50] },
    harbor:     { past: [1.0, 0.86, 236, 190, 118, 0.26], good: [1.06, 1.08, 255, 204, 170, 0.14], bad: [0.58, 0.52, 58, 70, 48, 0.55] },
    ridge:      { past: [0.98, 0.86, 220, 182, 130, 0.24], good: [1.06, 1.10, 214, 244, 255, 0.16], bad: [0.66, 0.48, 86, 58, 118, 0.48] },
    stormcoast: { past: [0.90, 0.78, 150, 160, 190, 0.26], good: [1.08, 1.16, 200, 250, 196, 0.12], bad: [0.58, 0.54, 28, 74, 88, 0.55] }
  };
  const eraPalCache = {};
  function eraPalette(def, era) {
    const base = def.basePalette || def.palette;
    if (!era || era === 'present') return base;
    const k = (def.id || def.name) + '|' + era;
    if (eraPalCache[k]) return eraPalCache[k];
    const P = Object.assign({}, base);
    // [light factor, saturation, tint r/g/b, tint amount]
    const tint = ERA_TINT[(def.world && def.world.art) || 'coralbay'] || ERA_TINT.coralbay;
    const gs = tint[era] || (era === 'bad' ? [0.62, 0.52, 44, 34, 122, 0.56] : era === 'past' ? [1.0, 0.86, 236, 190, 118, 0.26] : [1.08, 1.16, 206, 250, 186, 0.10]);
    for (const key of ['groundLight', 'groundDark', 'water', 'waterDark']) {
      if (P[key]) P[key] = eraMixCol(P[key], gs[0], gs[1], gs[2], gs[3], gs[4], gs[5]);
    }
    eraPalCache[k] = P;
    return P;
  }
  // Championship: 9-6-4-2-1 points for the player and the four rivals.
  const CHAMP_PTS = [9, 6, 4, 2, 1];
  const CHAMP_NAMES = ['YOU', 'VIPER', 'NOVA', 'RAZE', 'FLUX'];
  function stageRule() { return (G.stage && G.stage.rule) || null; }
  function legNo() { return G.stageIndex + 1; }
  function isFinalStage() { return G.stageIndex >= MAIN_STAGE_COUNT - 1; }
  // Four main stages branch into 30 distinct routes in total:
  //   CORAL BAY 19  2 x 2      = 4 routes
  //   SUNSET COAST 3 x 2       = 6 routes
  //   SKYWAY 19    2 x 2 x 2   = 8 routes
  //   PARADOX CITY 3 x 2 x 2   = 12 routes
  //                                 30 routes in all
  // Each fork is a 2-way or 3-way split at a checkpoint. Every branch rejoins
  // the stage's single shared finish line before the next stage starts. Mid-
  // section secret ramps ease onto a sky bridge or into a tunnel that holds to
  // the end of that section, skips a slice of the route, then rejoins it.
  // recipes / finishRecipe = road pattern indices (STAGE_PATTERNS) used by the
  // start, branch and finish pieces.
  const STAGE_DEFS = [
    {
      id: 'coralbay', name: 'CORAL BAY 19', sub: 'INTERSTATE', theme: 0, track: 1, lanes: 5, oncoming: true, startX: 0.55,
      accent: '#f0b24a', world: { art: 'coralbay', weather: ['clear', 'clear', 'clear', 'fog', 'leaves'] },
      traffic: { density: 0.95, fast: 1.0, slow: 1.0 }, rule: null,
      length: 24600, forks: [2, 2], forkNames: [['BAY LOOP', 'SKY BRIDGE'], ['HARBOR', 'CANAL']],
      recipes: [0, 4, 7, 5, 3, 6], finishRecipe: 0,
      palette: { groundLight: '#4c8f3c', groundDark: '#3f7d35', roadLight: '#4c555b', roadDark: '#414a50', rumbleLight: '#c94438', rumbleDark: '#efe4c4', laneLight: '#efe4c4', laneDark: '#d1c6a8', centerLight: '#f2c14e', centerDark: '#d9a437', base: '#5b98d6', water: '#3f86a6', waterDark: '#327696', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#3a3a3a', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'coast', name: 'SUNSET COAST', sub: 'PACIFIC HIGHWAY', theme: 1, track: 2, lanes: 5, oncoming: true, zipBarrier: true, startX: 0.55,
      coast: { side: -1, sandLight: '#e2cd90', sandDark: '#cbb476', foam: '#f6f1de' },
      accent: '#f08a4b', world: { art: 'coast', weather: ['clear', 'clear', 'fog', ['clear', 'fog'], 'leaves'] },
      traffic: { density: 0.9, fast: 1.1, slow: 0.9 }, rule: 'log',
      length: 24800, forks: [3, 2], forkNames: [['BEACH', 'CLIFF', 'PINES'], ['PIER', 'CANYON']],
      recipes: [1, 3, 4, 6, 0, 2], finishRecipe: 1,
      palette: { groundLight: '#9a8c50', groundDark: '#8a7c46', roadLight: '#4d525b', roadDark: '#42474f', rumbleLight: '#cf4a3a', rumbleDark: '#f4e8cc', laneLight: '#f4e8cc', laneDark: '#d6c8a8', base: '#2a7a92', water: '#2f7f95', waterDark: '#267086', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#2f3338', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'skyway', name: 'SKYWAY 19', sub: 'HARBOR SKYWAY', theme: 2, track: 3, lanes: 5, oncoming: true, startX: 0.55,
      accent: '#7fc8bc', world: { art: 'skyway', weather: ['clear', 'rain', 'fog', ['clear', 'rain'], 'clear'] },
      traffic: { density: 0.95, fast: 1.15, slow: 1.0 }, rule: 'night',
      length: 25000, forks: [2, 2, 2], forkNames: [['LOWER DECK', 'UPPER DECK'], ['EAST LOOP', 'WEST LOOP'], ['TUNNEL', 'RIVER']],
      recipes: [5, 6, 0, 3, 4, 7], finishRecipe: 5,
      palette: { groundLight: '#1c3a54', groundDark: '#173148', roadLight: '#343e4b', roadDark: '#2a333f', rumbleLight: '#efe4c4', rumbleDark: '#b84036', laneLight: '#efe4c4', laneDark: '#c9bfa2', centerLight: '#e8b84a', centerDark: '#c89832', base: '#13213a', water: '#102a44', waterDark: '#0c223a', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#222c38', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'paradox', name: 'PARADOX CITY', sub: 'FINAL HORIZON', theme: 3, track: 4, oncoming: false, startX: -0.275,
      accent: '#ffb347', world: { art: 'paradox', weather: ['clear', 'fog', ['clear', 'storm'], 'rain', 'fog'] },
      traffic: { density: 1.0, fast: 1.1, slow: 0.95 }, rule: 'storm',
      length: 25200, forks: [3, 2, 2], forkNames: [['CLOCKWORK', 'MIDTOWN', 'STAR GATE'], ['ECHO ROAD', 'SKY RING'], ['TIME CORE', 'OLD WORLD']],
      recipes: [6, 5, 4, 0, 3, 1, 7], finishRecipe: 6,
      palette: { groundLight: '#2e2c54', groundDark: '#262446', roadLight: '#45425e', roadDark: '#39364f', rumbleLight: '#ffb347', rumbleDark: '#f4ecd8', laneLight: '#f4ecd8', laneDark: '#cfc6ae', centerLight: '#ffe07a', centerDark: '#c9a83a', base: '#2a2250', water: '#2a3a5e', waterDark: '#223050', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#262446', rampRumbleDark: '#ffb347', rampLane: '#f4ecd4' }
    },
    // ---- Bonus stages: one unlocks each time a main stage is cleared ----
    // They are single-stage races with rivals, traffic, hazards and their own
    // music. They never change the four-stage championship or its standings.
    {
      id: 'mesa', name: 'RED MESA', sub: 'CANYON RUN', theme: 4, track: 5, lanes: 4, oncoming: false, startX: 0.275, bonus: true,
      accent: '#ff8748', world: { art: 'mesa', weather: ['clear', 'clear', 'dust', 'dust', 'leaves'] },
      traffic: { density: 0.95, fast: 1.0, slow: 1.05 }, rule: 'log',
      length: 22200, forks: [2, 2], forkNames: [['MESA', 'WASH'], ['MINE', 'RIVER']],
      recipes: [2, 4, 1, 3, 0, 7], finishRecipe: 2,
      palette: { groundLight: '#c77c4a', groundDark: '#b46a3c', roadLight: '#544a4a', roadDark: '#484042', rumbleLight: '#e8c27a', rumbleDark: '#a8422e', laneLight: '#f4e6c4', laneDark: '#d8c6a0', centerLight: '#ffe08a', centerDark: '#d9b65e', base: '#e09a62', water: '#3a8a9a', waterDark: '#2e7484', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#4a2e24', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'harbor', name: 'DUSK HARBOR', sub: 'TWILIGHT DOCKS', theme: 5, track: 6, lanes: 4, oncoming: false, startX: -0.275, bonus: true,
      coast: { side: 1, sandLight: '#b9aa8a', sandDark: '#a19070', foam: '#dfeaf0' },
      accent: '#7fc4ff', world: { art: 'harbor', weather: ['clear', 'rain', ['clear', 'leaves'], 'fog', 'clear'] },
      traffic: { density: 0.95, fast: 1.05, slow: 1.0 }, rule: 'night',
      length: 22600, forks: [3, 2], forkNames: [['QUAY', 'WAREHOUSE', 'BEACON'], ['PIER', 'CANAL']],
      recipes: [3, 5, 2, 7, 0, 1, 4], finishRecipe: 3,
      palette: { groundLight: '#34405a', groundDark: '#2c364e', roadLight: '#474c5c', roadDark: '#3d4252', rumbleLight: '#f0d9a4', rumbleDark: '#b65444', laneLight: '#f2e8d4', laneDark: '#d2c6b0', centerLight: '#ffcc66', centerDark: '#d4a44c', base: '#283354', water: '#24406a', waterDark: '#1c3458', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#2c3450', rampRumbleDark: '#f0d9a4', rampLane: '#f4ecd4' }
    },
    {
      id: 'ridge', name: 'GOLD RIDGE', sub: 'GOLDEN HILLS', theme: 6, track: 7, lanes: 4, oncoming: false, startX: 0.275, bonus: true,
      accent: '#ffd45c', world: { art: 'ridge', weather: ['clear', 'clear', ['clear', 'leaves'], 'leaves', 'fog'] },
      traffic: { density: 0.92, fast: 1.1, slow: 0.95 }, rule: null,
      length: 22800, forks: [2, 2, 2], forkNames: [['CREST', 'VALLEY'], ['PINES', 'LOOKOUT'], ['SUMMIT', 'GOLD ROAD']],
      recipes: [4, 1, 6, 2, 0, 3, 5], finishRecipe: 4,
      palette: { groundLight: '#b8903a', groundDark: '#a67e32', roadLight: '#4d4f55', roadDark: '#43454b', rumbleLight: '#f4e4c0', rumbleDark: '#b8503a', laneLight: '#f4ecd4', laneDark: '#d6ccb2', centerLight: '#ffd870', centerDark: '#d6b054', base: '#e0a850', water: '#3a86a0', waterDark: '#2e728a', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#3a3428', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'stormcoast', name: 'STORM COAST', sub: 'THUNDER BAY LHD', theme: 7, track: 8, lanes: 5, oncoming: true, leftHand: true, startX: -0.55, bonus: true,
      coast: { side: 1, sandLight: '#c2bda6', sandDark: '#a9a48c', foam: '#e8f2f4' },
      accent: '#9fe8ff', world: { art: 'stormcoast', weather: ['storm', 'storm', 'rain', ['clear', 'storm'], 'fog'] },
      traffic: { density: 1.0, fast: 1.05, slow: 1.0 }, rule: 'storm',
      length: 23000, forks: [3, 2, 2], forkNames: [['CLIFF WAY', 'BEACH', 'BEACON'], ['PIER', 'BAY'], ['STORM GATE', 'HARBOR']],
      recipes: [7, 2, 5, 3, 6, 0, 4], finishRecipe: 7,
      palette: { groundLight: '#2e4c46', groundDark: '#27423d', roadLight: '#3c4550', roadDark: '#333c47', rumbleLight: '#d8d2c0', rumbleDark: '#b04a3a', laneLight: '#e8e2d0', laneDark: '#c8c2b0', centerLight: '#ffce5c', centerDark: '#d4a646', base: '#1a2c3c', water: '#28527a', waterDark: '#1e4266', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#1e2a30', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    }
  ];
  for (const d of STAGE_DEFS) d.basePalette = d.palette;
  // Named destinations for the fictional exit ramps, one list per stage, set
  // in the place the stage is named after. An exit takes the name that
  // matches its number on the mile scale, so the exit sign and the barrier
  // milepost at the same ramp agree. Two-way stages (0 and 2) carry short
  // names: their exit gantry panel sits over our lanes only.
  const EXIT_NAMES = [
    // 0 CORAL BAY 19 - MIAMI
    ['OCEAN', 'CORAL', 'MARINA', 'PORT', 'BAY RD', 'PALMS', 'SUNSET', 'HARBOR', 'BRICKELL', 'DOWNTOWN', 'BEACH', 'RIVER', 'AIRPORT', 'STADIUM', 'MUSEUM', 'CAUSEWAY', 'BISCAYNE', 'FLAGLER'],
    // 1 SUNSET COAST - BIG SUR
    ['BIG SUR', 'CARMEL', 'MONTEREY', 'PACIFIC', 'LUCIA', 'RAGGED PT', 'SAN SIMEON', 'MORRO BAY', 'CAMBRIA', 'SOLVANG', 'PFEIFFER', 'HIGHWAY 1', 'COAST RD', 'CLIFF DR', 'BEACH RD', 'PINES', 'GORDA', 'SUR'],
    // 2 SKYWAY 19 - SEATTLE
    ['SENECA', 'JAMES', 'MERCER', 'ALASKAN', 'BALLARD', 'FREMONT', 'RAINIER', 'AIRPORT', 'CAPITOL', 'MADISON', 'HARBOR', 'SKYWAY', 'SOUND', 'PIKE', 'COLUMBIA', 'TERRY', 'UNION', 'DENNY'],
    // 3 PARADOX CITY - BOSTON
    ['BOSTON', 'FENWAY', 'BACK BAY', 'HARBOR', 'COMMON', 'BEACON', 'BOYLSTON', 'MASS AVE', 'LONGWOOD', 'CHARLES', 'CAMBRIDGE', 'SEAPORT', 'AIRPORT', 'SOUTH STN', 'NORTH END', 'QUINCY', 'CLOCKWORK', 'MIDTOWN'],
    // 4 RED MESA - SEDONA
    ['SEDONA', 'OAK CREEK', 'BELL ROCK', 'RED ROCK', 'AIRPORT', 'SLIDE ROCK', 'VERDE', 'FLAGSTAFF', 'CANYON', 'MESA', 'WASH', 'MINE', 'RIVER', 'COCONINO', 'JEROME', 'TUZIGOOT', 'SUNSET', 'CRATER'],
    // 5 DUSK HARBOR - SAN FRANCISCO
    ['MARINA', 'PRESIDIO', 'FISHERMAN', 'MARKET ST', 'VAN NESS', 'GEARY', 'BAY BRIDGE', 'TREASURE', 'QUAY', 'PIER', 'WAREHOUSE', 'BEACON', 'ALCATRAZ', 'SUTRO', 'HAIGHT', 'NOB HILL', 'UNION SQ', 'GOLDEN GATE'],
    // 6 GOLD RIDGE - GOLD COUNTRY
    ['AUBURN', 'COLOMA', 'PLACERVILLE', 'SUTTER CRK', 'ANGELS CAMP', 'SONORA', 'JAMESTOWN', 'YOSEMITE', 'GOLD RUN', 'NEVADA CTY', 'GRASS VLY', 'CREST', 'VALLEY', 'PINES', 'LOOKOUT', 'SUMMIT', 'GOLD ROAD', 'RIVER'],
    // 7 STORM COAST - TAMPA
    ['TAMPA', 'YBOR CITY', 'BAYSHORE', 'DALE MABRY', 'BUSCH', 'CAUSEWAY', 'WESTSHORE', 'AIRPORT', 'HARBOR', 'PIER', 'BAY', 'CLIFF WAY', 'BEACH', 'BEACON', 'STORM GATE', 'SUNSET', 'PALMETTO', 'HYDE PARK']
  ];
  function routeCount(def) { return (def.forks || []).reduce((n, a) => n * a, 1); }
  function sectionCount(def) { return (def.forks || []).length + 2; }
  // Skyline view of a section: START -> 0, fork i -> (i+1)%3, FINISH -> (n+1)%3.
  function previewView(sec) {
    const n = ((G.routeMeta && G.routeMeta.forks) || []).length;
    if (sec <= 0) return 0;
    if (sec > n) return (n + 1) % 3;
    return sec % 3;
  }

  // ---------------- lane layout ----------------
  // Base 4-lane road: half-width ROAD_HALF. A 5-lane highway scales the whole road
  // up (5/4) so every lane keeps the same width in playerX units as on a 4-lane
  // stage. Traffic widths are scaled down by the inverse, so cars keep the same
  // size on screen and the extra lane is real room.
  function laneSpec(def) {
    const total = (def && def.lanes) || LANES;
    const onc = def && def.oncoming ? 2 : 0;
    const leftHand = !!(def && def.leftHand);
    const scale = total / LANES;
    const half = ROAD_HALF * scale;
    const laneW = (2 * half) / total;
    // Right-hand traffic keeps oncoming lanes on the left (low indexes).
    // Left-hand bonus stages invert the whole layout: oncoming lanes sit on
    // the right (high indexes) and the player drives on the left.
    const divider = leftHand ? half - onc * laneW : -half + onc * laneW;   // median / double-yellow x in playerX units
    const oncLo = onc ? (leftHand ? total - onc : 0) : -1;
    const oncHi = onc ? (leftHand ? total - 1 : onc - 1) : -1;
    const ourLo = onc ? (leftHand ? 0 : onc) : 0;
    const ourHi = total - 1 - (leftHand ? onc : 0);
    // Median line / interchange gore centre: the divider on two-way stages
    // (the oncoming lanes stay oncoming for the whole stage), the centre of
    // the road on one-way stages.
    const fork = onc > 0 ? divider : 0;
    return { total: total, onc: onc, leftHand: leftHand, scale: scale, half: half, laneW: laneW, divider: divider, divFrac: divider / half, fork: fork, forkFrac: fork / half, oncLo: oncLo, oncHi: oncHi, ourLo: ourLo, ourHi: ourHi };
  }
  function laneCenterX(spec, lane) { return -spec.half + spec.laneW * (lane + 0.5); }
  function stageSpec() { return laneSpec(G.stage); }
  // On two-way stages the oncoming lanes carry oncoming traffic for the whole
  // stage: the median barrier never ends, and every fork splits the player's
  // own lanes (see forkGeom).
  function oncomingNow() { return !!(G.stage && G.stage.oncoming); }
  // Player lane range right now: the home carriageway on two-way stages, the
  // full road on one-way stages.
  function laneStart() { return oncomingNow() ? stageSpec().ourLo : 0; }
  function laneTop() { return oncomingNow() ? stageSpec().ourHi : stageSpec().total - 1; }
  // Lane roles mirror with the traffic side: kerb lanes are the two outer
  // lanes of the player's carriageway, inner lanes are the two by the median.
  function laneKerb(l, spec) { return spec.leftHand ? l <= 1 : l >= spec.total - 2; }
  function laneInnerLanes(spec) { return spec.leftHand ? [spec.ourHi - 1, spec.ourHi] : [spec.ourLo, spec.ourLo + 1]; }
  // Lane divider that separates oncoming and player lanes while both run.
  function divLaneNo(spec) { return spec.onc ? (spec.leftHand ? spec.oncLo : spec.onc) : -1; }
  // True inside a movable-barrier zone where the barrier has swept aside and
  // the oncoming lanes belong to the player, so no oncoming car may spawn there.
  // The cleared window reaches well past the zone end, so oncoming cars leave
  // the road far ahead of the player instead of vanishing at close range.
  function zipOpenAt(z) {
    const zs = G.dyn && G.dyn.mbar;
    if (!zs || !zs.length) return false;
    for (const q of zs) if (z > q.za - 5000 && z < q.zd + 16000) return true;
    return false;
  }

  // ---------------- road geometry ----------------
  const easeIn = p => p * p;
  const easeInOut = p => (-Math.cos(p * Math.PI) / 2) + 0.5;

  // Each stage runs its own road recipe: [enter, hold, leave, curve, height].
  // Different mixes of sweepers, switchbacks and crests keep the stages apart.
  const STAGE_PATTERNS = [
    // 0 INTERSTATE SWEEPERS: long sweepers over small rises (CORAL BAY 19)
    [[58, 80, 58, 0, 0], [48, 85, 48, 2.6, 26], [42, 70, 42, -3.0, -10], [34, 58, 34, -3.4, 8], [34, 58, 34, 3.4, 26], [40, 68, 40, 0, -28], [34, 60, 34, 2.2, -22]],
    // 1 COAST HILLS: rolling seaside hills and soft S-bends (SUNSET COAST)
    [[72, 72, 72, 0, 0], [52, 96, 52, 2.2, 24], [46, 82, 46, -2.8, -22], [56, 66, 56, 1.6, 28], [44, 84, 44, -2.4, -12], [42, 72, 42, 2.0, -18]],
    // 2 CANYON SWITCHBACKS: tight bends and steep shelves (RED MESA)
    [[46, 56, 46, 0, 0], [26, 56, 26, 3.8, 30], [20, 40, 20, -4.4, 0], [24, 50, 24, 3.0, -30], [28, 52, 28, -3.6, 18], [16, 36, 16, 0, -18], [30, 60, 30, 2.6, 0]],
    // 3 DOCKSIDE SWEEPERS: flat straight, lazy left-right bends and a rise (DUSK HARBOR)
    [[80, 90, 80, 0, 0], [60, 108, 60, 2.4, 22], [50, 88, 50, -2.8, -24], [48, 84, 48, 0, 30], [40, 74, 40, 2.2, -16], [52, 90, 52, -2.2, -12]],
    // 4 RIDGE CRESTS: blind crests and quick left-right flicks (GOLD RIDGE)
    [[56, 70, 56, 0, 0], [38, 78, 38, 2.6, 34], [30, 56, 30, -3.2, -26], [46, 80, 46, 2.4, 30], [32, 60, 32, -2.8, -22], [36, 64, 36, 3.0, -16]],
    // 5 NIGHT SWEEPERS: fast bends with cambered dips (SKYWAY 19)
    [[50, 60, 50, 0, 0], [30, 54, 30, 3.6, 28], [24, 46, 24, -4.0, -12], [28, 56, 28, 3.2, -28], [38, 68, 38, -3.4, 20], [22, 44, 22, 0, -8], [34, 62, 34, -2.7, 0]],
    // 6 CITY CORNERS: tight blocks with square 90-degree sweeper corners (PARADOX CITY)
    [[38, 46, 38, 0, 0], [18, 42, 18, 4.2, 12], [22, 50, 22, -3.8, -14], [16, 36, 16, 3.6, 10], [28, 58, 28, -3.0, 16], [16, 34, 16, 2.8, -8]],
    // 7 COASTAL ROLLERS: long rolling sweepers and a sudden crest dip (STORM COAST)
    [[50, 62, 50, 0, 0], [28, 58, 28, 3.0, 30], [24, 48, 24, -3.8, -22], [30, 60, 30, 3.4, 26], [22, 44, 22, -3.0, -16], [34, 64, 34, 2.6, 12]]
  ];

  // Roadside themes, one per stage in STAGE_DEFS order:
  // main stage themes (0 CORAL BAY 19, 1 SUNSET COAST, 2 SKYWAY 19, 3 PARADOX CITY)
  // and bonus stage themes (4 RED MESA, 5 DUSK HARBOR, 6 GOLD RIDGE, 7 STORM COAST).
  // Every stage billboard list is eight boards long and carries several
  // FREEWAY boards (north, south, east, west, exit, next exit), so roadside
  // boards change from one to the next along the whole route.
  const THEMES = [
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 24, billEvery: 54, bills: ['billCORAL', 'billINTERSTATE', 'billSERVICE', 'billLIMIT', 'billFwyS', 'billFwyE', 'billFwyExit', 'billFwyNext'], props: ['tree', 'treeDark', 'pylonSteel', 'pylonConcrete'], arches: { every: 240, start: 150, keys: ['gantryCoral', 'gantryVslT', 'gantryTwoWay', 'gantryVslT', 'gantryI19T', 'gantryTwoWay'] } },
    { lamps: ['lampSodium', 'lampWarm'], lampEvery: 34, billEvery: 58, bills: ['billCOAST', 'billROUTE19', 'billSUNSET', 'billSERVICE', 'billFwyS', 'billFwyE', 'billLIMIT', 'billFwyNext'], props: ['palm', 'palmWarm', 'treeLight', 'rockSand'], arches: { every: 430, start: 170, keys: ['gantryCoast', 'gantryVsl', 'gantryRoute19', 'gantryVsl'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 24, billEvery: 56, bills: ['billSKYWAY', 'billINTERSTATE', 'billLIMIT', 'billSERVICE', 'billFwyS', 'billFwyW', 'billFwyNext', 'billFwyExit'], props: ['pylonSteel', 'treeDark', 'pylonStriped', 'pylonConcrete'], arches: { every: 220, start: 130, keys: ['gantrySkyway', 'gantryVslT', 'gantryTwoWay', 'gantryVslT', 'gantrySkywayB', 'gantryTwoWay'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 22, billEvery: 48, bills: ['billPARADOX', 'billTIME', 'billSERVICE', 'billLIMIT', 'billFwyE', 'billFwyW', 'billFwyExit', 'billFwyS'], props: ['pylonSteel', 'pylonConcrete', 'treeDark', 'pylonStriped'], arches: { every: 220, start: 130, keys: ['gantryParadox', 'gantryVsl', 'gantryParadoxB', 'gantryVsl', 'gantryI19', 'gantryParadox'] } },
    { lamps: ['lampWarm', 'lampSodium'], lampEvery: 36, billEvery: 64, bills: ['billROUTE19', 'billSUNSET', 'billSERVICE', 'billLIMIT', 'billFwyS', 'billFwyExit', 'billCORAL', 'billFwyNext'], props: ['rockSand', 'treeLight', 'pylonSteel', 'rockSand'], arches: { every: 360, start: 180, keys: ['gantryMesa', 'gantryVsl', 'gantryMesaB', 'gantryVsl'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 26, billEvery: 58, bills: ['billSKYWAY', 'billINTERSTATE', 'billLIMIT', 'billSERVICE', 'billFwyW', 'billFwyNext', 'billFwyExit', 'billFwyS'], props: ['pylonSteel', 'pylonConcrete', 'treeDark', 'pylonStriped'], arches: { every: 250, start: 140, keys: ['gantryHarbor', 'gantryVsl', 'gantryI19', 'gantryVsl', 'gantryHarborB'] } },
    { lamps: ['lampWarm', 'lampSodium'], lampEvery: 32, billEvery: 60, bills: ['billROUTE19', 'billCOAST', 'billSUNSET', 'billLIMIT', 'billFwyE', 'billFwyNext', 'billFwyS', 'billSERVICE'], props: ['tree', 'treeDark', 'treeLight', 'rockSand'], arches: { every: 420, start: 170, keys: ['gantryRidge', 'gantryVsl', 'gantryRidgeB', 'gantryVsl'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 24, billEvery: 56, bills: ['billSKYWAY', 'billCOAST', 'billINTERSTATE', 'billSERVICE', 'billFwyS', 'billFwyW', 'billFwyExit', 'billFwyNext'], props: ['palm', 'palmWarm', 'pylonSteel', 'rockSand'], arches: { every: 280, start: 150, keys: ['gantryStorm', 'gantryVsl', 'gantryStormB', 'gantryVsl'] } }
  ];

  const PROP_INFO = {
    palm: [0.66, 0.1], palmWarm: [0.66, 0.1], tree: [0.6, 0.11], treeLight: [0.6, 0.11], treeDark: [0.6, 0.11],
    rockSand: [0.56, 0.2],
    pylonSteel: [0.27, 0.08], pylonConcrete: [0.32, 0.1], pylonStriped: [0.28, 0.09]
  };

  // ---------------- branching route geometry ----------------
  // Every stage is assembled from cached pieces:
  //   A (common start) -> for each fork: FZ (gore zone + bend) + BR (branch
  //   section) -> CONV (convergence) -> F (shared finish).
  // A BR piece is pre (ending in the secret ramp) + either the normal middle
  // (SHORT_MID segments) + post, or the secret bridge / tunnel, which holds to
  // the end of the section.
  // The chosen fork side bakes a bend into the FZ piece, so stageCurve stays a
  // simple seg.curve read and no global bend arrays are needed.
  // The fork guide begins FORK_APPROACH segments before the gore: an advance
  // gantry at the fork prompt (the start of the FZ piece) names each corridor
  // with its LEFT / RIGHT / AHEAD direction, a second gantry stands 34
  // segments before the gore, and two pairs of shoulder arrow boards lead up
  // to the split. The zone itself is longer too, so the split is read easily
  // before the player enters it.
  const FORK_APPROACH = 110, FORK_ZONE_LEN = 140;      // segments
  const SKY_FADE = 1.2;                                 // seconds to cross-fade to a new section skyline
  const SKY_PAN_FORK = 215;                             // skyline pan in px through a fork exit bend and back at the merge
  const SHORT_MID = 1600;                               // normal middle skipped by a secret road
  // Length credit of the old shortcut pieces. A taken branch piece is pre +
  // secret bridge/tunnel + postLen long, so taken routes keep their total length.
  const SECRET_LEN = { sky: 160, alley: 182 };
  const FINISH_LEN = 1500;
  const CONV_LEN = 96;
  const FORK_GATE_AFTER = 16;                           // checkpoint arch sits this many segments after the gore
  const TIME_CARD_LEAD = 18;                            // segments from the pass card to the toll lane opening
  const TIME_CARD_GAP = 66;                             // segments between the pass card and the toll gantry
  const TIME_GATE_BONUS = 2;                            // seconds added by a completed time jump
  const TIME_TOLL_TAIL = 92;                            // segments from the gantry to the end of the toll lane
  const XLANE = 0.55;                                   // width of one extra lane in playerX units
  const MILE_SEGS = 52;                                 // segments between roadside mile marks
  // Fictional slip roads (exit and entrance ramps). A ramp is RAMP_SPAN
  // segments long and has four parts, read from its own start:
  //   taper - the lane grows from zero width (exit) or shrinks to zero so it
  //           blends into the highway (on-ramp): the exit / merge taper
  //   lane  - the grace lane: a full-width lane running beside the highway
  //           along the shoulder line
  //   bend  - the lane bends away from the highway out to RAMP_OUT road halves
  //   tail  - bends out of view so the ramp never ends in a visible stub
  // An exit runs taper, lane, bend, tail in the direction of travel. An
  // on-ramp mirrors that: the ramp comes in from the side, bends to the
  // shoulder, runs the grace lane and tapers into the highway.
  // rampEdgeAt is the ramp's inner-edge offset from the road centre (road
  // halves); rampTaperAt its width fraction (0..1); rampGoreAt the painted
  // gore width beside it (road halves). `j` is the segment offset in the
  // direction of travel, 0 = near end. Per-ramp `t` (taper), `l` (grace lane),
  // `tail` (tail length), `tr` (tail reach), `out`, `gl` (gore length) and
  // `w` (width) override the defaults; fork ramps pass smaller values so a
  // slip road stays inside the frame on the widest roads.
  const RAMP_TAPER = 10, RAMP_LANE = 14, RAMP_BEND = 22, RAMP_TAIL = 10;
  const RAMP_SPAN = RAMP_TAPER + RAMP_LANE + RAMP_BEND + RAMP_TAIL;
  const RAMP_OUT = 2.35, RAMP_TAIL_REACH = 7.5, RAMP_GRADE = 1.55, RAMP_GORE_LEN = 14;
  function rampLocal(j, q) {
    const S = q.span || RAMP_SPAN;
    return clamp(q.exit === false ? S - j : j, 0, S);
  }
  function rampEdgeAt(j, q) {
    const S = q.span || RAMP_SPAN, T = q.t != null ? q.t : RAMP_TAPER, L = q.l != null ? q.l : RAMP_LANE;
    const tl = q.tail != null ? q.tail : RAMP_TAIL, o = q.out || RAMP_OUT, tr = q.tr != null ? q.tr : RAMP_TAIL_REACH;
    const x = rampLocal(j, q), b0 = T + L, bl = Math.max(1, S - tl - b0);
    if (x <= b0) return 1;
    if (x <= b0 + bl) return 1 + (o - 1) * Math.pow((x - b0) / bl, RAMP_GRADE);
    const b = (x - b0 - bl) / Math.max(1, tl);
    return o + tr * b * b;
  }
  function rampTaperAt(j, q) {
    const S = q.span || RAMP_SPAN, T = Math.max(1, q.t != null ? q.t : RAMP_TAPER);
    const a = clamp(q.exit === false ? (S - j) / T : j / T, 0, 1);
    return a * a * (3 - 2 * a);
  }
  function rampGoreAt(j, q) {
    const S = q.span || RAMP_SPAN, T = q.t != null ? q.t : RAMP_TAPER, L = q.l != null ? q.l : RAMP_LANE;
    const x = rampLocal(j, q), b0 = T + L, gl = q.gl != null ? q.gl : RAMP_GORE_LEN;
    if (x <= b0 || x >= b0 + gl) return 0;
    return (rampEdgeAt(j, q) - 1) * Math.min(1, (x - b0) / (gl * 0.4));
  }
  const XING_SEGS = 6, XING_PERIOD = 6.6, XING_RED = 4.8, XING_AMBER = 0.6;
  const rcache = { stage: -1, map: new Map() };

  function stageTheme(def) { return THEMES[def.theme != null ? def.theme : 0]; }
  function forkArity(def, fi) { return def.forks[fi]; }
  // Fork corridor geometry in playerX units. One-way stages: 2-way gores sit
  // at the centre of the road, 3-way gores split the 4 lanes into 1 / 2 / 1.
  // Two-way stages: the oncoming lanes stay oncoming, so every gore sits on a
  // lane line inside the player's own carriageway: a 3-way fork splits the
  // player's three lanes into 1 / 1 / 1, a 2-way fork into 1 / 2.
  function choiceOfX(bounds, x) {
    let c = 0;
    for (const b of bounds) if (x > b) c++;
    return c;
  }
  function forkGeom(def, fi) {
    const spec = laneSpec(def);
    const arity = forkArity(def, fi);
    const lo = spec.ourLo;
    const bounds = spec.onc
      ? (arity === 3
        ? [laneCenterX(spec, lo) + spec.laneW * 0.5, laneCenterX(spec, lo + 1) + spec.laneW * 0.5]
        : [laneCenterX(spec, lo) + spec.laneW * 0.5])
      : (arity === 2 ? [0] : [-spec.half * 0.5, spec.half * 0.5]);
    const corridors = [];
    for (let c = 0; c < arity; c++) corridors.push([]);
    for (let l = 0; l < spec.total; l++) {
      if (spec.onc && (l < spec.ourLo || l > spec.ourHi)) continue;
      corridors[choiceOfX(bounds, laneCenterX(spec, l))].push(l);
    }
    return { arity: arity, bounds: bounds, fracs: bounds.map(b => b / spec.half), corridors: corridors };
  }
  function forkSideDir(arity, side) {
    if (arity === 2) return side === 0 ? -1 : 1;
    return side === 0 ? -1 : side === arity - 1 ? 1 : 0;
  }
  function branchLen(def) {
    const sections = def.forks.length + 1;
    const fzTotal = def.forks.length * (FORK_APPROACH + FORK_ZONE_LEN);
    const avail = def.length - FINISH_LEN - CONV_LEN - fzTotal;
    const aLen = Math.round(avail * (sections === 3 ? 0.36 : 0.25));
    const bLen = Math.floor((avail - aLen) / (sections - 1));
    return { aLen: aLen, bLen: bLen };
  }

  // Two-way stages fork the whole highway as a Y. Both branches are real
  // two-way roads that start at the same point at the gore nose and curve away
  // from each other: the road the player drives is one branch, and every other
  // branch is stamped on the segments as a ghost branch road beside it. The
  // branches use the same curvature (FORK_TWO_PEAK), so at the nose the set of
  // roads is symmetric. When the player latches the other side, the geometry of
  // that side replaces the default side and the roads on screen are the same
  // two branches, now with the camera on the newly chosen one.
  const FORK_TWO_PEAK = 8.0, FORK_THREE_PEAK = 3.7, FORK_GHOST_LEN = 280;
  function twoWayForkBend(u) {
    const t = clamp(u, 0, 1);
    if (t < 0.25) return easeIn(t / 0.25);
    if (t < 0.55) return 1;
    return 1 - easeInOut(clamp((t - 0.55) / 0.45, 0, 1));
  }
  function threeWayForkBend(u) {
    const t = clamp(u, 0, 1);
    if (t < 0.34) return easeIn(t / 0.34);
    if (t < 0.60) return 1;
    return 1 - easeInOut(clamp((t - 0.60) / 0.40, 0, 1));
  }
  function forkBendAt(k) { return twoWayForkBend(k / Math.max(1, FORK_ZONE_LEN - 8)); }
  // Curvature of a ghost leg (two-way stages only) at k segments after the gore
  // nose. Every two-way fork, 2-way or 3-way, bends its driven branches and its
  // ghost legs with this same Y bend, so every leg is fixed in world space and
  // latches from any side keep the same set of roads.
  function forkBranchCurve(dir, k) {
    if (k < 0 || k >= FORK_ZONE_LEN) return 0;
    return dir * FORK_TWO_PEAK * forkBendAt(k);
  }
  // planRoute stamps every segment a ghost branch passes with its offset from
  // the main road centre (curve-x units, + right) at both segment ends. Inside
  // the fork zone the ghost follows its own branch curve (dir * PEAK * m); after
  // the zone it runs straight on that tangent while the main road carries on
  // with its chosen branch piece. Ghost roads are drawn under the main road, so
  // the shared throat shows one clean carriageway and the legs peel out of it.
  function stampForkBranches(out, goreAbs, fz, side) {
    const arity = fz.geom.arity, mainDir = forkSideDir(arity, side);
    const tw = [];
    for (let c = 0; c < arity; c++) if (c !== side) tw.push({ dir: forkSideDir(arity, c) });
    tw.sort((a, b) => Math.abs(b.dir - mainDir) - Math.abs(a.dir - mainDir));
    for (const g of tw) {
      const arr = new Float64Array(FORK_GHOST_LEN + 1);
      let r = 0, dr = 0;
      for (let k = 0; k < FORK_GHOST_LEN; k++) {
        arr[k] = r;
        const abs = goreAbs + k;
        const mc = abs < out.length ? out[abs].curve : 0;
        const gc = forkBranchCurve(g.dir, k);
        r += dr;
        dr += gc - mc;
      }
      arr[FORK_GHOST_LEN] = r;
      g.arr = arr;
    }
    for (let k = 0; k < FORK_GHOST_LEN; k++) {
      const abs = goreAbs + k;
      if (abs >= out.length) break;
      out[abs].ghosts = tw.map(g => ({ r1: g.arr[k], r2: g.arr[k + 1], on: true, dir: g.dir }));
    }
  }

  function segBuilder() {
    const segs = [];
    function lastY() { return segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y; }
    function addSegment(curve, y) {
      const n = segs.length;
      segs.push({
        index: n, curve: curve,
        p1: { world: { x: 0, y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
        p2: { world: { x: 0, y: y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
        sprites: [], ramp: false, rampId: -1, finish: false, clip: VIEW_H,
        median: 0, mstart: 0, inter: 0, interStyle: '', gore1: 0, gore2: 0, gorePaint: 0, split: 0, split2: 0, merge: 0, mergeSide: 1,
        gorX: 0, g2x: 0, g2a: 0, g2b: 0, sramp: null, rampX0: 0, rampX1: 0, sky: false, tunnel: false, bridge: false, conv: 0, view: 0,
        xl: 0, xr: 0, xnL: 0, xnR: 0, tolm: 0, tolA: '', tolB: '', xg: 0, srS: 0, srE1: 0, srE2: 0, srW1: 0, srW2: 0, srG1: 0, srG2: 0, sr2S: 0, sr2E1: 0, sr2E2: 0, sr2W1: 0, sr2W2: 0, sr2G1: 0, sr2G2: 0
      });
    }
    function addRoad(enter, hold, leave, curve, height) {
      const startY = lastY();
      const endY = startY + (height || 0) * SEG_LEN;
      const total = enter + hold + leave;
      for (let n = 0; n < total; n++) {
        let c;
        if (n < enter) c = curve * easeIn(n / enter);
        else if (n < enter + hold) c = curve;
        else c = curve * (1 - easeInOut((n - enter - hold) / leave));
        const y = startY + (endY - startY) * easeInOut((n + 1) / total);
        addSegment(c, y);
      }
    }
    return { segs: segs, addSegment: addSegment, addRoad: addRoad, lastY: lastY };
  }

  // Fill a piece with road until it reaches target segments, using a recipe
  // from STAGE_PATTERNS, then flatten the height back to zero.
  function fillRoad(b, recipe, target, cycleStart) {
    const patterns = STAGE_PATTERNS[((recipe % STAGE_PATTERNS.length) + STAGE_PATTERNS.length) % STAGE_PATTERNS.length];
    const start = b.segs.length;
    let cycle = cycleStart || 0;
    const targetAbs = start + target;
    let guard = 0;
    while (guard++ < 400) {
      const p = patterns[cycle % patterns.length];
      const len = p[0] + p[1] + p[2];
      if (b.segs.length + len > targetAbs - 90) break;
      b.addRoad(p[0], p[1], p[2], p[3], p[4]);
      cycle++;
    }
    const remaining = targetAbs - b.segs.length;
    if (remaining > 0) {
      const e = clamp(Math.floor(remaining * 0.22), 6, 28);
      const hold = Math.max(1, remaining - 2 * e);
      b.addRoad(e, hold, e, 0, -b.lastY() / SEG_LEN);
      // guard against rounding drift: trim or pad to the exact target
      while (b.segs.length > targetAbs) b.segs.pop();
      while (b.segs.length < targetAbs) b.addSegment(0, 0);
    }
    return cycle;
  }

  // Keep a roadside item on land when the other side is open water.
  function coastLandSide(def, side) {
    return def && def.coast && side === def.coast.side ? -side : side;
  }
  function pushTo(segs, j, key, offset, worldW, collide, hitW) {
    if (j < 0 || j >= segs.length) return;
    segs[j].sprites.push({ key: key, offset: offset, worldW: worldW * ROAD_KEEP, collide: !!collide, hitW: hitW || 0.1 });
  }

  // Roadside decoration for one piece: props, lamps, billboards, corner arrows
  // and sign bridges, using the stage theme. endPad keeps the final segments
  // clear. opts.twoWay marks a piece of a two-way stage, where the oncoming
  // lanes still run: every bridge shows a sign back on that side and the
  // median barrier carries its own lamp posts and warning signs. opts.zip
  // leaves the median furniture off the coast, where the zipper barrier has
  // its own lamps.
  function decorate(segs, from, to, theme, seed, opts) {
    opts = opts || {};
    const r = rng(seed);
    const end = Math.min(to, segs.length - (opts.endPad || 8));
    // On coast stages, ground props stay on the land side of the road.
    const coastSide = opts.coastSide || 0;
    const landSide = side => coastSide && side === coastSide ? -side : side;
    for (let i = from + 12; i < end; i++) {
      if (segs[i].bridge) continue;
      const k = i - from;
      if (r() < 0.44) {
        const key = theme.props[Math.floor(r() * theme.props.length)];
        const info = PROP_INFO[key] || [0.5, 0.12];
        const side = landSide(r() < 0.5 ? -1 : 1);
        pushTo(segs, i, key, side * (1.36 + r() * 1.5), info[0] * (0.9 + r() * 0.2), true, info[1]);
      }
      if (r() < 0.18) {
        const key = theme.props[Math.floor(r() * theme.props.length)];
        const info = PROP_INFO[key] || [0.5, 0.12];
        const side = landSide(r() < 0.5 ? -1 : 1);
        pushTo(segs, i, key, side * (1.8 + r() * 1.6), info[0], true, info[1]);
      }
      if ((k - 4) % theme.lampEvery === 0) {
        const side = landSide(((k - 4) / theme.lampEvery) % 2 === 0 ? -1 : 1);
        pushTo(segs, i, theme.lamps[Math.floor(k / theme.lampEvery) % theme.lamps.length], side * 1.24, 0.23, true, 0.07);
      }
      if ((k - 26) % theme.billEvery === 0 && i < end - 30) {
        const side = landSide(((k - 26) / theme.billEvery) % 2 === 0 ? 1 : -1);
        const key = theme.bills[((k - 26) / theme.billEvery) % theme.bills.length];
        pushTo(segs, i, key, side * (1.64 + r() * 0.16), 1.06, true, 0.28);
      }
      if (k >= 18 && coastSide !== 1 && segs[i].curve > 2.75 && segs[i - 1].curve <= 2.75) pushTo(segs, i, 'arrowR', 1.4, 0.3, false, 0.08);
      if (k >= 18 && coastSide !== -1 && segs[i].curve < -2.75 && segs[i - 1].curve >= -2.75) pushTo(segs, i, 'arrowL', -1.4, 0.3, false, 0.08);
    }
    if (theme.arches && !opts.noArches) {
      const every = theme.arches.every, keys = theme.arches.keys;
      const first = from + theme.arches.start;
      for (let i = first; i < end - 20; i += every) {
        if (segs[i].bridge) continue;
        const k = ((i - first) / every) | 0;
        const key = keys[k % keys.length];
        // after the oncoming lanes end every bridge is a normal front sign on
        // all lanes, so the wide twin replaces the two-way sprite
        // 3.24 * ROAD_KEEP half-roads: the gantry sprite road spans px 16..134
        // of 150, so the posts stand on the verge just off the edge lines.
        pushTo(segs, i, key, 0, 3.24, false, 0.12);
      }
    }
    // Median furniture on two-way stages: lamp posts and warning / route signs
    // ride the median barrier along the whole route.
    if (opts.twoWay && !opts.zip) {
      const moff = opts.medOff || 0, signKeys = ['medSignTwo', 'medSignKeep', 'medSignRoute'];
      const m0 = Math.max(from + 14, opts.furnFrom || 0);
      let nextPole = m0 + 26, nextSign = m0 + 10, signIdx = 0;
      for (let i = m0; i < end; i++) {
        if (i >= nextPole) { pushTo(segs, i, 'medPole', moff, 0.40, false, 0.1); nextPole = i + 26; }
        else if (i >= nextSign) { pushTo(segs, i, signKeys[signIdx % signKeys.length], moff, 0.30, false, 0.1); signIdx++; nextSign = i + 38; }
      }
    }
  }

  // A: common stage start. Two-way stages keep the median barrier and the
  // oncoming lanes for the whole stage; planRoute stamps the median values on
  // every route segment.
  function buildStartPiece(stageIdx) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def), spec = laneSpec(def);
    const aLen = branchLen(def).aLen;
    const b = segBuilder();
    fillRoad(b, def.recipes[0], aLen, 0);
    const segs = b.segs;
    // A bridge over a river pass, shared by every route of the stage.
    const br0 = 126, brLen = 84 + (stageIdx % 4) * 14;
    const br1 = Math.min(segs.length - 110, br0 + brLen);
    for (let k = br0; k < br1; k++) segs[k].bridge = true;
    const mergeLen = 46, mergeSide = (def.startX || 0) < 0 ? -1 : 1;
    const mergeAt = j => j >= mergeLen ? 0 : (j < 12 ? 1 : (mergeLen - j) / (mergeLen - 12));
    for (let j = 0; j < mergeLen && j < segs.length; j++) { segs[j].merge = mergeAt(j); segs[j].merge2 = mergeAt(j + 1); segs[j].mergeSide = mergeSide; }
    decorate(segs, 0, segs.length, theme, 101 + stageIdx * 977, { endPad: 14, twoWay: !!def.oncoming, zip: !!def.zipBarrier, medOff: spec.forkFrac, furnFrom: 64, coastSide: def.coast ? def.coast.side : 0 });
    pushTo(segs, 60, 'billMERGE', coastLandSide(def, mergeSide) * 1.7, 1.06, true, 0.28);
    // Deck lamps and a pair of suspension pylons on the bridge.
    for (let k = br0 + 8, n = 0; k < br1 - 6; k += 10, n++) {
      pushTo(segs, k, theme.lamps[n % theme.lamps.length], (n % 2 === 0 ? -1 : 1) * 1.12, 0.23, false, 0.07);
    }
    for (let k = br0 + 10; k < br1 - 14; k += 42) {
      pushTo(segs, k, 'bridgeTower', -1.62, 0.9, false, 0.1);
      pushTo(segs, k, 'bridgeTower', 1.62, 0.9, false, 0.1);
    }
    // Bridge gateway over the approach and an advance billboard before it, so
    // the river crossing reads as a bridge before the deck starts.
    if (br1 > br0 + 8) {
      pushTo(segs, br0 - 2, 'bridgePortal', 0, 3.9, false, 0.12);
      pushTo(segs, Math.max(8, br0 - 26), 'billBRIDGE', coastLandSide(def, -1) * 1.66, 1.06, false, 0.28);
      // Striped abutment blocks with amber beacons at both ends of the deck.
      for (const s of [-1, 1]) {
        pushTo(segs, Math.max(3, br0 - 1), 'bridgeAbutment', s * 1.10, 0.24, false, 0.1);
        pushTo(segs, br1, 'bridgeAbutment', s * 1.10, 0.24, false, 0.1);
      }
    }
    return segs;
  }

  // FZ: fork zone piece for one exit side. The gore nose sits FORK_APPROACH
  // segments in; the exit bend starts just after the nose and fades out before
  // the piece ends, so the next branch piece starts straight. One-way stages
  // split the road into lane corridors with painted gores and planted noses;
  // two-way stages fork the whole highway as a Y (see stampForkBranches): every
  // branch is a full two-way road that peels away from the nose, and the driven
  // road bends into the chosen branch.
  function buildForkPiece(stageIdx, fi, side) {
    const def = STAGE_DEFS[stageIdx], spec = laneSpec(def);
    const twoWay = spec.onc > 0;
    const arity = forkArity(def, fi), fg = forkGeom(def, fi);
    const style = fi % 2 === 0 ? 'clover' : 'ddi';
    const key = 'fork_' + stageIdx + '_' + fi;
    const names = def.forkNames[fi];
    // Fork gantry panels, one per corridor over the lanes that corridor serves.
    // The sprite is 220 px wide and spans 3.24 * ROAD_KEEP half-roads, so the
    // road spans px 24..196 and px = 110 + x * 220 / (3.24 * ROAD_KEEP * spec.half).
    const gScale = 220 / (3.24 * ROAD_KEEP * spec.half);
    const panels = fg.corridors.map((lanes, ci) => {
      const xa = laneCenterX(spec, lanes[0]) - spec.laneW * 0.5, xb = laneCenterX(spec, lanes[lanes.length - 1]) + spec.laneW * 0.5;
      const pa = 110 + xa * gScale, pb = 110 + xb * gScale;
      const w = Math.max(34, Math.round(pb - pa) - 4);
      const a = clamp(Math.round((pa + pb) / 2 - w / 2), 2, 218 - w);
      const sd = forkSideDir(arity, ci);
      return { x0: a, x1: a + w, dir: sd < 0 ? 'left' : sd > 0 ? 'right' : 'ahead', name: names[ci] };
    });
    Art.forkGantry(key, names, style, panels);
    Art.forkAdvanceGantry(key + '_adv', names, style, panels);
    // Route pick posts in the guide-sign style: a green board with a bent
    // left / right arrow and the route name, fitted to the player's carriageway.
    Art.forkPostSign(key + '_postL', -1, names[0]);
    Art.forkPostSign(key + '_postR', 1, names[names.length - 1]);
    const b = segBuilder();
    const total = FORK_APPROACH + FORK_ZONE_LEN;
    for (let k = 0; k < total; k++) b.addSegment(0, 0);
    const segs = b.segs;
    const z0 = FORK_APPROACH;
    const sideDir = forkSideDir(arity, side);
    // Two-way Y: the planted median ends a little before the gore nose, with
    // its striped end block, so it is gone before the split and never jumps
    // sides when the car latches a branch.
    if (twoWay) for (let k = Math.max(0, z0 - 22); k < z0; k++) segs[k].medEnd = 1;
    for (let k = z0 - 22; k < z0 && !twoWay; k++) {
      segs[k].gorePaint = clamp((k - (z0 - 22)) / 22, 0.16, 1);
      segs[k].gorX = fg.fracs[0];
      if (arity === 3) segs[k].g2x = fg.fracs[1];
    }

    const gAt = k => {
      const t = clamp((k - z0) / (FORK_ZONE_LEN - 24), 0, 1);
      return (0.014 + (arity === 3 ? 0.125 : 0.165) * t) / (spec.scale > 1 ? spec.scale : 1);
    };
    for (let k = z0; k < total; k++) {
      const seg = segs[k];
      if (twoWay) {
        // Y interchange bend: each branch turns from the gore nose itself and
        // straightens out before the branch piece starts straight. Both sides
        // share the same bend, so the two branches mirror each other.
        seg.forkSplit = 1;
        seg.curve = sideDir * FORK_TWO_PEAK * forkBendAt(k - z0);
        continue;
      }
      seg.interStyle = style;
      seg.inter = clamp((k - z0) / (FORK_ZONE_LEN - 24), 0, 1);
      seg.gorX = fg.fracs[0];
      seg.gore1 = gAt(k); seg.gore2 = gAt(k + 1);
      if (arity === 3) { seg.g2x = fg.fracs[1]; seg.g2a = gAt(k); seg.g2b = gAt(k + 1); }
      seg.curve = sideDir * FORK_THREE_PEAK * threeWayForkBend((k - z0 - 4) / Math.max(1, total - z0 - 8));
    }
    pushTo(segs, 0, key + '_adv', 0, 3.24, false, 0.12);              // FORK AHEAD guide gantry at the prompt
    pushTo(segs, z0 - 34, key, 0, 3.24, false, 0.12);                 // main fork gantry before the gore
    pushTo(segs, z0 + FORK_GATE_AFTER, 'archCheckpoint', 0, 3.24, false, 0.12);  // checkpoint arch just after the gore
    // Route pick posts well before the gore, fitted to the fork: on the outer
    // shoulders where the player's carriageway meets the road edge, and on the
    // median barrier where it meets the divider. Then yellow keep-left /
    // keep-right arrow boards nearer the split; one-way splits also get nose
    // boards at the corridor boundary.
    const postW = 0.50, postHalf = postW * ROAD_KEEP / 2;
    const eL = (laneCenterX(spec, spec.ourLo) - spec.laneW / 2) / spec.half;
    const eR = (laneCenterX(spec, spec.ourHi) + spec.laneW / 2) / spec.half;
    // A post on the coast side stands on the rumble strip at the road edge:
    // its pole and foot stay off the sand shelf (and the water), and the wide
    // route board still hangs over the edge. Other shoulders keep the post
    // clear of the road edge.
    const coastSide = def.coast && def.coast.side;
    const offL = eL <= -0.999 ? (coastSide === -1 ? eL - 0.07 : eL - 0.06 - postHalf) : spec.divFrac;
    const offR = eR >= 0.999 ? (coastSide === 1 ? eR + 0.07 : eR + 0.06 + postHalf) : spec.divFrac;
    pushTo(segs, z0 - 46, key + '_postL', offL, postW, false, 0.14);
    pushTo(segs, z0 - 46, key + '_postR', offR, postW, false, 0.14);
    if (!twoWay) {
      const gL = fg.fracs[0], gR = arity === 3 ? fg.fracs[1] : fg.fracs[0];
      pushTo(segs, z0 - 10, 'goreSignL', gL - (arity === 3 ? 0.075 : 0.14), 0.24, false, 0.1);
      pushTo(segs, z0 - 10, 'goreSignR', gR + (arity === 3 ? 0.075 : 0.14), 0.24, false, 0.1);
    } else {
      pushTo(segs, z0 - 12, 'goreSignL', -1.30, 0.24, false, 0.1);
      pushTo(segs, z0 - 12, 'goreSignR', 1.30, 0.24, false, 0.1);
    }
    // Interchange slip roads peel off the approach just past the fork gantry:
    // one on each open side, two segments in, so both sit in full view ahead
    // of the gore on every road width. On two-way stages both slip roads stay
    // on the player's shoulder, so they never join the oncoming lanes. Where
    // the coast blocks one side, both sit on the land side: the second one
    // starts 28 segments after the gore. They use the standard ramp profile
    // (taper, grace lane, bend, tail); the narrower half-road width (w 0.5)
    // keeps two lanes inside the frame on the widest five-lane roads.
    const forkRamps = [];
    if (!twoWay) {
      const s1 = (fi + side) % 2 === 0 ? 1 : -1;
      const sideA = coastLandSide(def, s1), sideB = coastLandSide(def, -s1);
      forkRamps.push({ at: 2, side: sideA, w: 0.5 });
      if (sideB !== sideA) forkRamps.push({ at: 2, side: sideB, w: 0.5 });
      else forkRamps.push({ at: z0 + 28, side: sideA, w: 0.5 });
    }
    return { segs: segs, nose: z0, geom: fg, ramps: forkRamps };
  }

  // A secret road fills the rest of its branch section when taken: the car eases
  // up onto a sky bridge (kind 'sky') or into a tunnel (kind 'alley') and stays
  // on it until the section ends, then the normal route resumes at the next
  // section. len is the piece length; the last two segments are back at ground.
  function buildSecretPiece(stageIdx, secIdx, kind, len) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def);
    const land = coastLandSide(def, 1);
    const b = segBuilder();
    const segs = b.segs;
    // run: n segments that ease a curve and a height change in and out
    const run = (n, curve, h) => { const e = Math.min(20, Math.floor(n / 2)); b.addRoad(e, n - 2 * e, e, curve || 0, h || 0); };
    const flat = n => { for (let i = 0; i < Math.max(0, n); i++) b.addSegment(0, 0); };
    if (kind === 'sky') {
      // Road bridge: an open ground approach with the gateway and billboard in
      // view, a gentle climb onto the deck, sweeps across the bay, then a
      // short descent and ground run-out at the end of the section.
      const app = 26, out = 12, up = 28, down = 28;
      const deck = Math.max(40, len - app - out - up - down - 2);
      flat(app);
      run(up, 0, 9);
      const sw = Math.min(124, Math.max(24, Math.floor((deck - 16) / 4)));
      if (deck >= sw * 2 + 16) {
        const sA = Math.floor((deck - sw * 2) * 0.45);
        run(sA, 0, 0);
        run(sw, 1.25, 0);
        run(deck - sw * 2 - sA, 0, 0);
        run(sw, -1.25, 0);
      } else run(deck, 0, 0);
      run(down, 0, -9);
      flat(out + 2);
      const n = segs.length;
      for (let k = app; k < n - out - 2; k++) segs[k].sky = true;
      // Gateway at the head of the climb, billboard on the land side of the
      // approach, and lamps leading up to the portal. Striped abutment blocks
      // with amber beacons mark both ends of the deck.
      pushTo(segs, app - 2, 'bridgePortal', 0, 3.9, false, 0.12);
      pushTo(segs, Math.max(4, app - 16), 'billBRIDGE', land * 1.66, 1.06, false, 0.28);
      for (const s of [-1, 1]) {
        pushTo(segs, app - 1, 'bridgeAbutment', s * 1.10, 0.24, false, 0.1);
        pushTo(segs, n - out - 2, 'bridgeAbutment', s * 1.10, 0.24, false, 0.1);
      }
      for (let k = 4, q = 0; k < app - 4; k += 8, q++) {
        pushTo(segs, k, theme.lamps[q % theme.lamps.length], (q % 2 ? -1 : 1) * 1.24, 0.23, false, 0.07);
      }
      // lamps down both parapets, and suspension tower pairs along the deck
      for (let k = app + 6, q = 0; k < n - out - 8; k += 12, q++) {
        pushTo(segs, k, theme.lamps[q % theme.lamps.length], (q % 2 ? -1 : 1) * 1.06, 0.23, false, 0.07);
      }
      for (let k = app + 2; k < n - out - 12; k += 46) {
        pushTo(segs, k, 'bridgeTower', -1.62, 0.9, false, 0.1);
        pushTo(segs, k, 'bridgeTower', 1.62, 0.9, false, 0.1);
      }
    } else {
      // Tunnel: an open approach with the TUNNEL billboard and portal ahead,
      // then the tube (gentle bends inside), then an exit portal and an open
      // run-out at the end of the section.
      const app = 36, out = 14;
      const inner = Math.max(80, len - app - out);
      flat(app);
      const sw = Math.min(124, Math.max(24, Math.floor((inner - 60) / 4)));
      if (inner >= sw * 2 + 12) {
        run(inner - sw * 2, 0, 0);
        run(sw, 1.05, 0);
        run(sw, -1.05, 0);
      } else run(inner, 0, 0);
      flat(out);
      const n = segs.length;
      for (let k = app; k < n - out; k++) segs[k].tunnel = true;
      pushTo(segs, app - 1, 'tunnelPortal', 0, 3.95, false, 0.12);
      pushTo(segs, n - out, 'tunnelPortalExit', 0, 3.95, false, 0.12);
      pushTo(segs, Math.max(4, app - 22), 'billTUNNEL', land * 1.66, 1.06, false, 0.28);
      // Clearance sign bridge before the portal (the exit portal carries the
      // EXIT sign), and lamps on both sides of the approach.
      pushTo(segs, Math.max(2, app - 11), 'tunnelGantry', 0, 3.24, false, 0.12);
      for (let k = 4, q = 0; k < app - 4; k += 8, q++) {
        pushTo(segs, k, theme.lamps[q % theme.lamps.length], (q % 2 ? -1 : 1) * 1.24, 0.23, false, 0.07);
      }
    }
    return segs;
  }

  // BR: one branch section. pre (road + 6-segment secret ramp) + either the
  // normal middle (SHORT_MID) + post, or the bridge / tunnel that holds to the
  // end of the section when taken.
  function buildBranchPiece(stageIdx, secIdx, variant, taken) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def), spec = laneSpec(def);
    const bLen = branchLen(def).bLen;
    const kind = secIdx % 2 === 0 ? 'sky' : 'alley';
    const b = segBuilder();
    const segs = b.segs;
    const preLen = Math.round((bLen - SHORT_MID) / 2);
    const postLen = bLen - SHORT_MID - preLen;
    const nRec = def.recipes.length;
    fillRoad(b, def.recipes[(1 + secIdx * 2 + variant) % nRec], preLen, variant * 2 + secIdx);
    const RAMP = 6;
    // On two-way stages the secret ramp stays on the player's carriageway: the
    // two lanes against the median for the sky bridge, the two outer lanes for
    // the tunnel. One-way stages keep the left pair / right pair.
    const rampLanes = spec.onc
      ? (kind === 'sky' ? [spec.ourLo, spec.ourLo + 1] : [spec.ourHi - 1, spec.ourHi])
      : (kind === 'sky' ? [0, 1] : [spec.total - 2, spec.total - 1]);
    const rx0 = laneCenterX(spec, rampLanes[0]) - spec.laneW * 0.5;
    const rx1 = laneCenterX(spec, rampLanes[1]) + spec.laneW * 0.5;
    for (let j = preLen - RAMP; j < preLen; j++) {
      segs[j].ramp = true; segs[j].sramp = secIdx;
      segs[j].rampX0 = rx0; segs[j].rampX1 = rx1;
    }
    const rampSide = (rx0 + rx1) / 2 < 0 ? -1 : 1;
    pushTo(segs, preLen - 34, kind === 'sky' ? 'billBRIDGE' : 'billTUNNEL', coastLandSide(def, rampSide) * 1.66, 1.06, true, 0.28);
    const midCp = Math.round(preLen * 0.62);
    pushTo(segs, midCp, 'archCheckpoint', 0, 3.24, false, 0.12);
    const midStart = segs.length;      // the middle begins here: normal road or secret road
    if (taken) {
      const secret = buildSecretPiece(stageIdx, secIdx, kind, SECRET_LEN[kind] + postLen);
      for (const s of secret) segs.push(s);
    } else {
      fillRoad(b, def.recipes[(2 + secIdx * 2 + variant) % nRec], SHORT_MID + postLen, variant + secIdx + 1);
    }
    // Decorate the whole normal branch, so its middle stretch has the same
    // props, lamps, billboards and bridges as the rest of the freeway. A taken
    // secret road keeps its props off the bridge deck and tunnel walls, so
    // only the pre part is decorated there.
    decorate(segs, 0, taken ? midStart : segs.length, theme, 301 + stageIdx * 131 + secIdx * 37 + variant * 7, { endPad: 18, twoWay: !!def.oncoming, zip: !!def.zipBarrier, medOff: spec.forkFrac, coastSide: def.coast ? def.coast.side : 0 });
    return { segs: segs, rampAt: preLen - RAMP, shortcutKind: kind, rampSide: rampSide, midCp: midCp };
  }

  // CONV: convergence zone where every route funnels back into the shared
  // finish road. Outer merging wedges fade in from both shoulders.
  function buildConvPiece(stageIdx) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def), spec = laneSpec(def);
    const b = segBuilder();
    fillRoad(b, def.finishRecipe, CONV_LEN, 0);
    const segs = b.segs;
    for (let k = 6; k < 56 && k < segs.length; k++) segs[k].conv = 1 - clamp((k - 6) / 46, 0, 1);
    // Two-way stages keep the oncoming carriageway open, so the merge sign
    // stands on the player's own shoulder only.
    const ownSide = spec.leftHand ? -1 : 1;
    const mergeSides = def.oncoming ? [coastLandSide(def, ownSide)] : (def.coast ? [-def.coast.side] : [-1, 1]);
    for (const s of mergeSides) pushTo(segs, 8, 'billMERGE', s * 1.66, 1.06, true, 0.28);
    decorate(segs, 0, segs.length, theme, 701 + stageIdx * 59, { endPad: 8, noArches: true, twoWay: !!def.oncoming, zip: !!def.zipBarrier, medOff: spec.forkFrac, coastSide: def.coast ? def.coast.side : 0 });
    return segs;
  }

  // F: the single shared finish section (identical for every route of a stage).
  function buildFinishPiece(stageIdx) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def), spec = laneSpec(def);
    const b = segBuilder();
    fillRoad(b, def.finishRecipe, FINISH_LEN, 0);
    const segs = b.segs, n = segs.length;
    decorate(segs, 0, n - 60, theme, 811 + stageIdx * 83, { endPad: 4, twoWay: !!def.oncoming, zip: !!def.zipBarrier, medOff: spec.forkFrac, coastSide: def.coast ? def.coast.side : 0 });
    for (let j = n - 12; j < n; j++) { segs[j].finish = true; segs[j].sprites = []; }
    pushTo(segs, n - 11, 'archGoal', 0, 3.24, false, 0.12);
    pushTo(segs, n - 42, 'billGOAL', coastLandSide(def, -1) * 1.66, 1.06, true, 0.28);
    pushTo(segs, n - 50, 'billGOAL', coastLandSide(def, 1) * 1.66, 1.06, true, 0.28);
    return { segs: segs, finishSeg: n - 11 };
  }

  // Per-stage template cache. Templates are reused across rebuilds; the
  // assembler rewrites each segment's index and z every time a route is built.
  // First fork on the plan that the player has not passed yet.
  function nextOpenFork(forks) {
    for (let i = 0; i < forks.length; i++) if (G.plan.choices[i] < 0) return forks[i];
    return null;
  }
  function getTemplate(stageIdx, kind, a, b, c) {
    if (rcache.stage !== stageIdx) { rcache.stage = stageIdx; rcache.map = new Map(); }
    const key = kind + ':' + a + ':' + b + ':' + c;
    let t = rcache.map.get(key);
    if (!t) {
      if (kind === 'A') t = { segs: buildStartPiece(stageIdx) };
      else if (kind === 'F') t = buildFinishPiece(stageIdx);
      else if (kind === 'C') t = { segs: buildConvPiece(stageIdx) };
      else if (kind === 'Z') t = buildForkPiece(stageIdx, a, b);
      else if (kind === 'B') t = buildBranchPiece(stageIdx, a, b, !!c);
      rcache.map.set(key, t);
    }
    return t;
  }

  // Assemble one route of a stage from the plan { choices: [-1..], taken: [bool] }.
  // Unknown choices use side 0 (left) for the preview road ahead of the player.
  // Each section stamps its skyline view on its segments: the start piece shows
  // view 0, branch section fi shows (fi + 1) % 3, and the convergence and
  // finish road show (nForks + 1) % 3. A skyline holds for its whole section
  // and cross-fades in when the car enters the next one (see updateSky).
  function planRoute(stageIdx, plan) {
    const def = STAGE_DEFS[stageIdx];
    const nForks = def.forks.length;
    const out = [];
    const meta = { forks: [], ramps: [], forkRamps: [], cps: [], secs: [] };
    const ghostJobs = [];
    const cpMul = DIFFS[G.difficulty].cpMul || 1;
    // Skyline pan through exits (Cannonball / Lotus style horizon swing): on a
    // left exit (sideDir -1) the skyline swings right by +SKY_PAN_FORK px and
    // on a right exit it swings left by the same amount. The fork piece bends
    // out and the skyline pans with the bend; the branch holds the offset; the
    // convergence piece (the merge back) pans it home to 0. The offset is
    // stamped on every segment (skyPan), so rebuilds, the title backdrop and
    // the STAGE SELECT preview show the same pan as the race.
    const sideOf = fi => (plan.choices[fi] >= 0 ? plan.choices[fi] : 0);
    const forkPan = (fi, side) => -forkSideDir(def.forks[fi], side) * SKY_PAN_FORK;
    // Every branch side has its own skyline: views 3..8 are variants of the
    // stage skyline (see Art.viewAt). The fork approach keeps the skyline the
    // car arrived on; the branch shows its own city, so the sky fades to the
    // next skyline as the exit bend carries the car into the chosen branch.
    const branchView = (fi, side) => 3 + ((fi * 2 + (side === 0 ? 0 : side === 1 ? 3 : 1)) % 6);
    let curView = 0;
    const append = (t, view, sec, panFn) => {
      const start = out.length, n = t.segs.length;
      for (let k = 0; k < n; k++) {
        const s = t.segs[k];
        s.view = view; s.sec = sec; s.skyPan = panFn ? panFn(k, n) : 0;
        out.push(s);
      }
      const end = out.length, lastSec = meta.secs[meta.secs.length - 1];
      if (lastSec && lastSec.sec === sec) lastSec.z1 = end * SEG_LEN;
      else meta.secs.push({ sec: sec, z0: start * SEG_LEN, z1: end * SEG_LEN });
      return start;
    };
    const finishView = (nForks + 1) % 3;
    append(getTemplate(stageIdx, 'A'), 0, 0, () => 0);
    let branchPan = 0;
    for (let fi = 0; fi < nForks; fi++) {
      const arity = def.forks[fi];
      const chosen = plan.choices[fi];
      const side = sideOf(fi);
      const fz = getTemplate(stageIdx, 'Z', fi, side, 0);
      const panOut = forkPan(fi, side);
      // The pan rides the exit bend, from just past the gore nose to the end
      // of the fork zone (where the bend brings the road straight again).
      const zN = fz.segs.length, pa = fz.nose + 4, pb = Math.max(pa + 1, zN - 6);
      const fzStart = append(fz, curView, fi + 1, k => branchPan + (panOut - branchPan) * easeInOut(clamp((k - pa) / (pb - pa), 0, 1)));
      // The interchange slip roads beside this exit bend, on the stage grid.
      for (const fr of fz.ramps || []) meta.forkRamps.push({ k: fzStart + fr.at, side: fr.side, out: fr.out, tail: fr.tail, tr: fr.tr, w: fr.w, t: fr.t, l: fr.l, gl: fr.gl, span: fr.span });
      const goreZ = (fzStart + fz.nose) * SEG_LEN;
      const gateZ = (fzStart + fz.nose + FORK_GATE_AFTER) * SEG_LEN;
      meta.forks.push({ index: fi, arity: arity, names: def.forkNames[fi], geom: fz.geom, goreZ: goreZ, promptZ: goreZ - FORK_APPROACH * SEG_LEN, gateZ: gateZ, side: side });
      meta.cps.push({ z: gateZ, fork: true, bonus: Math.round(150 * cpMul) });
      const variant = chosen >= 0 ? chosen : 0;
      const taken = !!plan.taken[fi];
      const br = getTemplate(stageIdx, 'B', fi, variant, taken ? 1 : 0);
      const bv = branchView(fi, side);
      const brStart = append(br, bv, fi + 1, () => panOut);
      ghostJobs.push({ goreAbs: fzStart + fz.nose, fz: fz, side: side });
      curView = bv;
      branchPan = panOut;
      meta.ramps.push({ z: (brStart + br.rampAt) * SEG_LEN, sec: fi, kind: br.shortcutKind, rampSide: br.rampSide });
      meta.cps.push({ z: (brStart + br.midCp) * SEG_LEN, fork: false, bonus: Math.round(85 * cpMul) });
    }
    // Convergence piece: the merge back to the shared road pans the skyline
    // home over the first 54 segments (the merge wedges fade in there).
    const convFrom = branchPan;
    append(getTemplate(stageIdx, 'C'), finishView, nForks + 1, k => convFrom * (1 - easeInOut(clamp(k / 54, 0, 1))));
    const f = getTemplate(stageIdx, 'F');
    const fStart = append(f, finishView, nForks + 1, () => 0);
    const finishZ = (fStart + f.finishSeg) * SEG_LEN + 140;
    // Two-way stages keep oncoming traffic to the finish line: stamp the
    // median barrier along the whole route, from the end of the entry merge to
    // just before the goal arch, in runs that cycle the four barrier materials
    // (1 grey W-beam, 2 blue rail, 3 green rail, 4 concrete Jersey barrier).
    if (def.oncoming) {
      const rMed = rng(733 + stageIdx * 131);
      const medFrom = 46, medEnd = Math.min(out.length - 1, fStart + f.finishSeg - 30);
      let j = medFrom, run = 0;
      while (j < medEnd) {
        const runEnd = Math.min(medEnd, j + 30 + Math.floor(rMed() * 16));
        const style = 1 + (run % 4);
        for (let k = j; k < runEnd; k++) {
          // Two-way forks carry no planted median through the median cutback
          // and the Y split; the run ends with a striped block and a new one
          // starts with a striped nose on the chosen branch (mstart below).
          if (out[k].forkSplit || out[k].medEnd) continue;
          out[k].median = style;
          out[k].mstart = (k === medFrom || out[k - 1].median !== style) ? 1 : 0;
        }
        run++; j = runEnd;
      }
    }
    // Ghost branches of every two-way fork (Y interchange). Clear first, so a
    // rebuilt route never keeps stale ghosts on shared pieces.
    for (let i = 0; i < out.length; i++) out[i].ghosts = null;
    if (def.oncoming) for (const j of ghostJobs) stampForkBranches(out, j.goreAbs, j.fz, j.side);
    for (let i = 0; i < out.length; i++) {
      const s = out[i];
      s.index = i; s.p1.world.z = i * SEG_LEN; s.p2.world.z = (i + 1) * SEG_LEN;
    }
    meta.cps.sort((a, b) => a.z - b.z);
    return { segs: out, meta: meta, finishZ: finishZ };
  }

  // Swap the stage geometry to match the current plan, keeping checkpoint
  // progress and pointing forkZ / interZ at the next fork that is still open.
  // Zone sprites (cones, boards, pickups) live on segment indices, so a route
  // rebuild (a taken secret shortcut) puts them back on the road where their
  // zone is now.
  function rebuildZoneMaps() {
    const spec = stageSpec();
    G.zoneMap = new Map(); G.pickupMap = new Map();
    for (const zn of G.zones) {
      const lx = laneCenterX(spec, zn.lane);
      if (zn.type === 'cones') {
        addZoneSprite(zn.z0 - 6000, 'signClosed', lx, 0.62);
        let k2 = 0;
        for (let z = zn.z0 + 120; z < zn.z1; z += 220, k2++) {
          if (zn.down && zn.down.indexOf(z) >= 0) continue;
          addZoneSprite(z, 'cone', lx + (k2 % 2 ? 0.035 : -0.035), 0.105);
        }
      } else if (zn.log) addZoneSprite(zn.z0 - 150, 'logRamp', lx + (zn.lanes.length > 1 ? spec.laneW * 0.5 : 0), 0.62);
    }
    for (const p of G.pickups) {
      const si = Math.floor(p.z / SEG_LEN);
      if (!G.pickupMap.has(si)) G.pickupMap.set(si, []);
      G.pickupMap.get(si).push(p);
    }
  }
  function rebuildRoute() {
    if (!G.plan) return;
    const absZ = G.position + PLAYER_Z;
    const geom = planRoute(G.stageIndex, G.plan);
    G.segments = geom.segs;
    G.stageLength = geom.segs.length * SEG_LEN;
    G.finishZ = geom.finishZ;
    G.routeMeta = geom.meta;
    const nf = nextOpenFork(geom.meta.forks);
    G.forkZ = nf ? nf.promptZ : 1e9;
    G.interZ = nf ? nf.goreZ : 1e9;
    const old = G.checkpoints || [];
    G.checkpoints = geom.meta.cps.map(cp => {
      let done = cp.z <= absZ + 5;
      for (const o of old) if (Math.abs(o.z - cp.z) < 300 && o.done) done = true;
      return { z: cp.z, fork: !!cp.fork, bonus: cp.bonus, done: done };
    });
    rebuildZoneMaps();
    applyRoadDynamics();
  }

  // Road curve of a segment. Fork exit bends are baked into seg.curve, so this
  // is a plain read.
  function stageCurve(seg) { return seg.curve; }

  // Skyline per stage section. The current section's skyline holds and pans
  // with the road curve; when the car enters the next section (a new view on
  // its segments) the backdrop cross-fades from the old skyline to the new one.
  function updateSky(dt) {
    const seg = findSegment(G.position + PLAYER_Z);
    const v = (seg && seg.view) || 0;
    // Skyline pan: ease toward the pan offset stamped on the road (see
    // planRoute), so the horizon swings out with an exit bend, holds over the
    // branch and swings back as the road merges again.
    const panT = (seg && seg.skyPan) || 0;
    G.skyPan = (G.skyPan || 0) + (panT - (G.skyPan || 0)) * Math.min(1, dt * 3.2);
    if (Math.abs(panT - G.skyPan) < 0.05) G.skyPan = panT;
    if (v !== G.sky.cur) { G.sky.prev = G.sky.cur; G.sky.cur = v; G.sky.t = 0; }
    if (G.sky.t < 1) G.sky.t = Math.min(1, G.sky.t + dt / SKY_FADE);
    // Time travel: the era changes only at a time gate (see updateTimeGates).
    if (G.state === 'playing' || G.state === 'attract' || G.state === 'track') {
      const sec = (seg && seg.sec) || 0;
      if (sec !== G.secIdx) G.secIdx = sec;
    }
    if (G.era.t < 1) G.era.t = Math.min(1, G.era.t + dt / SKY_FADE);
  }

  // ---------------- game state ----------------
  const audio = new window.ChipAudio();
  const gpad = { l: false, r: false, gas: false, brake: false, up: false, down: false, active: false, prev: [], id: null };
  // The game draws on a fixed 320x224 scene. The visible #game canvas is sized
  // to the real screen pixels (CSS size times device pixel ratio) and copies
  // the scene with hard nearest-neighbour pixels, so the picture stays crisp
  // on PC monitors and on high-density phone screens.
  const scene = document.createElement('canvas');
  scene.width = W; scene.height = VIEW_H + HUD_H;
  const canvas = document.getElementById('game');
  const ctx = scene.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const screenCtx = canvas.getContext('2d');
  function fitCanvas() {
    const r = canvas.getBoundingClientRect();
    const dpr = clamp(window.devicePixelRatio || 1, 1, 3);
    const cw = Math.max(W, Math.round((r.width || W) * dpr));
    const ch = Math.max(VIEW_H + HUD_H, Math.round((r.height || VIEW_H + HUD_H) * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    screenCtx.imageSmoothingEnabled = false;
  }
  function present() {
    const cw = canvas.width, ch = canvas.height;
    screenCtx.imageSmoothingEnabled = false;
    screenCtx.globalAlpha = 1;
    screenCtx.globalCompositeOperation = 'source-over';
    screenCtx.drawImage(scene, 0, 0, W, VIEW_H + HUD_H, 0, 0, cw, ch);
  }
  const CARS = Art.CARS;
  const PAINT_COUNT = CARS[0].paints.length;

  function loadSavedCar() {
    try {
      const v = parseInt(localStorage.getItem('overdrive2019.car'), 10);
      if (v >= 0 && v < CARS.length) return v;
    } catch (e) { /* storage can be off */ }
    return 0; // CORAL SPYDER (red) is the default hero car
  }
  function saveCar(i) {
    try { localStorage.setItem('overdrive2019.car', String(i)); } catch (e) { /* ignore */ }
  }
  function loadSavedColor() {
    try {
      const v = parseInt(localStorage.getItem('overdrive2019.color'), 10);
      if (v >= 0 && v < PAINT_COUNT) return v;
    } catch (e) { /* storage can be off */ }
    return 0;
  }
  function saveColor(i) {
    try { localStorage.setItem('overdrive2019.color', String(i)); } catch (e) { /* ignore */ }
  }

  // Settings and unlocked stages are saved in localStorage. OutRun 2019 opens
  // all four main stages from the start; the bonus stages still unlock by
  // clearing main stages.
  const SETTINGS = Object.assign({}, OPT_DEFAULTS);
  function mainStageList() {
    const out = [];
    for (let i = 0; i < MAIN_STAGE_COUNT; i++) out.push(i);
    return out;
  }
  let unlockedStages = mainStageList();
  function loadSettings() {
    try {
      const o = JSON.parse(localStorage.getItem('overdrive2019.settings') || 'null');
      if (o && typeof o === 'object') {
        if (o.difficulty >= 0 && o.difficulty < DIFFS.length) SETTINGS.difficulty = o.difficulty | 0;
        for (const k of ['music', 'sfx']) if (typeof o[k] === 'number') SETTINGS[k] = clamp(Math.round(o[k]), 0, 10);
        for (const k of ['shake', 'flash']) if (o[k] != null) SETTINGS[k] = o[k] ? 1 : 0;
        if (typeof o.radio === 'number') SETTINGS.radio = clamp(Math.round(o.radio), 0, radioMax());
        if (o.gearbox != null) SETTINGS.gearbox = o.gearbox ? 1 : 0;
        SETTINGS.muted = !!o.muted;
      }
    } catch (e) { /* storage can be off */ }
    try {
      const u = JSON.parse(localStorage.getItem('overdrive2019.unlocked') || 'null');
      if (Array.isArray(u)) {
        const list = [];
        for (const v of u) if (typeof v === 'number' && v >= 0 && v < STAGE_DEFS.length && list.indexOf(v) < 0) list.push(v);
        for (let i = 0; i < MAIN_STAGE_COUNT; i++) if (list.indexOf(i) < 0) list.push(i);
        list.sort((a, b) => a - b);
        unlockedStages = list;
      }
    } catch (e) { /* ignore */ }
  }
  function saveSettings() { try { localStorage.setItem('overdrive2019.settings', JSON.stringify(SETTINGS)); } catch (e) { /* ignore */ } }
  function unlockStage(i) {
    if (unlockedStages.indexOf(i) >= 0) return;
    unlockedStages.push(i);
    try { localStorage.setItem('overdrive2019.unlocked', JSON.stringify(unlockedStages)); } catch (e) { /* ignore */ }
  }
  // Best score ever reached in a race run, shown on the title screen.
  let bestScore = 0;
  try { const b = parseInt(localStorage.getItem('overdrive2019.best'), 10); if (b > 0 && b < 1e9) bestScore = b; } catch (e) { /* ignore */ }
  function recordBest() {
    if (G.score > bestScore) {
      bestScore = Math.floor(G.score);
      try { localStorage.setItem('overdrive2019.best', String(bestScore)); } catch (e) { /* ignore */ }
      G.newBest = true;
    }
  }
  function practiceList() {
    const out = [];
    for (let i = 0; i < STAGE_DEFS.length; i++) if (unlockedStages.indexOf(i) >= 0) out.push(i);
    return out;
  }
  loadSettings();
  audio.setMuted(SETTINGS.muted);
  audio.setVolumes(SETTINGS.music / 10, SETTINGS.sfx / 10);

  const G = {
    state: 'title', stageIndex: 0, stage: STAGE_DEFS[0], segments: [], stageLength: 0, finishZ: 1, assets: null,
    worlds: null, worldsKey: '', era: { cur: 'present', prev: 'present', t: 1 }, eras: ['present'], secIdx: 0, timeGates: [], timeMap: null,
    eraFlash: 0,
    preview: { stage: 0, era: 'present', sec: 0 }, attr: null, selLockT: 0, practiceWorld: null,
    position: 0, playerX: 0, speed: 0, time: START_TIME, score: 0,
    timeElapsed: 0, goT: 0, lastWarnSec: -1,
    turboCharge: 0, turboPrime: 0, turboActive: false, turboFlash: 0,
    crash: 0, crashMax: 0.9, spinDir: 1, grace: 0, coneSlow: 0,
    jumpH: 0, jumpVy: 0, jumpActive: false, lastRampId: -1,
    fadeT: 0, forkZ: 1e9, interZ: 1e9, finishZ: 1e9,
    plan: null, routeMeta: null, oncomingCut: false, continues: 0, gearLow: false, weather: 'clear',
    map: null, liveWeather: loadSavedLiveWeather(), anDirty: false, anFlushT: 0,
    sky: { prev: 0, cur: 0, t: 1 },
    starts: 0, endingT: 0, endingStarted: false, newRecord: false,
    glide: null,
    bgOffset: 0, skyPan: 0, shake: 0, steerVis: 0, offRoad: false, camHy: 0, camRoll: 0,
    cars: [], particles: [], flyCones: [], msg: null,
    introT: 0, stageClearT: 0, finishT: 0, pendingExtend: 0, result: null,
    acc: 0, frame: 0, dustT: 0, newBest: false,
    carIndex: 0, colorIndex: 0, menuRow: 0, route: null, routeChoice: 0, routeT: 0, routeLog: [], siren: 0,
    wxStrike: -1,
    difficulty: SETTINGS.difficulty, opt: SETTINGS, optRow: 0, pracRow: 0, pauseRow: 0, practice: null, bonus: false, runSeed: 0, runCount: 0,
    rivals: [], racers: 1, place: 1, prevPlace: 1, gapSec: 0, leading: true, aheadName: '', placeMsgCd: 0,
    finishOrder: 0, chase: null, chasePlan: 0, chaseDone: false,
    zones: [], zoneMap: null, jumpIds: [], onOil: false, inWater: false, slideX: 0, sprayT: 0, nearMissCd: 0,
    checkpoints: [], pickups: [], pickupMap: null, champ: null, trackT: 0, standT: 0, standSide: 0,
    stageT: 0, introClear: 0, introExtend: 0, bustMsg: false, runStats: { topSpeed: 0, crashes: 0, nearMisses: 0, stageTimes: [] }
  };

  // Traffic types. kind: mid = ordinary cars, fast = sports / taxi / police,
  // slow = vans, pickups, buses and trucks.
  // w: car width as a share of the road half. ROAD_KEEP scales the widths on
  // the wider road, so traffic keeps its pixel size and the lanes have more
  // space around every car.
  const TYPES = [
    { key: 'coupe0', w: 0.273, spd: [0.42, 0.66], weight: 0.95, kind: 'mid' }, { key: 'coupe1', w: 0.273, spd: [0.42, 0.66], weight: 0.85, kind: 'mid' },
    { key: 'coupe2', w: 0.273, spd: [0.46, 0.68], weight: 0.7, kind: 'mid' }, { key: 'coupe3', w: 0.273, spd: [0.42, 0.64], weight: 0.65, kind: 'mid' },
    { key: 'sedan0', w: 0.291, spd: [0.4, 0.62], weight: 0.8, kind: 'mid' }, { key: 'sedan1', w: 0.291, spd: [0.4, 0.62], weight: 0.8, kind: 'mid' },
    { key: 'sedan2', w: 0.291, spd: [0.4, 0.6], weight: 0.6, kind: 'mid' },
    { key: 'taxi', w: 0.291, spd: [0.46, 0.68], weight: 0.65, kind: 'fast', top: 1.18 },
    { key: 'sport0', w: 0.273, spd: [0.54, 0.74], weight: 0.5, kind: 'fast' }, { key: 'sport1', w: 0.273, spd: [0.54, 0.74], weight: 0.45, kind: 'fast' },
    { key: 'van0', w: 0.318, spd: [0.36, 0.52], weight: 0.55, kind: 'slow' }, { key: 'van1', w: 0.318, spd: [0.36, 0.52], weight: 0.45, kind: 'slow' },
    { key: 'pickup0', w: 0.30, spd: [0.38, 0.54], weight: 0.55, kind: 'slow' }, { key: 'pickup1', w: 0.30, spd: [0.38, 0.54], weight: 0.45, kind: 'slow' },
    { key: 'bus0', w: 0.355, spd: [0.32, 0.46], weight: 0.42, kind: 'slow' }, { key: 'bus1', w: 0.355, spd: [0.32, 0.46], weight: 0.36, kind: 'slow' },
    { key: 'truck0', w: 0.391, spd: [0.3, 0.44], weight: 0.5, kind: 'slow' }, { key: 'truck1', w: 0.391, spd: [0.3, 0.44], weight: 0.38, kind: 'slow' },
    { key: 'police', w: 0.291, spd: [0.52, 0.72], weight: 0.7, kind: 'fast', top: 1.2 }
  ];

  function typeWeight(t) {
    let wt = t.weight;
    const tr = G.stage && G.stage.traffic;
    if (tr) {
      if (t.kind === 'fast') wt *= tr.fast || 1;
      else if (t.kind === 'slow') wt *= tr.slow || 1;
    }
    if (G.stage && G.stage.oncoming) {
      if (t.key === 'police') wt *= 1.45;
      else if (t.key === 'taxi' || t.key === 'bus0' || t.key === 'bus1' || t.key === 'truck0' || t.key === 'truck1') wt *= 1.25;
    }
    return wt;
  }
  function pickType(r, kind, lane, spec) {
    // Mixed slots take their flavour from the lane: slow vans and trucks keep
    // to the kerb lanes, fast cars to the inner lanes, like a real freeway.
    const kerb = !!spec && laneKerb(lane, spec), inner = !!spec && !kerb && laneInnerLanes(spec).indexOf(lane) >= 0;
    const wt = t => typeWeight(t) * (kerb ? (t.kind === 'slow' ? 2.2 : t.kind === 'fast' ? 0.4 : 1) : inner ? (t.kind === 'fast' ? 1.8 : t.kind === 'slow' ? 0.3 : 1) : 1);
    let total = 0;
    for (const t of TYPES) if (!kind || t.kind === kind) total += wt(t);
    let pick = r() * total;
    for (const t of TYPES) {
      if (kind && t.kind !== kind) continue;
      pick -= wt(t);
      if (pick <= 0) return t;
    }
    return TYPES[0];
  }

  // ---------------- traffic waves ----------------
  // Traffic is placed ahead of the player in structured waves instead of at
  // random. Every wave always leaves a free lane (on two-way stages: a free
  // lane on the right-hand player side), so there is always a fair line through.
  const TRAFFIC_AHEAD = 62000;
  // Wave spacing multiplier: raises every gap between waves, so each group of
  // cars has open road after it. More room to change lanes and less traffic.
  const TRAFFIC_SPACING = 4.0;
  let trafficRng = null;
  let trafficCursor = 0;
  let trafficWaves = 0;

  // Picks a lane on the player's side that is not lane a (used for staggered pairs).
  function otherOurLane(a, spec, r) {
    const o = laneStart(), hi = laneTop();
    let b = o + Math.floor(r() * Math.max(1, hi - o));
    if (b >= a) b++;
    return Math.max(o, Math.min(hi, b));
  }

  function makeCar(z, lane, dir, kind) {
    const r = trafficRng;
    const spec = stageSpec();
    // kind 'police' names an exact car (the patrol cruiser); other kinds filter by class.
    const type = kind === 'police' ? TYPES.find(t => t.key === 'police') : pickType(r, kind, lane, spec);
    const base = laneCenterX(spec, lane) + (r() - 0.5) * spec.laneW * 0.055;
    const speed = MAX_SPEED * (type.spd[0] + r() * (type.spd[1] - type.spd[0]));
    // Autobahn habit: many slower drivers (not all of them) keep to the right.
    // Trucks, buses and vans mostly do it, mid cars do it about half the time,
    // and fast cars or patrol cruisers rarely bother.
    const habit = type.key === 'police' ? 0 : type.kind === 'slow' ? 0.84 : type.kind === 'mid' ? 0.58 : 0.18;
    return {
      z: z, lane: lane, dir: dir, baseOffset: base, offset: base, kick: 0,
      speed: speed,
      spriteKey: type.key, worldW: type.w * (LANES / spec.total) * ROAD_KEEP, passed: false, phase: r() * TAU,
      weaveAmp: type.key === 'police' ? 0.004 : dir < 0 ? 0.006 + r() * 0.008 : 0.012 + r() * 0.018, weaveFreq: 0.6 + r() * 0.7,
      keepRight: dir > 0 && speed < MAX_SPEED * 0.62 && r() < habit,
      chg: null, keepCd: 0.8 + r() * 2.6,
      alerted: false, yielding: false, yieldTarget: null, passT: 0
    };
  }

  // A lane carried by a median time-toll lane is closed to traffic: the lane
  // strip covers its lane space, so no car may sit there.
  function tollBlocks(lane, z) {
    if (!G.timeGates || !G.timeGates.length || !G.stage) return false;
    const spec = stageSpec();
    if (Math.abs(laneCenterX(spec, lane)) >= XLANE * 0.5 + 0.18) return false;
    for (let i = 0; i < G.timeGates.length; i++) {
      const g = G.timeGates[i];
      // The median lane and the pass-card spot ahead of it stay clear of traffic.
      if (z > g.passZ - 1600 && z < g.z1 + 400) return true;
    }
    return false;
  }

  // A lane closed by cones or by a median time-toll lane is blocked for traffic and rivals.
  function laneBlocked(lane, z) {
    for (let i = 0; i < G.zones.length; i++) {
      const zn = G.zones[i];
      if (zn.type === 'cones' && zn.lane === lane && z > zn.z0 - 3600 && z < zn.z1 + 400) return true;
    }
    return tollBlocks(lane, z);
  }

  function placeCar(z, lane, dir, kind) {
    const spec = stageSpec();
    if (lane < 0 || lane > spec.total - 1) return;
    if (z < 1000 || z > Math.min(G.finishZ - 4600, G.interZ - 10000)) return;
    // A movable-barrier zone that has swung aside is player road: oncoming
    // traffic never comes out of that stretch.
    if (dir < 0 && zipOpenAt(z)) return;
    if (laneBlocked(lane, z)) return;
    // Never stack two cars in the same lane close together: keep at least
    // 2400 units (0.2 s at top speed) of clear road between them.
    for (const o of G.cars) {
      if (o.lane === lane && Math.abs(o.z - z) < 2400) return;
    }
    G.cars.push(makeCar(z, lane, dir, kind));
  }

  // Police patrol waves: cruisers with flashing light bars, always leaving a free lane.
  function spawnPoliceWave(z, twoWay, r, mixLane, otherLane) {
    let rest;
    const spec = stageSpec();
    if (twoWay) {
      // Oncoming cruiser in the oncoming lanes, then a patrol pair on our side.
      const leftLane = spec.oncLo + Math.floor(r() * (spec.oncHi - spec.oncLo + 1));
      const a = laneStart() + Math.floor(r() * (laneTop() - laneStart() + 1)), b = otherOurLane(a, spec, r);
      const o = 1600 + r() * 700;
      placeCar(z, leftLane, -1, 'police');
      placeCar(z + 1000 + r() * 400, a, 1, 'police');
      placeCar(z + 1500 + o, b, 1, 'police');
      rest = 1500 + o + 3900 + r() * 1300;
    } else {
      // Patrol pair: two cruisers, one per lane, so the other lanes stay open.
      const a = mixLane(), b = otherLane(a);
      const o = 1500 + r() * 800;
      placeCar(z, a, 1, 'police');
      placeCar(z + o, b, 1, 'police');
      rest = o + 3700 + r() * 1400;
    }
    return rest;
  }

  // A wave is a short scripted pattern ahead of the player. Every pattern
  // leaves a fair line through (a free lane, or a gap that shifts as the group
  // comes closer). Each stage picks its mix from its traffic profile.
  function spawnWave() {
    const r = trafficRng;
    const z = Math.floor(trafficCursor);
    const twoWay = oncomingNow();
    const spec = stageSpec();
    const lc = spec.total, onc = spec.onc, leftHand = spec.leftHand;
    const ourLo = twoWay ? spec.ourLo : 0, ourHi = twoWay ? spec.ourHi : lc - 1;
    const progress = clamp((z - 8000) / Math.max(1, G.finishZ - 16000), 0, 1);
    const tr = G.stage.traffic || { density: 1 };
    const density = (tr.density || 1) * DIFFS[G.difficulty].density;
    let span = 0, rest = 4600;
    const mixLane = () => Math.floor(r() * lc);
    const otherLane = a => { const b = Math.floor(r() * (lc - 1)); return b >= a ? b + 1 : b; };
    // Freeway lane roles: slow trucks and buses keep to the kerb lanes; fast
    // cars keep to the inner lanes near the median. Left-hand stages mirror
    // the kerb side (lanes 0 and 1).
    const kerbA = leftHand ? 0 : lc - 1, kerbB = leftHand ? 1 : lc - 2;
    const kerbLane = () => {
      const a = clamp(kerbA, ourLo, ourHi), b = clamp(kerbB, ourLo, ourHi);
      return (r() < 0.55 || a === b) ? a : b;
    };
    const innerL = laneInnerLanes(spec).map(l => clamp(l, ourLo, ourHi));
    const otherInner = a => { for (const l of innerL) if (l !== a) return l; return innerL[0]; };
    if (trafficWaves === 2 || (trafficWaves > 2 && r() < 0.11)) {
      // Every stage sends a police patrol early, and more patrols follow.
      rest = spawnPoliceWave(z, twoWay, r, mixLane, otherLane) * (1.12 - progress * 0.24) * TRAFFIC_SPACING;
      trafficCursor = z + rest;
      trafficWaves++;
      return;
    }
    if (twoWay) {
      // The two oncoming lanes (left on right-hand roads, right on left-hand
      // roads) carry oncoming traffic; ourLo..ourHi is the player's side.
      const oA = spec.oncLo, oLaneB = spec.oncHi;
      const leftLane = () => (r() < 0.5 ? oA : oLaneB);
      const rightLane = () => ourLo + Math.floor(r() * (ourHi - ourLo + 1));
      const pick = r();
      if (pick < 0.26) {
        // Single oncoming car, sometimes with a same-direction car further on.
        placeCar(z, leftLane(), -1, r() < 0.35 ? 'fast' : null);
        if (r() < 0.55) {
          const o = 2400 + r() * 1500;
          placeCar(z + o, rightLane(), 1, null);
          span = o;
        }
        rest = 3600 + r() * 1500;
      } else if (pick < 0.46) {
        // Oncoming pair in both left lanes, with a slow car on our side after it.
        const d = (r() < 0.55 ? 0 : 1) * (450 + r() * 650);
        placeCar(z, oA, -1, null);
        placeCar(z + d, oLaneB, -1, null);
        span = d;
        if (r() < 0.45) {
          const o = 2800 + r() * 1500;
          placeCar(z + o, kerbLane(), 1, 'slow');
          span = o;
        }
        rest = 3500 + r() * 1500;
      } else if (pick < 0.62) {
        // Oncoming express: a fast train rolling from lane to lane, with a slow
        // car on our side after it.
        const d1 = 1000 + r() * 500, d2 = d1 + 1300 + r() * 600;
        placeCar(z, oA, -1, 'fast');
        placeCar(z + d1, oLaneB, -1, 'fast');
        placeCar(z + d2, oA, -1, null);
        span = d2;
        if (r() < 0.6) {
          const o = d2 + 900 + r() * 700;
          placeCar(z + o, kerbLane(), 1, 'slow');
          span = o;
        }
        rest = 3300 + r() * 1400;
      } else if (pick < 0.82) {
        // Staggered pair on our side: pass one lane, then another.
        const a = rightLane(), b = otherOurLane(a, spec, r);
        const o = 1700 + r() * 800;
        placeCar(z, a, 1, null);
        placeCar(z + o, b, 1, r() < 0.4 && laneKerb(b, spec) ? 'slow' : null);
        span = o;
        if (r() < 0.5) placeCar(z + 800 + r() * 900, leftLane(), -1, null);
        rest = 3500 + r() * 1500;
      } else {
        // Pincer: a slow truck on our side, a fast car beside it and an
        // oncoming car sliding past in the left lanes.
        const a = kerbLane(), b = otherInner(a);
        const o = 1600 + r() * 900;
        placeCar(z, a, 1, 'slow');
        placeCar(z + o, b, 1, 'fast');
        placeCar(z + 600 + r() * 700, leftLane(), -1, r() < 0.4 ? 'fast' : null);
        span = o;
        rest = 3700 + r() * 1500;
      }
    } else {
      const pick = r();
      if (pick < 0.18) {
        // Single car: the basic beat.
        placeCar(z, mixLane(), 1, null);
        rest = 3000 + r() * 1500;
      } else if (pick < 0.38) {
        // Staggered pair in two lanes.
        const a = mixLane(), b = otherLane(a), o = 1300 + r() * 900;
        placeCar(z, a, 1, null);
        placeCar(z + o, b, 1, null);
        span = o;
        rest = 2900 + r() * 1500;
      } else if (pick < 0.54) {
        // Slalom: lane A, lane B, lane A again.
        const a = mixLane(), b = otherLane(a);
        const o1 = 1300 + r() * 500, o2 = o1 + 1400 + r() * 600;
        placeCar(z, a, 1, null);
        placeCar(z + o1, b, 1, null);
        placeCar(z + o2, a, 1, null);
        span = o2;
        rest = 2600 + r() * 1300;
      } else if (pick < 0.68) {
        // Slipstream train: a slow lead in one lane and two fast cars lined up
        // in the next lane, so the player commits to a side early.
        const a = kerbLane(), b = otherLane(a);
        const o1 = 2200 + r() * 500, o2 = o1 + 2300 + r() * 450;
        placeCar(z, a, 1, 'slow');
        placeCar(z + o1, b, 1, 'fast');
        placeCar(z + o2, b, 1, 'fast');
        span = o2;
        rest = 2600 + r() * 1300;
      } else if (pick < 0.80) {
        // Convoy: slow truck or bus, then a fast car in the next lane.
        const a = kerbLane(), b = otherInner(a), o = 1500 + r() * 800;
        placeCar(z, a, 1, 'slow');
        placeCar(z + o, b, 1, 'fast');
        span = o;
        rest = 3000 + r() * 1400;
      } else if (pick < 0.90 && lc >= 4) {
        // Echelon wall: three cars stepped across three lanes. The gap lane
        // stays open while the row comes closer.
        const gapLane = mixLane();
        let k = 0;
        for (let l = 0; l < lc; l++) {
          if (l === gapLane) continue;
          if (k < 3) placeCar(z + k * 420, l, 1, laneKerb(l, spec) ? 'slow' : innerL.indexOf(l) >= 0 ? 'fast' : null);
          k++;
        }
        span = 840;
        rest = 3500 + r() * 1400;
      } else if (pick < 0.96) {
        // Wide wall with one clear gap lane.
        const gapLane = mixLane();
        for (let l = 0; l < lc; l++) {
          if (l === gapLane) continue;
          placeCar(z + (l % 2) * 140, l, 1, laneKerb(l, spec) ? 'slow' : (innerL.indexOf(l) >= 0 && r() < 0.5) ? 'fast' : null);
        }
        span = 140;
        rest = 3900 + r() * 1500;
      } else {
        // Corridor: outside lanes first, inside lanes after.
        const o = 2600 + r() * 700;
        const kFirst = leftHand ? lc - 1 : 0, kLast = leftHand ? 0 : lc - 1;
        placeCar(z, onc, 1, 'fast'); placeCar(z, kLast, 1, 'slow');
        for (let l = 1; l < lc - 1; l++) placeCar(z + o, l, 1, laneKerb(l, spec) ? 'slow' : null);
        span = o;
        rest = 3100 + r() * 1400;
      }
    }
    // Traffic gets denser as the stage goes on and with the stage's density.
    rest *= (1.12 - progress * 0.24) * TRAFFIC_SPACING / density;
    trafficCursor = z + span + rest;
    trafficWaves++;
  }

  function spawnTraffic(absZ) {
    // After a fork or a shortcut the wave cursor can fall behind the car;
    // move it ahead so new traffic never appears on top of the player.
    if (trafficCursor < absZ + 5200) trafficCursor = absZ + 6000;
    let guard = 0;
    while (trafficCursor < absZ + TRAFFIC_AHEAD && trafficCursor < Math.min(G.finishZ - 4300, G.interZ - 10000) && guard < 16) {
      spawnWave();
      guard++;
    }
  }

  function initTraffic() {
    trafficRng = rng(4242 + G.stageIndex * 131);
    trafficWaves = 0;
    G.cars = [];
    // The first wave starts a little up the road, clear of the entry merge.
    trafficCursor = G.position + PLAYER_Z + 9000;
    spawnTraffic(G.position + PLAYER_Z);
  }

  // ---------------- rivals, hazards and police chase ----------------
  function ordinal(n) { return n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : n === 4 ? '4TH' : n === 5 ? '5TH' : n + 'TH'; }
  // Weather is rolled at random for each run from the stage's world pool (see
  // STAGE_DEFS.world.weather). A pool entry is one air kind, or a [start, later]
  // pair for air that changes partway through the stage. Weather is visual
  // only: hazards follow the stage rule, so a random roll stays fair.
  const WEATHER_NAMES = { clear: 'CLEAR', rain: 'RAIN', storm: 'STORM', snow: 'SNOW', fog: 'FOG', dust: 'DUST', leaves: 'LEAVES', glow: 'GLOW' };
  function weatherName(w) {
    if (!w) return 'CLEAR';
    if (Array.isArray(w)) return weatherName(w[0]) + ' TO ' + weatherName(w[1]);
    return WEATHER_NAMES[w] || String(w).toUpperCase();
  }
  function rollWeather(def) {
    const pool = (def.world && def.world.weather) || ['clear'];
    const idx = Math.min(pool.length - 1, Math.floor(rng((G.runSeed * 977 + G.stageIndex * 131 + 17) >>> 0)() * pool.length));
    // A fresh live reading from the STAGE MAP screen wins when this stage's
    // weather pool can show the real sky; otherwise the stage pool decides.
    const lw = liveWeatherFor(G.stageIndex);
    if (lw) {
      const pick = pool.filter(w => (Array.isArray(w) ? w.indexOf(lw.wx) >= 0 : w === lw.wx));
      if (pick.length) { G.weather = pick[Math.floor(rng((G.runSeed * 53 + 7) >>> 0)() * pick.length)]; return G.weather; }
    }
    G.weather = pool[idx];
    return G.weather;
  }
  function speedKmh() {
    if (G.speed <= MAX_SPEED) return (G.speed / MAX_SPEED) * TOP_KMH;
    return TOP_KMH + ((G.speed - MAX_SPEED) / (BOOST_MAX - MAX_SPEED)) * (BOOST_KMH - TOP_KMH);
  }

  function addZoneSprite(z, key, xWorld, worldW) {
    const spec = stageSpec();
    const idx = Math.max(0, Math.floor(z / SEG_LEN));
    if (!G.zoneMap) G.zoneMap = new Map();
    let arr = G.zoneMap.get(idx);
    if (!arr) { arr = []; G.zoneMap.set(idx, arr); }
    const item = { key: key, offset: xWorld / spec.half, worldW: worldW * ROAD_KEEP, z: z };
    arr.push(item);
    return item;
  }
  // Sign that belongs to the dynamic road (toll, passing-lane and crossing
  // boards). Its place in the map is kept so a re-roll can take it back out.
  function addDynSign(z, key, xWorld, worldW) {
    const item = addZoneSprite(z, key, xWorld, worldW);
    G.dyn.signs.push({ idx: Math.max(0, Math.floor(z / SEG_LEN)), item: item });
  }

  // Stage hazards spread over the whole stage: cone lane closures, flooded dips
  // (log ramps on SUNSET COAST), flood sheets on the rain and storm stages, oil
  // slicks on SKYWAY 19, and +10 SEC / turbo pickups on PARADOX CITY. A police
  // chase is planned here too.
  function initZones() {
    G.zones = []; G.zoneMap = new Map();
    G.pickups = []; G.pickupMap = new Map();
    G.chase = null; G.chasePlan = 0; G.chaseDone = false;
    const def = G.stage, spec = laneSpec(def);
    const r = rng(9001 + G.stageIndex * 733 + (G.runSeed || 0));
    const ourLanes = [];
    for (let l = spec.ourLo; l <= spec.ourHi; l++) ourLanes.push(l);
    // Checkpoint gates are placed with the route pieces (rebuildRoute), so this
    // only places hazards, pickups and the police chase plan across the whole
    // stage. Hazard windows stay clear of fork zones and shortcut ramps.
    const meta = G.routeMeta || { forks: [], ramps: [] };
    const forks = meta.forks || [], ramps = meta.ramps || [];
    const zMin = 16000, zMax = Math.max(zMin + 20000, G.finishZ - 40000);
    const taken = [];
    // Hazards keep a clear gap between them (about a second at racing speed), so
    // two cone/ice/water zones never stack up back to back.
    const ZONE_GAP = 11000;
    const fits = (z0, z1) => {
      if (z0 < zMin || z1 > zMax) return false;
      if (taken.some(t => !(z1 + ZONE_GAP < t[0] || z0 - ZONE_GAP > t[1]))) return false;
      for (const f of forks) if (!(z1 < f.promptZ - 4000 || z0 > f.goreZ + 16000)) return false;
      for (const s of ramps) if (!(z1 < s.z - 9000 || z0 > s.z + 36000)) return false;
      return true;
    };
    const place = (type, len) => {
      for (let k = 0; k < 200; k++) {
        const span = Math.max(1, zMax - zMin - len * SEG_LEN);
        const z0 = zMin + Math.floor(r() * span);
        const z1 = z0 + len * SEG_LEN;
        if (!fits(z0, z1)) continue;
        taken.push([z0, z1]);
        const lane = ourLanes[Math.floor(r() * ourLanes.length)];
        const zn = { type: type, z0: z0, z1: z1, lane: lane, lanes: [lane], seen: false };
        if (type === 'water' || type === 'oil') {
          const other = ourLanes[(ourLanes.indexOf(lane) + 1) % ourLanes.length];
          if (other !== lane) zn.lanes.push(other);
        }
        if (type === 'cones') {
          // The lane-closed board stands well before the first cone so the lane
          // change can be made at speed.
          addZoneSprite(zn.z0 - 6000, 'signClosed', laneCenterX(spec, lane), 0.62);
          let k2 = 0;
          for (let z = zn.z0 + 120; z < zn.z1; z += 220, k2++) addZoneSprite(z, 'cone', laneCenterX(spec, lane) + (k2 % 2 ? 0.035 : -0.035), 0.105);
        }
        G.zones.push(zn);
        return zn;
      }
      return null;
    };
    const cones = 4 + (G.difficulty === 2 ? 2 : 0);
    for (let i = 0; i < cones; i++) place('cones', 8);
    // Per-stage track rules and hazards (spread over the whole stage).
    const rule = stageRule();
    if (rule === 'storm') {
      for (let i = 0; i < 3; i++) place('water', 12);
      // Time (+10 SEC) and turbo pickups on the road.
      for (let k = 0; k < 7; k++) {
        const kind = k < 5 ? 'time' : 'turbo';
        for (let tries = 0; tries < 160; tries++) {
          const z = zMin + 6000 + Math.floor(r() * Math.max(1, zMax - zMin - 12000));
          if (taken.some(t => !(z + 2500 < t[0] || z - 2500 > t[1]))) continue;
          if (forks.some(f => !(z < f.promptZ - 5000 || z > f.goreZ + 18000))) continue;
          if (ramps.some(s => !(z < s.z - 10000 || z > s.z + 40000))) continue;
          const lane = ourLanes[Math.floor(r() * ourLanes.length)];
          const p = { z: z, x: laneCenterX(spec, lane), kind: kind, taken: false };
          G.pickups.push(p);
          const si = Math.floor(z / SEG_LEN);
          if (!G.pickupMap.has(si)) G.pickupMap.set(si, []);
          G.pickupMap.get(si).push(p);
          taken.push([z - 800, z + 800]);
          break;
        }
      }
    } else if (rule === 'log') {
      // Flooded dips with a log ramp: hit them fast to jump the log.
      for (let i = 0; i < 4; i++) {
        const zn = place('water', 10);
        if (zn) {
          zn.log = true;
          addZoneSprite(zn.z0 - 150, 'logRamp', laneCenterX(spec, zn.lane) + (zn.lanes.length > 1 ? spec.laneW * 0.5 : 0), 0.62);
        }
      }
    }
    // SKYWAY 19 at dusk: oil slicks and wet patches.
    if (rule === 'night') {
      for (let i = 0; i < 4; i++) place('oil', 10);
      for (let i = 0; i < 3; i++) place('water', 12);
    }
    initRoadDynamics();
    if (G.practice == null) {
      const chance = DIFFS[G.difficulty].chase + (def.rule === 'storm' ? 0.15 : 0);
      if (r() < chance) G.chasePlan = 0.24 + r() * 0.20;
    }
  }

  function initRivals() {
    const spec = stageSpec();
    const diff = DIFFS[G.difficulty];
    const our = [];
    for (let l = spec.ourLo; l <= spec.ourHi; l++) our.push(l);
    const lags = [-900, 700, 1600, 2500];
    const startSp = 0.55;
    G.rivals = RIVAL_DEFS.map((rd, i) => {
      Art.ensurePaint(rd.car, rd.paint);
      let lane = our[i % our.length];
      if (Math.abs(laneCenterX(spec, lane) - G.playerX) < spec.laneW * 0.6) lane = our[(i + 2) % our.length];
      const x = laneCenterX(spec, lane);
      return {
        name: rd.name, tag: rd.tag, car: rd.car, paint: rd.paint,
        rz: PLAYER_Z + lags[i % lags.length], x: x, tx: x, lane: lane, laneT: 0.2 + i * 0.15,
        pace: Math.max(0.80, Math.min(1.06, diff.rival + (i - 1.5) * 0.011)),
        speed: MAX_SPEED * startSp, phase: i * 1.7, kick: 0, side: 0,
        finishOrder: 0, worldW: 0.30 * ROAD_KEEP, dir: 1, spriteKey: 'rival', offset: x, z: 0, passed: true
      };
    });
    G.racers = G.rivals.length + 1;
    G.place = 1 + G.rivals.filter(rv => rv.rz > PLAYER_Z).length;
    G.prevPlace = G.place; G.gapSec = 0; G.leading = G.place === 1; G.finishOrder = 0;
  }

  // While a rival is near a fork gore it keeps to its corridor. Before the
  // player chooses, the corridor comes from the rival's own x; after the choice
  // is latched, every rival inside the zone is pulled to the chosen corridor.
  function rivalForkLock(rv) {
    const meta = G.routeMeta;
    if (!meta) return null;
    for (let i = 0; i < meta.forks.length; i++) {
      const f = meta.forks[i];
      const ahead = rv.rz - f.goreZ;
      if (ahead < -9000) return null;
      const chosen = G.plan.choices[i];
      if (chosen < 0) {
        const side = choiceOfX(f.geom.bounds, rv.x);
        return { f: f, side: side, lanes: f.geom.corridors[side] };
      }
      if (ahead < 30000) return { f: f, side: chosen, lanes: f.geom.corridors[chosen] };
    }
    return null;
  }

  function rivalPickLane(rv) {
    const spec = stageSpec();
    let best = rv.lane, bestSc = 1e9;
    const lock = rivalForkLock(rv);
    for (let l = laneStart(); l <= laneTop(); l++) {
      const lx = laneCenterX(spec, l);
      // One lane at a time: a rival never sweeps across two lanes in one move.
      if (Math.abs(l - rv.lane) > 1) continue;
      if (lock && lock.lanes.indexOf(l) < 0) continue;
      let sc = Math.abs(l - rv.lane) * 0.7;
      if (laneBlocked(l, rv.rz)) sc += 100;
      for (const c of G.cars) {
        if (c.chase || c.lane !== l || c.dir < 0) continue;
        const d = c.z - rv.rz;
        if (d > -1300 && d < 6500) sc += 12 * (1 - Math.max(0, d) / 6500) + 4;
      }
      for (const o of G.rivals) if (o !== rv && o.lane === l && Math.abs(o.rz - rv.rz) < 3400) sc += 9;
      // Never move into the lane the player holds or is merging into while the
      // player is alongside or closing from either side.
      const pdz = rv.rz - (G.position + PLAYER_Z);
      if (pdz > -4800 && pdz < 6500 && Math.abs(G.playerX - lx) < spec.laneW * 0.9) continue;
      if (sc < bestSc) { bestSc = sc; best = l; }
    }
    return best;
  }

  function updateRivals(dt) {
    if (!G.rivals.length) return;
    const absZ = G.position + PLAYER_Z;
    const spec = stageSpec();
    const finalLeg = G.practice == null;
    for (let i = 0; i < G.rivals.length; i++) {
      const rv = G.rivals[i];
      rv.kick *= Math.exp(-dt * 5);
      if (rv.finishOrder) { rv.speed = 0; }
      else {
        const gap = rv.rz - absZ;
        let pace = rv.pace;
        // Rubber band both ways: rivals behind the player speed up to catch up, and
        // rivals far ahead ease off so a bad start is still recoverable.
        if (gap < -4500) pace += 0.10 * clamp((-gap - 4500) / 10000, 0, 1);
        else if (gap > 4500) pace -= 0.16 * clamp((gap - 4500) / 11000, 0, 1);
        pace += Math.sin(G.timeElapsed * 0.37 + rv.phase) * 0.012;
        let target = MAX_SPEED * Math.max(0.72, pace);
        // A rival closing on the player from behind in the same corridor lifts off,
        // then brakes, instead of driving through the player's car.
        const behind = -gap;
        const reach = rv.worldW * spec.half * 0.5 + PLAYER_HALF + 0.07;
        if (behind > 150 && behind < 1700 && Math.abs(rv.x - G.playerX) < reach) {
          const safe = G.speed + (behind - 700) * 3.0;
          if (target > safe) target = safe;
        }
        target = Math.max(0, target);
        rv.speed += (target - rv.speed) * Math.min(1, dt * (target < rv.speed ? 4.5 : 1.5));
        rv.rz += rv.speed * dt;
        // Hard limit: a rival's nose never passes the player's rear bumper.
        const bg = absZ - rv.rz;
        if (bg > 0 && bg < 340 && Math.abs(rv.x - G.playerX) < reach - 0.01) {
          rv.rz = absZ - 340;
          if (rv.speed > G.speed) rv.speed = G.speed;
        }
      }
      // Rivals are racers, not roadblocks: when the player lines up behind a
      // rival, it moves over to a lane farther from the player and lets the
      // pass happen, so a rival never crashes the player.
      let openLane = -1;
      const pGap = rv.rz - absZ;
      const reachY = rv.worldW * spec.half * 0.5 + PLAYER_HALF + 0.07;
      const lock = rivalForkLock(rv);
      if (lock && lock.lanes.indexOf(rv.lane) < 0) {
        // Dragged back into the chosen corridor: pick the nearest corridor lane.
        let best = lock.lanes[0], bestD = 1e9;
        for (const l of lock.lanes) { const d = Math.abs(l - rv.lane); if (d < bestD) { bestD = d; best = l; } }
        rv.lane = best; rv.laneT = Math.max(rv.laneT, 0.25); openLane = -1;
      } else if (!rv.finishOrder && pGap > -600 && pGap < 4200 && Math.abs(rv.x - G.playerX) < reachY + 0.4) {
        let bestSc = -1e9;
        const dNow = Math.abs(rv.x - G.playerX);
        for (let l = laneStart(); l <= laneTop(); l++) {
          if (l === rv.lane) continue;
          const dL = Math.abs(l - rv.lane);
          if (dL > 2) continue;
          if (lock && lock.lanes.indexOf(l) < 0) continue;
          const lx = laneCenterX(spec, l);
          const dNew = Math.abs(lx - G.playerX);
          if (dNew < dNow + 0.12 || dNew < reachY + 0.08) continue;
          if (laneBlocked(l, rv.rz) || laneBlocked(l, rv.rz + 900)) continue;
          const sc = dNew - dL * 0.5;
          if (sc > bestSc) { bestSc = sc; openLane = l; }
        }
      }
      // Hold the current lane while the player is right alongside, so a rival
      // never slides sideways into the player's car.
      rv.laneT -= dt;
      if (Math.abs(rv.rz - absZ) < 1500 && rv.laneT < 0.2) rv.laneT = 0.2;
      if (openLane >= 0) { rv.lane = openLane; rv.laneT = Math.max(rv.laneT, 0.35); }
      else if (rv.laneT <= 0) { rv.lane = rivalPickLane(rv); rv.laneT = 0.55 + (i % 3) * 0.12; }
      rv.tx = laneCenterX(spec, rv.lane);
      rv.x += (rv.tx - rv.x) * Math.min(1, dt * (openLane >= 0 ? 3.4 : 2.1));
      rv.x = clamp(rv.x, -spec.half * 0.88, spec.half * 0.88);
      if (oncomingNow()) rv.x = spec.leftHand ? Math.min(rv.x, spec.divider - 0.12) : Math.max(rv.x, spec.divider + 0.12);
      rv.offset = clamp(rv.x + rv.kick, -spec.half * 0.9, spec.half * 0.9);
      rv.z = rv.rz;
      if (!rv.finishOrder && finalLeg && rv.rz >= G.finishZ - 60) {
        rv.finishOrder = ++G.finishOrder; rv.speed = 0; rv.rz = G.finishZ + 40 * rv.finishOrder;
      }
    }
    let ahead = 0, gapAhead = Infinity, leadGap = Infinity, aheadName = '', behindName = '';
    for (const rv of G.rivals) {
      if (rv.rz > absZ) {
        ahead++;
        const d = rv.rz - absZ;
        if (d < gapAhead) { gapAhead = d; aheadName = rv.name; }
      } else {
        const d = absZ - rv.rz;
        if (d < leadGap) { leadGap = d; behindName = rv.name; }
      }
    }
    G.place = 1 + ahead;
    G.leading = ahead === 0;
    const spd = Math.max(G.speed, MAX_SPEED * 0.3);
    if (G.leading) { G.gapSec = Math.min(99, leadGap / spd); G.aheadName = behindName; }
    else { G.gapSec = Math.min(99, gapAhead / spd); G.aheadName = aheadName; }
  }

  function maybeStartChase() {
    if (G.practice != null || G.chase || G.chaseDone || !G.chasePlan) return;
    const absZ = G.position + PLAYER_Z;
    const prog = absZ / Math.max(1, G.finishZ);
    const limit = G.finishZ - 105000;
    if (prog >= G.chasePlan && absZ < limit) {
      const car = {
        chase: true, dir: 1, lane: -1, baseOffset: G.playerX, offset: G.playerX, kick: 0,
        z: absZ - 1600, speed: G.speed * 0.9, spriteKey: 'police', worldW: 0.291 * ROAD_KEEP,
        passed: true, alerted: true, phase: 0, weaveAmp: 0, weaveFreq: 0.5
      };
      G.cars.push(car);
      G.chase = { car: car, t: 0, dur: DIFFS[G.difficulty].chaseLen };
      G.chaseDone = true;
      flashMessage('POLICE CHASE!', '#8fd4ff', 1.3, 2, 58);
      audio.sfxChase();
    }
  }
  function endChase(escaped) {
    if (!G.chase) return;
    const car = G.chase.car;
    const at = G.cars.indexOf(car);
    if (at >= 0) G.cars.splice(at, 1);
    G.chase = null; G.chaseDone = true;
    if (escaped) {
      G.score += 800;
      flashMessage('ESCAPED! +800', '#8fe08a', 1.5, 2, 58);
      audio.sfxEscaped();
    } else {
      G.time = Math.max(0, G.time - 1.5);
      G.score = Math.max(0, G.score - 400);
      // Keep the crash cause on screen; show the bust penalty right after it.
      if (G.msg && G.msg.t < 0.3) G.bustMsg = true;
      else flashMessage('BUSTED! -1.5 SEC', '#ff9a62', 1.5, 2, 58);
    }
  }
  function updateChase(dt) {
    if (!G.chase) return;
    if (G.crash > 0) { endChase(false); return; }
    G.chase.t += dt;
    if (G.chase.t >= G.chase.dur) endChase(true);
  }

  // Load one stage. The route plan starts with every fork open and no shortcut
  // taken; rebuildRoute() builds the segment list, the checkpoint gates and the
  // fork / ramp / finish z values from that plan.
  function loadStage(i, forRace) {
    const def = STAGE_DEFS[i];
    G.stageIndex = i; G.stage = def;
    G.eras = ['present']; G.secIdx = 0; G.era.cur = 'present'; G.era.prev = 'present'; G.era.t = 1;
    G.assets = eraAssets('present', def);
    G.eraFlash = 0;
    rollWeather(def);
    G.plan = { choices: def.forks.map(() => -1), taken: def.forks.map(() => false) };
    G.oncomingCut = false;
    G.position = 0; G.playerX = def.startX || 0; G.startX = def.startX || 0; G.bgOffset = 0; G.skyPan = 0; G.fadeT = 0;
    G.sky.prev = 0; G.sky.cur = 0; G.sky.t = 1;
    G.jumpActive = false; G.jumpH = 0; G.jumpVy = 0; G.lastRampId = -1;
    G.crash = 0; G.grace = 0; G.coneSlow = 0; G.flyCones = []; G.steerVis = 0; G.shake = 0; G.offRoad = false; G.camHy = 0; G.camRoll = 0; G.glide = null; G.accelFx = 0;
    G.turboCharge = 0; G.turboPrime = 0; G.turboActive = false; G.particles = []; G.dustT = 0; G.lastWarnSec = -1;
    G.cars = []; G.route = null; G.siren = 0;
    G.msg = null; G.bustMsg = false;
    G.rivals = []; G.racers = 1; G.place = 1; G.prevPlace = 1; G.finishOrder = 0;
    G.chase = null; G.chasePlan = 0; G.chaseDone = false;
    G.zones = []; G.zoneMap = null; G.dyn = null; G.featMap = null;
    G.onOil = false; G.inWater = false; G.slideX = 0; G.sprayT = 0; G.nearMissCd = 0; G.placeMsgCd = 0;
    G.checkpoints = []; G.pickups = []; G.pickupMap = null;
    G.timeGates = []; G.timeMap = new Map();
    G.stageT = 0; G.introClear = 0; G.introExtend = 0;
    G.gearLow = true;
    rebuildRoute();
    if (forRace) {
      if (G.practice == null) unlockStage(i);
      initZones();
      initTraffic();
      if (G.practice == null) initRivals();
    }
  }

  function initAttract() {
    G.carIndex = loadSavedCar();
    G.colorIndex = loadSavedColor();
    Art.ensurePaint(G.carIndex, G.colorIndex);
    G.menuRow = 0; G.route = null; G.routeLog = []; G.siren = 0;
    G.attr = null; G.practice = null; G.bonus = false;
    G.preview = { stage: 0, era: 'present', sec: 0 };
    syncPreviewWorld();
    // The boot intro plays first, then it hands over to the attract demo.
    G.state = 'intro'; G.introT = 0; G.introMusic = false; G.introWait = false;
    // Try to unlock sound at once (works in the Android WebView). If the
    // browser blocks autoplay, update() holds the first card until the first
    // key or tap, then plays the splash fanfare from the top.
    if (!SETTINGS.muted) audio.ensure();
  }
  // ---------------- time travel worlds ----------------
  // World assets of a stage for one era, built on demand and cached.
  function eraAssets(era, stageDef) {
    const def = stageDef || G.stage || STAGE_DEFS[0];
    const key = (def.world && def.world.art) || 'coralbay';
    const e = era || 'present';
    if (G.worldsKey !== key) { G.worldsKey = key; G.worlds = {}; }
    if (!G.worlds[e]) G.worlds[e] = Art.buildEraAssets(key, e);
    return G.worlds[e];
  }
  // Blimp info for the current stage, or null when the stage has no blimps.
  function blimpInfo(era) {
    const def = G.stage;
    if (!def || !def.world || !Art.BLIMP_STAGES[def.world.art]) return null;
    return { key: def.world.art, era: era || 'present' };
  }
  // Put the title preview world on screen: the stage and era shown in the menu.
  function syncPreviewWorld() {
    const p = G.preview;
    loadStage(p.stage, false);
    G.eras = [p.era]; G.secIdx = 0;
    G.skyPan = 0;
    G.era.cur = p.era; G.era.prev = p.era; G.era.t = 1; G.sky.prev = 0; G.sky.cur = 0; G.sky.t = 1;
    G.assets = eraAssets(p.era);
    G.camHy = 0; G.camRoll = 0;
    G.speed = 4300; G.timeElapsed = 0; G.goT = 0; G.time = DIFFS[G.difficulty].time; G.score = 0; G.menuRow = 0;
  }
  // ---------------- time travel rules ----------------
  // Time travel runs on toll lanes. Every section of every stage carries three
  // HOV-style time-toll lanes (PAST, PRESENT, FUTURE in a fresh per-run order),
  // laid down the MEDIAN of the freeway. A pass card floats on the median
  // TIME_CARD_LEAD segments before the lane opens; the lane opens with a taper
  // and ends at a toll reader gantry TIME_CARD_GAP segments after the card.
  // Take the pass card, then cross the gantry inside the median lane: the
  // lane's era is yours; stay in the normal lanes and the world stays as it is.
  // The pass card is the ticket. PAST and PRESENT stay shut without it (the
  // gantry flashes NO PASS and nothing happens). PAST goes to the old, alternate
  // world and PRESENT brings you home. The FUTURE lane always fires: GOOD future
  // with the pass card in hand, BAD future when the card was missed.
  function setEra(id) {
    if (G.era.cur === id) return;
    G.era.prev = G.era.cur; G.era.cur = id; G.era.t = 0;
    G.assets = eraAssets(id);
  }
  function announceEra(id) {
    const e = eraInfo(id);
    flashMessage('TIME TRAVEL  -  ' + e.name, e.col, 1.7, 2, 44);
    G.eraFlash = 0.7;
    if (audio.ctx) audio.sfxTimeWarp();
  }
  // Era themes: under AUTO radio the music follows the world through time.
  // PAST, GOOD FUTURE and BAD FUTURE each have their own track; PRESENT plays
  // the stage's own track again. A chosen radio station stays as it is.
  function eraMusic(era) {
    if ((SETTINGS.radio | 0) > 0) return;
    if (!audio.ctx || SETTINGS.muted || !audio.musicPlaying) return;
    const et = audio.eraTracks || {};
    const tr = era === 'past' ? et.past : era === 'good' ? et.good : era === 'bad' ? et.bad : G.stage.track;
    if (tr == null || audio.songIndex === tr) return;
    audio.startMusic(tr);
  }
  function timeJump(dest) {
    setEra(dest);
    G.eras[G.secIdx] = dest;
    announceEra(dest);
    G.shake = Math.max(G.shake, 0.3);
    if (G.state === 'playing' || G.state === 'attract') eraMusic(dest);
  }
  // Toll lanes stay clear of hazards, pickups, ramps, forks and checkpoints,
  // and every section gets three of them so the choice comes often.
  function addTimeItem(z, item) {
    const idx = clamp(Math.floor(z / SEG_LEN), 0, Math.max(0, G.segments.length - 1));
    if (!G.timeMap) G.timeMap = new Map();
    let arr = G.timeMap.get(idx);
    if (!arr) { arr = []; G.timeMap.set(idx, arr); }
    arr.push(item);
  }
  // Time toll lanes: every section carries three HOV-style toll lanes, one to
  // the PAST, one to the PRESENT and one to the FUTURE, in a fresh per-run
  // order. Each one is a median lane laid down the centre of the freeway: on
  // two-way stages it rides in the left lane beside the median barrier, on
  // one-way stages it takes the middle of the road and traffic keeps clear of
  // it. Like a real HOV lane it opens with a taper and ends at a toll reader
  // gantry; its pass card floats on the median TIME_CARD_LEAD segments before
  // the lane opens, so it can be collected before any lane paint shows. Cross
  // the gantry inside the median lane with the pass card and the world jumps.
  // Stay in the normal lanes and the gantry does nothing; without the pass the
  // PAST and PRESENT gantries stay shut.
  const TOLL_COL = { past: ['#a65e1e', '#96521a'], present: ['#b08a1c', '#9e7a18'], future: ['#4f3eb0', '#44349c'] };
  function initTimeGates(minOpenZ) {
    G.timeGates = [];
    G.timeMap = new Map();
    const meta = G.routeMeta;
    if (!meta || !meta.secs || !meta.secs.length) return;
    const def = G.stage, spec = laneSpec(def), segs = G.segments;
    const r = rng(7331 + G.stageIndex * 977 + (G.runSeed || 0) * 53);
    const laneX = 0, signX = -(spec.half + 0.07);
    // One-pillar cantilever sign over the median lane: the mast stands on the
    // left verge 0.14 units outside the edge line and the panel hangs over the
    // median lane only. The sprite is 180 px wide with the mast centre at px 8
    // and the panel centre at px 132 (124 px apart), so this width spans the
    // post-to-panel distance and cantX puts the mast on signX and the panel
    // centre on laneX.
    const cantW = (spec.half + 0.14) / (124 / 180) / (ROAD_KEEP * spec.half);
    const cantX = -((132 - 90) / (132 - 8)) * (spec.half + 0.14);
    const cps = meta.cps || [], ramps = meta.ramps || [], forks = meta.forks || [];
    const crowd = (z0, z1) => {
      if (cps.some(cp => cp.z > z0 - 1500 && cp.z < z1 + 1500)) return true;
      if (ramps.some(rp => rp.z > z0 - 1800 && rp.z < z1 + 1800)) return true;
      if (forks.some(f => z0 < f.goreZ + 9000 && z1 > f.promptZ - 900)) return true;
      if (G.zones.some(zn => zn.z0 < z1 + 1300 && zn.z1 > z0 - 900)) return true;
      if (G.pickups.some(p => p.z > z0 - 900 && p.z < z1 + 900)) return true;
      return false;
    };
    // A toll lane is painted over the base road only, so its whole span must
    // stay off bridges, tunnels, ramps, gores and the finish.
    const spanClear = (z0, z1) => {
      const i0 = Math.max(0, Math.floor(z0 / SEG_LEN)), i1 = Math.min(segs.length - 1, Math.floor(z1 / SEG_LEN));
      for (let i = i0; i <= i1; i++) if (segNoWiden(segs[i])) return false;
      return true;
    };
    const mile = z => 1 + (Math.floor(z / (MILE_SEGS * SEG_LEN)) % 99);
    const shifts = [0, 42, -42, 84, -84, 126, -126, 168, -168, 56, -56, 100];
    const span = (TIME_CARD_GAP + TIME_TOLL_TAIL) * SEG_LEN;
    for (let si = 0; si < meta.secs.length; si++) {
      const sc = meta.secs[si];
      const order = ['past', 'future', 'present'];
      for (let i = 2; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
      const cs = sc.z0 + 150 * SEG_LEN, ce = sc.z1 - 132 * SEG_LEN - span;
      const room = Math.max(0, ce - cs);
      for (let k = 0; k < 3; k++) {
        const kind = order[k], cols = TOLL_COL[kind];
        const base = cs + room * ((k + 0.5) / 3);
        for (let t = 0; t < shifts.length; t++) {
          const openZ = Math.round((base + shifts[t] * SEG_LEN) / SEG_LEN) * SEG_LEN;
          // The pass card sits on the median before the lane opens, so the
          // player can take it before any lane paint shows on the road.
          const passZ = openZ - TIME_CARD_LEAD * SEG_LEN, gateZ = passZ + TIME_CARD_GAP * SEG_LEN, closeZ = passZ + span;
          if (passZ < sc.z0 + 86 * SEG_LEN || closeZ > sc.z1 - 30 * SEG_LEN) continue;
          if (closeZ > G.finishZ - 70 * SEG_LEN) continue;
          if (minOpenZ && passZ < minOpenZ) continue;
          if (crowd(passZ, closeZ) || !spanClear(passZ, closeZ)) continue;
          const gate = {
            z: gateZ, passZ: passZ, z0: openZ, z1: closeZ, up: 22, dn: 26, laneX: laneX, toll: true, colA: cols[0], colB: cols[1],
            kind: kind, card: { z: passZ, taken: false }, destKind: null, done: false
          };
          addTimeItem(passZ, { type: 'card', gate: gate, st: {}, glowSt: {}, beamSt: {} });
          addTimeItem(gateZ, { type: 'gate', gate: gate, st: {} });
          G.timeGates.push(gate);
          // Expressway signs: the one-pillar cantilever over the median lane
          // before the pass card, and two mile markers on the left barrier
          // beside the lane, one mile apart.
          addDynSign(passZ - 20 * SEG_LEN, 'signHovCant', cantX, cantW);
          const mileZ = passZ + 24 * SEG_LEN;
          addDynSign(mileZ, 'mile' + mile(mileZ), signX, 0.17);
          addDynSign(mileZ + MILE_SEGS * SEG_LEN, 'mile' + mile(mileZ + MILE_SEGS * SEG_LEN), signX, 0.17);
          break;
        }
      }
    }
  }
  // Toll lanes: drive through the pass card, then cross the gantry inside the
  // median lane to jump. The pass card is the ticket: PAST and PRESENT stay
  // shut without it (the gantry flashes NO PASS and nothing happens). The
  // FUTURE lane always fires: with the card it opens the GOOD future, without
  // the card it throws the car into the BAD future. Normal lanes always stay
  // as they are. drawPassHud shows the pass in the windscreen HUD.
  function updateTimeGates(absZ) {
    if (!G.timeGates || !G.timeGates.length) return;
    const tol = XLANE * 0.64;
    for (const g of G.timeGates) {
      if (g.done) continue;
      if (g.z < absZ - 600) { g.done = true; continue; }
      // The gantry board names the future that is now armed: GOOD with the
      // pass card, BAD without it.
      if (g.kind === 'future') g.destKind = g.card.taken ? 'good' : 'bad';
      const c = g.card;
      if (!c.taken) {
        const dz = absZ - c.z;
        // 640-unit window: at top speed a step moves the car 200 units (272
        // with boost), so the card can never slip between two steps.
        if (dz >= -220 && dz <= 420 && Math.abs(G.playerX - g.laneX) <= 0.32) {
          c.taken = true; c.at = G.timeElapsed;
          G.score += 150; audio.sfxCard(); G.shake = Math.max(G.shake, 0.1);
          // One line for the windscreen HUD: 25 characters keep the 2x text
          // inside the 320 px screen (the pass chip below names the era).
          flashMessage('TIME PASS OK - TOLL AHEAD', PASS_COL[g.kind], 1.0, 2, 56);
        }
      }
      if (absZ >= g.z) {
        g.done = true;
        if (Math.abs(G.playerX - g.laneX) > tol) continue;
        if (!c.taken && g.kind !== 'future') {
          // No pass for the PAST or PRESENT lane: the gantry stays shut.
          flashMessage('NO PASS - GANTRY CLOSED', '#ff9a62', 1.2, 2, 58);
          continue;
        }
        const dest = g.kind === 'future' ? g.destKind : g.kind;
        g.destKind = dest;
        timeJump(dest);
        anHot('t', g.z);
        G.time += TIME_GATE_BONUS; G.score += 900;
        flashMessage(eraInfo(dest).name + '  +' + TIME_GATE_BONUS + ' SEC', eraInfo(dest).col, 1.2, 2, 62);
      }
    }
  }
  // ---------------- dynamic roads ----------------
  // A segment that carries no bridge, tunnel, ramp, exit, gore or crossing can
  // be made wider: passing lanes and time-toll lanes are laid over the base
  // road by applyRoadDynamics(), which runs after every route rebuild so a
  // fork or a secret shortcut never leaves stale paint behind.
  function segNoWiden(s) {
    return !!(s.sky || s.tunnel || s.bridge || s.ramp || s.sramp != null || s.finish || s.conv > 0 || s.split > 0 || s.merge > 0 || s.gore1 > 0 || s.gorePaint > 0 || s.g2a > 0 || s.srS || s.sr2S);
  }
  function applyRoadDynamics() {
    const segs = G.segments || [], spec = stageSpec();
    for (let i = 0; i < segs.length; i++) { const s = segs[i]; s.xl = 0; s.xr = 0; s.xnL = 0; s.xnR = 0; s.tolm = 0; s.tolA = ''; s.tolB = ''; s.xg = 0; s.srS = 0; s.srE1 = 0; s.srE2 = 0; s.srW1 = 0; s.srW2 = 0; s.srG1 = 0; s.srG2 = 0; s.sr2S = 0; s.sr2E1 = 0; s.sr2E2 = 0; s.sr2W1 = 0; s.sr2W2 = 0; s.sr2G1 = 0; s.sr2G2 = 0; s.mbar = null; s.mzip = 0; s.work = 0; }
    if (!G.dyn) return;
    // Passing lanes: extra lanes added on the right shoulder.
    for (const d of G.dyn.wide) {
      const i0 = Math.max(0, Math.floor(d.z0 / SEG_LEN)), i1 = Math.min(segs.length - 1, Math.floor(d.z1 / SEG_LEN));
      const up = d.up * SEG_LEN, dn = d.dn * SEG_LEN;
      const nL = Math.max(1, Math.round(d.w / XLANE));
      for (let i = i0; i <= i1; i++) {
        const s = segs[i];
        if (segNoWiden(s)) continue;
        const z = i * SEG_LEN;
        let f = 1;
        if (z < d.z0 + up) f = (z - d.z0) / up;
        else if (z > d.z1 - dn) f = (d.z1 - z) / dn;
        if (spec.leftHand) { s.xl = Math.max(s.xl, clamp(f, 0, 1) * d.w); s.xnL = Math.max(s.xnL, nL); }
        else { s.xr = Math.max(s.xr, clamp(f, 0, 1) * d.w); s.xnR = Math.max(s.xnR, nL); }
      }
    }
    // Time-toll lanes: HOV lanes painted down the centre of the road. tolm is
    // the share of the median lane width open on the segment (0..1).
    for (const g of G.timeGates || []) {
      const i0 = Math.max(0, Math.floor(g.z0 / SEG_LEN)), i1 = Math.min(segs.length - 1, Math.floor(g.z1 / SEG_LEN));
      const up = g.up * SEG_LEN, dn = g.dn * SEG_LEN;
      for (let i = i0; i <= i1; i++) {
        const s = segs[i];
        if (segNoWiden(s)) continue;
        const z = i * SEG_LEN;
        let f = 1;
        if (z < g.z0 + up) f = (z - g.z0) / up;
        else if (z > g.z1 - dn) f = (g.z1 - z) / dn;
        f = clamp(f, 0, 1);
        if (f > s.tolm) { s.tolm = f; s.tolA = g.colA; s.tolB = g.colB; }
      }
    }
    const xings = G.dyn.xing || [];
    for (let k = 0; k < xings.length; k++) {
      const xi = xings[k], i0 = Math.floor(xi.z / SEG_LEN);
      for (let j = 0; j < XING_SEGS; j++) {
        const s = segs[i0 + j];
        if (s && !s.sky && !s.tunnel && !s.bridge && !s.sramp && !s.finish) s.xg = j + 1;
      }
    }
    // Fictional slip roads: the rolled exit and entrance ramps plus the
    // interchange ramps beside each fork exit bend. srS is the side (+1 right,
    // -1 left), srE1/srE2 the ramp's inner-edge offset from the road centre at
    // p1/p2, srW1/srW2 its width at p1/p2 and srG1/srG2 the painted gore width
    // beside it (all in road halves); drawSegment paints them.
    const rw = (2 / spec.total) * 0.96;
    for (const q of G.dyn.ramps || []) {
      const sp = q.span || RAMP_SPAN, i0 = q.k, full = q.w || rw;
      for (let j = 0; j <= sp && i0 + j < segs.length; j++) {
        const s = segs[i0 + j];
        if (s.sky || s.tunnel || s.bridge || s.finish) continue;
        if (s.srS === q.side) continue;                  // one ramp per side
        // a second ramp on the same segments (the other side of a fork) takes
        // the spare slot, so both slip roads show side by side
        const p = s.srS ? 'sr2' : 'sr';
        s[p + 'S'] = q.side;
        s[p + 'E1'] = rampEdgeAt(j, q); s[p + 'E2'] = rampEdgeAt(j + 1, q);
        s[p + 'W1'] = full * rampTaperAt(j, q); s[p + 'W2'] = full * rampTaperAt(j + 1, q);
        s[p + 'G1'] = rampGoreAt(j, q); s[p + 'G2'] = rampGoreAt(j + 1, q);
      }
    }
    // Movable barrier zones stamp last: every widen / ramp / gate state is
    // already reset and restamped above.
    if (G.dyn.mbar && G.dyn.mbar.length) stampMovableBarriers(segs, spec);
    // Construction zones: road-work stretches stamped from G.dyn.work (see
    // initRoadDynamics). Scenery only: barriers and signs, no road change.
    for (const q of (G.dyn.work || [])) {
      const k1 = Math.min(segs.length - 1, q.k1);
      for (let i = Math.max(1, q.k0); i <= k1; i++) segs[i].work = 1;
    }
  }
  // Movable barrier zones: stamp the zipper barrier x (fraction of the road
  // half) on every segment of a zone. The barrier runs on the median line,
  // swings to the far-left edge so the oncoming side joins the player's road,
  // holds, then swings back to the median line.
  function stampMovableBarriers(segs, spec) {
    const zones = (G.dyn && G.dyn.mbar) || [];
    for (const q of zones) {
      const k0 = Math.max(0, Math.floor(q.za / SEG_LEN)), k1 = Math.min(segs.length - 1, Math.ceil(q.zd / SEG_LEN));
      const iA = q.zb / SEG_LEN, iB = q.zc / SEG_LEN, iC = q.zd / SEG_LEN;
      const from = spec.forkFrac, to = -0.88;
      for (let i = k0; i <= k1; i++) {
        let x = 0;
        if (i <= iA) x = easeInOut(clamp((i - k0) / Math.max(1, iA - k0), 0, 1));
        else if (i <= iB) x = 1;
        else x = 1 - easeInOut(clamp((i - iB) / Math.max(1, iC - iB), 0, 1));
        const s = segs[i];
        const prev = i > k0 ? segs[i - 1].mbar : null;
        s.mbar = from + (to - from) * x;
        s.mzip = 0;
        if (i === k0) s.mzip = 1;                     // amber start cap where the barrier leaves the median
        else if (x >= 1 && i <= iB && Math.abs(prev - to) > 1e-6) s.mzip = 2;   // hazard nose where it reaches the far edge
      }
    }
  }
  function addFeat(z, item) {
    const idx = clamp(Math.floor(z / SEG_LEN), 0, Math.max(0, G.segments.length - 1));
    if (!G.featMap) G.featMap = new Map();
    let arr = G.featMap.get(idx);
    if (!arr) { arr = []; G.featMap.set(idx, arr); }
    arr.push(item);
  }
  // Cross-street traffic timing: green, then amber, then red for 1.8 s while
  // one or two cars cross the road. It is a pure function of the clock and the
  // intersection phase, so nothing has to be spawned or cleaned up.
  function xingPhase(xi, t) { return ((((t == null ? G.timeElapsed : t) + xi.phase) % XING_PERIOD) + XING_PERIOD) % XING_PERIOD; }
  function xingState(xi) { const t = xingPhase(xi); return t < XING_RED - XING_AMBER ? 'green' : t < XING_RED ? 'amber' : 'red'; }
  function xingCarX(xi, k, t) {
    const tt = xingPhase(xi, t), s = XING_RED + 0.06 + k * 0.42, d = 1.18;
    if (tt < s || tt > s + d) return null;
    const u = (tt - s) / d, span = stageSpec().half + 1.45, dir = k === 0 ? xi.dir0 : -xi.dir0;
    return dir > 0 ? -span + 2 * span * u : span - 2 * span * u;
  }
  function xcarKey(xi, k) {
    const dir = k === 0 ? xi.dir0 : -xi.dir0, L = dir > 0 ? 'R' : 'L';
    return (xi.van && k === xi.cars - 1 ? 'xvan' : 'xcar') + L + xi.pal;
  }
  function xcarWorldW(xi, k) { return (xi.van && k === xi.cars - 1) ? 0.50 : 0.36; }

  // Fresh dynamic-road layout for one run: overpasses, passing lanes and
  // intersections are rolled from the run seed, placed clear of toll lanes,
  // hazards, forks, ramps, checkpoints, bridges and tunnels, and only then
  // painted onto the route. Time-toll lanes are placed first, so the preview
  // and the demo always have one to show.
  function initRoadDynamics(minOpenZ) {
    // Take back the signs and the paint of the last roll, so a fresh roll (a
    // secret shortcut swaps the road ahead) starts from the bare road.
    if (G.dyn && G.dyn.signs && G.zoneMap) for (const s of G.dyn.signs) {
      const arr = G.zoneMap.get(s.idx), i = arr ? arr.indexOf(s.item) : -1;
      if (i >= 0) arr.splice(i, 1);
    }
    G.dyn = null;
    applyRoadDynamics();
    G.dyn = { wide: [], over: [], xing: [], signs: [], ramps: [], mbar: [], work: [] };
    G.featMap = new Map();
    initTimeGates(minOpenZ);
    const meta = G.routeMeta, def = G.stage, spec = laneSpec(def);
    if (!meta || !meta.secs || !meta.secs.length) { applyRoadDynamics(); return; }
    // Interchange slip roads beside each fork exit bend are fixed ground
    // ramps: they take their place in the ramp list but get no signs.
    for (const fr of meta.forkRamps || []) G.dyn.ramps.push({ k: fr.k, z: fr.k * SEG_LEN, exit: true, side: fr.side, span: fr.span || RAMP_SPAN, fixed: true, out: fr.out, tail: fr.tail, tr: fr.tr, w: fr.w, t: fr.t, l: fr.l, gl: fr.gl });
    const r = rng(5231 + G.stageIndex * 613 + (G.runSeed || 0) * 31 + (G.practice == null ? 11 : 0));
    const cps = meta.cps || [], ramps = meta.ramps || [], forks = meta.forks || [], segs = G.segments;
    const tolls = G.timeGates || [];
    const busy = (z, before, after) => {
      if (cps.some(cp => cp.z > z - before && cp.z < z + after)) return true;
      if (ramps.some(rp => rp.z > z - before && rp.z < z + after)) return true;
      if (forks.some(f => z > f.promptZ - before - 1200 && z < f.goreZ + after + 9000)) return true;
      return false;
    };
    const clearSpan = (a, b) => {
      if (a < 2400 || b > G.finishZ - 70 * SEG_LEN) return false;
      const i0 = Math.max(0, Math.floor(a / SEG_LEN)), i1 = Math.min(segs.length - 1, Math.ceil(b / SEG_LEN));
      for (let i = i0; i <= i1; i++) if (segNoWiden(segs[i])) return false;
      return true;
    };
    // The toll reserve starts at the pass card, TIME_CARD_LEAD segments before
    // the lane paint: nothing else may stand in that stretch.
    const nearToll = (a, b, m) => tolls.some(g => g.passZ < b + m * SEG_LEN && g.z1 > a - m * SEG_LEN);
    // Expressway cadence: every section gets its overpasses, passing lanes and
    // at-grade crossings spread over the WHOLE section in bands (about one per
    // band), so freeway furniture recurs on and off for the entire stage and no
    // section runs dry, instead of one or two clumped near the start. Each band
    // tries its normal clearance rules first, then a tighter relaxed set, and a
    // section that still has nothing gets a last placement over its full span.
    const inBands = (a, b, band, place) => {
      const span = b - a;
      if (span < 4) return 0;
      const n = Math.max(1, Math.round(span / band)), bw = span / n;
      let done = 0;
      for (let k = 0; k < n; k++) {
        const lo = Math.round(a + k * bw + 3), hi = Math.round(a + (k + 1) * bw - 3);
        if (hi >= lo && place(lo, hi)) done++;
      }
      if (!done) place(a, b);
      return done;
    };
    // 1) overpasses: about one every 250 segments of every section, style
    // picked per run. No rail bridge: the train span is gone.
    const overKeys = ['overHighway', 'overArch', 'overPipe'];
    const placeOver = (lo, hi) => {
      for (let pass = 0; pass < 2; pass++) {
        for (let tries = 0; tries < 24; tries++) {
          const z = Math.round(lo + r() * (hi - lo)) * SEG_LEN;
          if (busy(z, pass ? 400 : 1400, pass ? 600 : 2200)) continue;
          if (G.dyn.over.some(o => Math.abs(o.z - z) < (pass ? 34 : 84) * SEG_LEN)) continue;
          if (nearToll(z, z, pass ? 4 : 16)) continue;
          if (G.dyn.wide.some(w => z > w.z0 - 12 * SEG_LEN && z < w.z1 + 12 * SEG_LEN)) continue;
          if (G.dyn.xing.some(x => Math.abs(x.z - z) < 16 * SEG_LEN)) continue;
          if (!clearSpan(z - 2 * SEG_LEN, z + 4 * SEG_LEN)) continue;
          const key = overKeys[Math.floor(r() * overKeys.length)];
          G.dyn.over.push({ z: z, idx: clamp(Math.floor(z / SEG_LEN), 0, segs.length - 1), key: key });
          addFeat(z, { key: key, offset: 0, worldW: 3.9, st: {} });
          return true;
        }
      }
      return false;
    };
    for (const sc of meta.secs) {
      const a = Math.ceil((sc.z0 + 60 * SEG_LEN) / SEG_LEN), b = Math.floor((sc.z1 - 60 * SEG_LEN) / SEG_LEN);
      inBands(a, b, 250, placeOver);
    }
    // 2) passing lanes: about one every 520 segments of every section, added
    // on the RIGHT, 56-99 segments long and sometimes two lanes wide. They open
    // from the right shoulder and merge back the same way, like a real
    // add-a-lane.
    const placeWide = (lo, hi) => {
      const len = 56 + Math.floor(r() * 44), up = 20, dn = 18, total = len + up + dn;
      if (hi - lo < total) lo = Math.max(lo, Math.round((lo + hi - total) / 2));
      const room = Math.max(0, hi - lo - total);
      for (let pass = 0; pass < 2; pass++) {
        for (let tries = 0; tries < 20; tries++) {
          const a = Math.round(lo + r() * room) * SEG_LEN, b = a + total * SEG_LEN;
          if (busy(a + up * SEG_LEN, pass ? 700 : 2200, pass ? 800 : 2600)) continue;
          if (!clearSpan(a - 2 * SEG_LEN, b + 2 * SEG_LEN)) continue;
          if (nearToll(a, b, pass ? 6 : 24)) continue;
          if (G.dyn.over.some(o => o.z > a - 14 * SEG_LEN && o.z < b + 14 * SEG_LEN)) continue;
          if (G.dyn.wide.some(w => a < w.z1 + (pass ? 10 : 22) * SEG_LEN && b > w.z0 - (pass ? 10 : 22) * SEG_LEN)) continue;
          if (G.dyn.xing.some(x => a < x.z + (XING_SEGS + (pass ? 8 : 24)) * SEG_LEN && b > x.z - (pass ? 8 : 24) * SEG_LEN)) continue;
          const nL = r() < 0.22 && len >= 70 ? 2 : 1;
          // Passing lanes open on the player's own shoulder: right on right-hand
          // stages, left on the left-hand bonus stage.
          const wSide = spec.leftHand ? -1 : 1;
          G.dyn.wide.push({ z0: a, z1: b, up: up, dn: dn, side: wSide, w: nL * XLANE });
          addDynSign(a - 42 * SEG_LEN, 'signLaneOpen', wSide * (spec.half + 0.30), 1.0);
          addDynSign(b - 46 * SEG_LEN, 'signLaneEnd', wSide * (spec.half + nL * XLANE + 0.30), 1.0);
          return true;
        }
      }
      return false;
    };
    for (const sc of meta.secs) {
      const a = Math.ceil((sc.z0 + 50 * SEG_LEN) / SEG_LEN), b = Math.floor((sc.z1 - 50 * SEG_LEN) / SEG_LEN);
      inBands(a, b, 520, placeWide);
    }
    // 3) No at-grade crossings: every stage is a motorway, so cross roads pass
    // over on the overpass bridges placed above instead of meeting the
    // carriageway at signals.
    // 4) fictional exit and entrance ramps: ground slip roads that peel off
    // or join the land-side shoulder as scenery. The player cannot drive on
    // them, so they never change the road; drawSegment paints each one as a
    // real lane bending away from the highway. Each exit gets a named roadside
    // advance sign 44 segments ahead (EXIT n / name / 1/2 MILE) and a named
    // overhead exit gantry at the gore; each entrance gets an ON RAMP / MERGE
    // advance sign. A mile marker stands beside the ramp on the same numbering
    // as the barrier mileposts.
    const RAMP_W = 0.96;                                     // advance sign width
    const RAMP_SIGN_X = 1.13 + RAMP_W * ROAD_KEEP * 0.5;     // sign's inner edge just clear of the rumble strip
    const mileN = z => 1 + (Math.floor(z / (MILE_SEGS * SEG_LEN)) % 99);
    const exitNames = EXIT_NAMES[G.stageIndex % EXIT_NAMES.length];
    // The ramp's strip runs from the shoulder line to 2.95 road halves out on
    // its side. Overhead frames (gantries, arches) and road signs already in
    // the strip block placement; roadside scenery props in it are cleared.
    const hitsStrip = (off, halfW, side) => side * off + halfW > 0.95 && side * off - halfW < 2.95;
    const blockIn = (q0, q1, side) => {
      for (let q = q0; q <= q1; q++) {
        for (const s of segs[q].sprites) if (Math.abs(s.offset) < 0.9 && s.worldW > 1.5) return true;
        const zl = G.zoneMap.get(q);
        if (zl) for (const it of zl) if (hitsStrip(it.offset, it.worldW * 0.5, side)) return true;
      }
      return false;
    };
    const clearStrip = (q0, q1, side) => {
      for (let q = q0; q <= q1; q++) {
        const sp = segs[q].sprites;
        for (let i = sp.length - 1; i >= 0; i--) {
          const s = sp[i];
          if (Math.abs(s.offset) >= 0.9 && hitsStrip(s.offset, s.worldW * 0.5, side)) sp.splice(i, 1);
        }
      }
    };
    const placeRamp = (lo, hi) => {
      for (let pass = 0; pass < 2; pass++) {
        for (let tries = 0; tries < 26; tries++) {
          const k = Math.round(lo + r() * (hi - lo)), z = k * SEG_LEN;
          const exit = r() < 0.58, side = coastLandSide(def, 1);
          if (busy(z, pass ? 500 : 1500, pass ? 700 : 2600)) continue;
          if (nearToll(z, z + RAMP_SPAN * SEG_LEN, pass ? 5 : 16)) continue;
          if (!clearSpan(z - 2 * SEG_LEN, z + (RAMP_SPAN + 2) * SEG_LEN)) continue;
          if (G.dyn.over.some(o => Math.abs(o.z - z) < (pass ? 30 : 70) * SEG_LEN || (o.z > z - 8 * SEG_LEN && o.z < z + (RAMP_SPAN + 20) * SEG_LEN))) continue;
          if (G.dyn.wide.some(w => z > w.z0 - 12 * SEG_LEN && z < w.z1 + 12 * SEG_LEN)) continue;
          if (G.dyn.xing.some(x => x.z > z - 18 * SEG_LEN && x.z < z + (RAMP_SPAN + 18) * SEG_LEN)) continue;
          if (G.dyn.ramps.some(q => z < q.z + ((q.span || RAMP_SPAN) + (pass ? 14 : 40)) * SEG_LEN && z > q.z - (pass ? 110 : 190) * SEG_LEN)) continue;
          const sk = k - 44, mk = k + (exit ? -4 : RAMP_SPAN + 4), en = mileN(z);
          if (sk < 8 || !clearSpan(sk * SEG_LEN - SEG_LEN, sk * SEG_LEN + SEG_LEN)) continue;
          // keep the signs clear of sign bridges and arches: the exit gantry
          // stands where the exit lane starts, the advance sign 44 segments
          // before it, and nothing overhead may stand between the two
          if (blockIn(k - 16, k + RAMP_SPAN + 1, side) || blockIn(sk - 30, sk + 16, side) || blockIn(mk, mk, side)) continue;
          clearStrip(k - 14, k + RAMP_SPAN + 2, side); clearStrip(sk - 8, sk + 8, side); clearStrip(mk, mk, side);
          G.dyn.ramps.push({ z: z, k: k, exit: exit, side: side, span: RAMP_SPAN, no: en });
          if (exit) {
            const nm = exitNames[(en - 1) % exitNames.length];
            Art.exitSigns(G.stageIndex, [{ n: en, name: nm, side: side, twoWay: !!def.oncoming }]);
            addDynSign((k - 3) * SEG_LEN, 'xgate' + G.stageIndex + '_' + en, 0, 3.24);
            addDynSign(sk * SEG_LEN, 'xsign' + G.stageIndex + '_' + en, side * spec.half * RAMP_SIGN_X, RAMP_W);
          } else {
            addDynSign(sk * SEG_LEN, 'signOnRamp', side * spec.half * RAMP_SIGN_X, RAMP_W);
          }
          addDynSign(mk * SEG_LEN, 'mile' + en, side * (spec.half + 0.07), 0.17);
          return true;
        }
      }
      return false;
    };
    for (const sc of meta.secs) {
      const a = Math.ceil((sc.z0 + 70 * SEG_LEN) / SEG_LEN), b = Math.floor((sc.z1 - 70 * SEG_LEN) / SEG_LEN);
      inBands(a, b, 560, placeRamp);
    }
    // 5) expressway mileposts: a small green marker on the left barrier on
    // every mile of the route, so every stage reads as a numbered expressway.
    // Posts stay clear of bridges, tunnels, forks, ramps, toll lanes and of
    // any roadside prop that already stands in the same spot.
    for (let k = MILE_SEGS; k < segs.length - 200; k += MILE_SEGS) {
      const z = k * SEG_LEN;
      if (segNoWiden(segs[k - 1]) || segNoWiden(segs[k]) || segNoWiden(segs[k + 1])) continue;
      if (busy(z, 600, 600) || nearToll(z, z, 2)) continue;
      if (G.dyn.wide.some(w => z > w.z0 - 400 && z < w.z1 + 400)) continue;
      if (G.dyn.ramps.some(q => Math.abs(q.k - k) <= 6)) continue;
      let clash = false;
      for (let q = k - 1; q <= k + 1 && !clash; q++) {
        const arr = G.zoneMap.get(q);
        if (arr) for (const it of arr) if (Math.abs(it.offset * spec.half + spec.half + 0.07) < 0.32) { clash = true; break; }
      }
      if (clash) continue;
      addDynSign(z, 'mile' + (1 + (Math.floor(z / (MILE_SEGS * SEG_LEN)) % 99)), -(spec.half + 0.07), 0.17);
    }
    // 6) Sunset Coast movable barrier: the coastal expressway is two-way, and
    // in a few long stretches a zipper barrier slides from the median line
    // over to the far edge, easing the player onto the other carriageway where
    // the oncoming traffic would normally run. Oncoming cars stay out of the
    // open stretch, and the barrier slides home before the zone ends.
    if (def.zipBarrier) {
      // Segments a zipper zone may never cover: flyover/tunnel spans, the
      // finish, merges and the painted fork gores.
      const hard = i => { const s = segs[i]; return !!(s.sky || s.tunnel || s.finish || s.conv > 0 || s.split > 0 || s.merge > 0 || s.gore1 > 0 || s.gorePaint > 0); };
      const spanOk = (k0, total) => {
        for (let i = Math.max(0, k0 - 2); i <= Math.min(segs.length - 1, k0 + total + 2); i++) if (hard(i)) return false;
        return true;
      };
      // Long slide (64 segments, about two seconds at racing speed) so the
      // barrier's run across the lanes reads clearly ahead of the car; hold
      // 104-148 segments, then slide home. Ramps and passing lanes are not
      // checked: on the coast they sit on the right, the zipper runs left.
      const placeZip = (lo, hi) => {
        if (G.dyn.mbar.length >= 5) return false;
        const slide = 64, holdLen = 104 + Math.floor(r() * 44), total = slide * 2 + holdLen;
        if (hi - lo < total + 19) return false;
        for (let pass = 0; pass < 2; pass++) {
          for (let tries = 0; tries < 18; tries++) {
            const k0 = Math.round(lo + 8 + r() * Math.max(0, hi - lo - total - 16));
            const ka = k0 * SEG_LEN, kd = (k0 + total) * SEG_LEN;
            if (cps.some(cp => cp.z > ka - 2000 && cp.z < kd + 4000)) continue;
            if (forks.some(f => kd > f.promptZ - 3000 && ka < f.goreZ + 16000)) continue;
            if (nearToll(ka, kd, pass ? 6 : 18)) continue;
            if (G.dyn.mbar.some(q => ka < q.zd + 60 * SEG_LEN && kd > q.za - 60 * SEG_LEN)) continue;
            if (!spanOk(k0, total)) continue;
            G.dyn.mbar.push({ k0: k0, za: ka, zb: (k0 + slide) * SEG_LEN, zc: (k0 + slide + holdLen) * SEG_LEN, zd: kd });
            return true;
          }
        }
        return false;
      };
      for (const sc of meta.secs) {
        const a = Math.ceil((sc.z0 + 46 * SEG_LEN) / SEG_LEN), b = Math.floor((sc.z1 - 30 * SEG_LEN) / SEG_LEN);
        inBands(a, b, 2400, placeZip);
      }
      // Fallback: a zone in the start section ahead of the first fork prompt.
      if (!G.dyn.mbar.length) {
        const sc = meta.secs[0], kS = Math.max(70, Math.ceil((sc.z0 + 22 * SEG_LEN) / SEG_LEN));
        const kE = forks.length ? Math.floor((forks[0].promptZ - 30 * SEG_LEN) / SEG_LEN) : Math.floor((sc.z1 - 30 * SEG_LEN) / SEG_LEN);
        for (const z of [64, 48, 34]) {
          const total = z * 2 + 96;
          for (let k = kS; k <= kE - total; k++) {
            if (spanOk(k, total)) { G.dyn.mbar.push({ k0: k, za: k * SEG_LEN, zb: (k + z) * SEG_LEN, zc: (k + z + 96) * SEG_LEN, zd: (k + total) * SEG_LEN }); k = 1e9; break; }
          }
          if (G.dyn.mbar.length) break;
        }
      }
    }
    // 7) Construction zones: a few road-work stretches in every stage, marked
    // by striped work barriers in place of the guardrail, shoulder cones and
    // ROAD WORK / END ROAD WORK boards. Scenery only: the lanes, the road
    // width and the hazards never change. Stretches stay clear of junctions,
    // ramps, overpasses, crossings, toll lanes, the movable barrier, checkpoints
    // and hazards.
    const workHard = (i) => {
      const s = segs[i];
      if (!s || segNoWiden(s) || s.mbar != null || s.xl > 0 || s.xr > 0 || s.tolm > 0 || s.xg > 0) return true;
      const z = i * SEG_LEN;
      if (cps.some(cp => cp.z > z - 2400 && cp.z < z + 2400)) return true;
      if (forks.some(f => z > f.promptZ - 4000 && z < f.goreZ + 17000)) return true;
      if (ramps.some(rp => z > rp.z - 9000 && z < rp.z + 38000)) return true;
      if (tolls.some(g => z > g.passZ - 9000 && z < g.z1 + 9000)) return true;
      if ((G.zones || []).some(zn => z > zn.z0 - 6000 && z < zn.z1 + 2500)) return true;
      if ((G.pickups || []).some(p => Math.abs(p.z - z) < 2000)) return true;
      if (G.dyn.wide.some(w => z > w.z0 - 5000 && z < w.z1 + 5000)) return true;
      if (G.dyn.over.some(o => Math.abs(o.z - z) < 8000)) return true;
      if (G.dyn.xing.some(x => Math.abs(x.z - z) < 7000)) return true;
      if (G.dyn.ramps.some(q => z > q.z - 52 * SEG_LEN && z < q.z + ((q.span || RAMP_SPAN) + 40) * SEG_LEN)) return true;
      if (G.dyn.mbar.some(q => z > q.za - 4000 && z < q.zd + 4000)) return true;
      return false;
    };
    // A sign on the verge needs that side of the road clear of roadside props.
    const workSignSide = (k, side) => {
      if (k < 1 || k >= segs.length - 1) return 0;
      for (const s of segs[k].sprites) if (s.offset * side > 0 && Math.abs(Math.abs(s.offset) - 1.32) < 0.8) return 0;
      const arr = G.zoneMap.get(k);
      if (arr) for (const it of arr) if (it.offset * side > 0 && Math.abs(Math.abs(it.offset) - 1.32) < 0.7) return 0;
      return side;
    };
    const placeWork = () => {
      const span = 34 + Math.floor(r() * 18);
      const lo = 90, hi = Math.floor(G.finishZ / SEG_LEN) - 150;
      if (hi - lo < span + 60) return false;
      for (let tries = 0; tries < 90; tries++) {
        const k0 = lo + Math.floor(r() * (hi - lo - span));
        if (G.dyn.work.some(q => k0 < q.k1 + 70 && k0 + span > q.k0 - 70)) continue;
        let ok = true;
        for (let i = k0 - 10; i <= k0 + span + 8 && ok; i++) if (workHard(i)) ok = false;
        if (!ok) continue;
        G.dyn.work.push({ k0: k0, k1: k0 + span });
        const s0 = workSignSide(k0 - 9, 1) || workSignSide(k0 - 9, -1);
        if (s0) addDynSign((k0 - 9) * SEG_LEN, 'signWork', s0 * (spec.half + 0.22), 0.95);
        const s1 = workSignSide(k0 + span + 6, 1) || workSignSide(k0 + span + 6, -1);
        if (s1) addDynSign((k0 + span + 6) * SEG_LEN, 'signWorkEnd', s1 * (spec.half + 0.22), 0.95);
        for (let j = 2; j < span - 1; j += 5) {
          const cs = (j / 5 | 0) % 2 ? 1 : -1;
          addDynSign((k0 + j) * SEG_LEN, 'cone', cs * spec.half * 1.035, 0.11);
        }
        return true;
      }
      return false;
    };
    for (let n = 0; n < 3; n++) placeWork();
    applyRoadDynamics();
  }

  // ---------------- attract mode ----------------
  // After the boot cards, a live demo race runs on a random stage, era, car
  // and paint until the player presses START. It never unlocks stages, never
  // records a score and never ends the run.
  function startAttract(sfx) {
    clearKeys();
    const st = Math.floor(Math.random() * STAGE_DEFS.length);
    const era = ERAS[Math.floor(Math.random() * ERAS.length)].id;
    G.carIndex = Math.floor(Math.random() * CARS.length);
    G.colorIndex = Math.floor(Math.random() * PAINT_COUNT);
    Art.ensurePaint(G.carIndex, G.colorIndex);
    G.practice = st; G.bonus = false; G.attr = null;
    loadStage(st, true);
    // Start the demo mid-stage in a random branch section, so the run shows
    // the road ahead, a fork and a time jump to the next section.
    const nF = G.routeMeta.forks.length;
    let sec0 = 0;
    if (nF) {
      const fi = Math.min(nF - 1, Math.floor(Math.random() * nF)), fk = G.routeMeta.forks[fi];
      const brZ = fk.goreZ + 90 * SEG_LEN;
      const nextZ = fi + 1 < nF ? G.routeMeta.forks[fi + 1].goreZ : G.finishZ - 9000;
      const startAbs = Math.round(clamp(brZ + (nextZ - brZ) * (0.18 + Math.random() * 0.3), brZ, nextZ - 3000));
      G.position = Math.max(0, startAbs - PLAYER_Z);
      for (let k = 0; k < fi; k++) G.plan.choices[k] = 0;
      G.forkZ = fi + 1 < nF ? G.routeMeta.forks[fi + 1].promptZ : 1e9;
      G.interZ = fi + 1 < nF ? G.routeMeta.forks[fi + 1].goreZ : 1e9;
      // On two-way stages the oncoming lanes stay oncoming for the whole run.
      G.oncomingCut = false;
      // Restart the traffic stream from the new spot: the waves placed around
      // the old start are behind the car now.
      G.cars = []; trafficCursor = G.position + PLAYER_Z + 6000;
      for (const cp of G.checkpoints) if (cp.z <= startAbs) cp.done = true;
      const sg = findSegment(startAbs), sv = (sg && sg.view) || 0;
      sec0 = (sg && sg.sec) || 0;
      G.sky.prev = sv; G.sky.cur = sv; G.sky.t = 1;
    }
    G.eras = []; G.eras[sec0] = era; G.secIdx = sec0;
    G.era.cur = era; G.era.prev = era; G.era.t = 1; G.assets = eraAssets(era);
    // Skip the time gates whose cards are already behind the demo start, so
    // every demo jump comes from a card the demo can really take.
    for (const g of G.timeGates) if (g.z < G.position + PLAYER_Z + 2000 || g.passZ < G.position + PLAYER_Z + 2400) g.done = true;
    G.state = 'attract'; G.attr = { lane: 0, think: 0 };
    G.speed = MAX_SPEED * 0.74; G.goT = 10; G.time = 99; G.score = 0; G.stageT = 0; G.camHy = 0; G.camRoll = 0;
    const spec = stageSpec();
    G.attr.lane = clamp(Math.floor((G.playerX + spec.half) / spec.laneW), laneStart(), laneTop());
    G.introT = 0;
    if (audio.ctx && !SETTINGS.muted) { audio.setPaused(false); stageMusicStart(); }
    if (sfx) { audio.ensure(); audio.sfxPass(); }
    if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
  }
  function endAttract(sfx) {
    if (G.state !== 'attract') return;
    clearKeys();
    G.attr = null;
    G.carIndex = loadSavedCar(); G.colorIndex = loadSavedColor();
    Art.ensurePaint(G.carIndex, G.colorIndex);
    audio.stopMusic(); audio.setPaused(false);
    G.practice = null; G.bonus = false; G.route = null; G.routeLog = []; G.siren = 0; G.result = null; G.finishT = 0; G.msg = null;
    G.stageClearT = 0; G.chase = null;
    syncPreviewWorld();
    G.state = 'title';
    if (sfx) { audio.ensure(); audio.sfxPass(); }
    if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
  }
  // Demo driver: plans a lane by the time it has before that lane is blocked -
  // by a traffic car (same-way or oncoming, ahead or closing from behind), a
  // cone closure, a hazard patch or a fork gore nose. It looks far enough
  // ahead to slide over lane by lane, brakes when every lane is shut and only
  // calls for turbo on a long clear road. A close guard steers out of any car
  // that gets inside its path.
  function attractDrive(dt) {
    const spec = stageSpec(), absZ = G.position + PLAYER_Z;
    const l0 = laneStart(), l1 = laneTop(), lw = spec.laneW;
    const at = G.attr, segs = G.segments, sn = segs.length;
    const spd = Math.max(G.speed, MAX_SPEED * 0.25);
    // Seconds until the car's box reaches ours (the HIT_Z window); 9 = no
    // contact. A slower car we are overtaking is no threat once we are ahead.
    const ttc = (c, dz) => {
      if (dz > HIT_Z_FRONT && dz < HIT_Z_BACK) return 0;
      if (c.dir < 0) return dz < HIT_Z_BACK ? 9 : (dz - HIT_Z_BACK) / (spd + c.speed);
      const rel = spd - c.speed;
      if (dz >= HIT_Z_BACK) return rel > 1 ? (dz - HIT_Z_BACK) / rel : 9;
      return rel < -1 ? (HIT_Z_FRONT - dz) / (-rel) : 9;
    };
    const band = lw * 0.5 + PLAYER_HIT_HALF + 0.06;
    // A car blocks lane l by its offset, and also by its target lane while it
    // is signalling a lane change (so the move is seen as soon as it starts).
    const inLane = (c, lane, cx) => Math.abs(c.offset - cx) <= band || ((c.chg != null || c.yielding) && c.lane === lane);
    // Time in seconds until lane l is blocked; 9 means clear for a long way.
    const laneTime = lane => {
      const cx = laneCenterX(spec, lane);
      let t = 9;
      for (let i = 0; i < G.cars.length; i++) {
        const c = G.cars[i];
        if (c.chase || !inLane(c, lane, cx)) continue;
        const tc = ttc(c, c.z - absZ);
        if (tc < t) t = tc;
      }
      for (let i = 0; i < G.zones.length; i++) {
        const zn = G.zones[i];
        if (zn.lanes.indexOf(lane) < 0 || zn.z1 + 600 < absZ) continue;
        const d = zn.z0 - 1300 - absZ;
        if (d > 36000) continue;
        const tc = Math.max(0, d) / spd;
        if (tc < t) t = tc;
      }
      const scan = Math.min(150, Math.max(70, Math.ceil(spd * 3.0 / SEG_LEN)));
      const i0 = Math.max(0, Math.floor(absZ / SEG_LEN)), i1 = Math.min(sn - 1, i0 + scan);
      for (let i = i0; i <= i1; i++) {
        if (goreHit(segs[i], cx, spec)) { const tc = Math.max(0, i * SEG_LEN - absZ) / spd; if (tc < t) t = tc; break; }
      }
      return t;
    };
    // True when lane l is clear to move into now and stays clear for the next
    // `need` seconds: no car alongside now or when we would arrive, no contact
    // inside that time, no hazard or gore nose on the way.
    const laneOk = (lane, need) => {
      if (laneTime(lane) < need) return false;
      const cx = laneCenterX(spec, lane);
      for (let i = 0; i < G.cars.length; i++) {
        const c = G.cars[i];
        if (c.chase || !inLane(c, lane, cx)) continue;
        const dz = c.z - absZ, rel = c.dir < 0 ? -(spd + c.speed) : spd - c.speed;
        const dz2 = dz - rel * need;
        if (dz > HIT_Z_FRONT - 900 && dz < HIT_Z_BACK + 700) return false;
        if (dz2 > HIT_Z_FRONT - 500 && dz2 < HIT_Z_BACK + 400) return false;
      }
      return true;
    };
    const cur = clamp(Math.floor((G.playerX + spec.half) / lw), l0, l1);
    // Lane plan, refreshed 20 times a second: pick the lane with the most
    // time, but only move if every lane on the way stays open long enough.
    at.think -= dt;
    if (at.think <= 0) {
      at.think = 0.05;
      // Keep a lane change that is already under way while its path is open.
      let keep = false;
      if (at.lane !== cur && at.lane >= l0 && at.lane <= l1) {
        const d = Math.abs(at.lane - cur), dir = at.lane > cur ? 1 : -1;
        keep = true;
        for (let k = at.lane; k !== cur; k -= dir) if (!laneOk(k, d * 0.26 + 0.3)) { keep = false; break; }
      }
      if (!keep) {
        const myT = laneTime(cur);
        let best = cur, bestSc = Math.min(myT, 6);
        if (myT < 6) {
          for (let d = 1; d <= l1 - l0; d++) {
            for (let s = 0; s < 2; s++) {
              const l = s === 0 ? cur - d : cur + d;
              if (l < l0 || l > l1) continue;
              const dir = l > cur ? 1 : -1, need = d * 0.32 + 0.45;
              let ok = true;
              for (let k = l; k !== cur; k -= dir) if (!laneOk(k, need)) { ok = false; break; }
              if (!ok) continue;
              const sc = Math.min(laneTime(l), 6) - d * 0.3;
              if (sc > bestSc + 0.2) { bestSc = sc; best = l; }
            }
          }
        }
        at.lane = best;
      }
    }
    at.lane = clamp(at.lane, l0, l1);
    // Close guard: a car that will touch us within 0.6 s while sharing our
    // line. Steer for the near edge of its box, on the side with open road.
    let guard = null, gT = 0.45, gCar = null;
    for (let i = 0; i < G.cars.length; i++) {
      const c = G.cars[i];
      if (c.chase) continue;
      const w = c.worldW * spec.half * 0.5 + PLAYER_HIT_HALF;
      if (Math.abs(G.playerX - c.offset) > w + 0.07) continue;
      const tc = ttc(c, c.z - absZ);
      if (tc < gT) { gT = tc; gCar = c; }
    }
    if (gCar) {
      const lim = spec.half - 0.06, w = gCar.worldW * spec.half * 0.5 + PLAYER_HIT_HALF + 0.07;
      // A car that is changing lanes is dodged around the lane it is moving to.
      const gx = gCar.chg || gCar.yielding ? laneCenterX(spec, gCar.lane) : gCar.offset;
      const side = G.playerX >= gx ? 1 : -1;
      for (let k = 0; k < 2 && guard == null; k++) {
        const x = clamp(gx + (k === 0 ? side : -side) * w, -lim, lim);
        if (Math.abs(x - gx) < w - 0.02) continue;
        if (Math.abs(x - G.playerX) > 2.4 * Math.max(0.1, gT) + 0.1) continue;
        let bad = false;
        for (let z = absZ; z <= absZ + spd * Math.max(0.12, gT) + 700; z += 500) if (goreHit(findSegment(z), x, spec)) { bad = true; break; }
        if (bad) continue;
        for (let j = 0; j < G.cars.length && !bad; j++) {
          const o = G.cars[j];
          if (o === gCar || o.chase) continue;
          const odz = o.z - absZ;
          if (Math.abs(x - o.offset) >= o.worldW * spec.half * 0.5 + PLAYER_HIT_HALF + 0.03) continue;
          if ((o.chg || o.yielding) && Math.abs(x - laneCenterX(spec, o.lane)) < o.worldW * spec.half * 0.5 + PLAYER_HIT_HALF + 0.03) { bad = true; break; }
          if (odz > HIT_Z_FRONT - 800 && odz < HIT_Z_BACK + 900) { bad = true; break; }
          if (ttc(o, odz) < gT + 0.25) bad = true;
        }
        if (!bad) guard = x;
      }
    }
    // Time-toll aiming: once a pass card or its toll lane is ahead, line up
    // with the median lane and take the card and the gantry, so the demo shows
    // the time jump.
    let tollX = null;
    if (G.timeGates) for (let i = 0; i < G.timeGates.length; i++) {
      const g = G.timeGates[i];
      if (g.done) continue;
      const ahead = g.z - absZ;
      if (ahead < -400 || ahead > 210 * SEG_LEN) continue;
      if (absZ >= g.passZ - 30 * SEG_LEN) { tollX = g.laneX; break; }
    }
    // Traffic lights: hold at the stop bar while the crossing is red for the
    // time the car would arrive inside the intersection.
    let hold = false;
    if (G.dyn && G.dyn.xing) for (let i = 0; i < G.dyn.xing.length; i++) {
      const xi = G.dyn.xing[i], dz = xi.zc - absZ;
      if (dz < spd * 0.42 + 300 || dz > spd * 1.25 + 900) continue;
      const tp = xingPhase(xi, G.timeElapsed + (dz - 700) / spd);
      if (tp > XING_RED - 0.5 && tp < XING_RED + 0.06 + xi.cars * 0.42 + 1.18 + 0.25) { hold = true; break; }
    }
    const tx = tollX != null ? tollX : (guard != null ? guard : laneCenterX(spec, at.lane));
    const dx = tx - G.playerX;
    const steer = Math.abs(dx) < 0.03 ? 0 : (dx > 0 ? 1 : -1);
    const laneT = tollX != null ? 9 : laneTime(at.lane);
    const guardBrake = guard != null && tollX == null && gT < 0.3 && Math.abs(dx) > 0.45;
    const brake = hold || guardBrake || (laneT < 1.1 && Math.abs(dx) < 0.2 && G.speed > MAX_SPEED * 0.3);
    // Lift off the gas when the lane ahead is closing up, so the car meets
    // traffic at a calm speed instead of charging every gap at top speed.
    const ease = laneT < 2.2 && Math.abs(dx) < 0.3 && guard == null && tollX == null;
    const gasOn = !brake && !ease;
    return { steer: steer, brake: brake, gas: gasOn };
  }
  // Demo safety net, run after the traffic moves: if any car box is about to
  // touch the demo car, ease the car to the nearest open x beside it. Attract
  // runs never count a crash.
  function attractEvade(dt) {
    const spec = stageSpec(), absZ = G.position + PLAYER_Z, lim = spec.half - 0.05;
    const at = G.attr, spd = Math.max(G.speed, 1);
    if (!at) return;
    const soon = [];
    for (let i = 0; i < G.cars.length; i++) {
      const c = G.cars[i];
      if (c.chase) continue;
      const dz = c.z - absZ;
      let t;
      if (dz > HIT_Z_FRONT && dz < HIT_Z_BACK) t = 0;
      else if (c.dir < 0) { if (dz < HIT_Z_BACK) continue; t = (dz - HIT_Z_BACK) / (spd + c.speed); }
      else if (dz >= 0) { const cl = spd - c.speed; if (cl <= 1) continue; t = (dz - HIT_Z_BACK) / cl; }
      else { const cl = c.speed - spd; if (cl <= 1) continue; t = (HIT_Z_FRONT - dz) / cl; }
      if (t < 0.45) soon.push(c);
    }
    if (!soon.length) return;
    const halfW = c => c.worldW * spec.half * 0.5 + PLAYER_HIT_HALF;
    let need = false;
    for (let i = 0; i < soon.length; i++) if (Math.abs(G.playerX - soon[i].offset) < halfW(soon[i]) + 0.025) { need = true; break; }
    if (!need) return;
    const sgA = findSegment(absZ), sgB = findSegment(absZ + spd * 0.2 + 600), sgC = findSegment(absZ + 1500);
    const safe = x => {
      if (Math.abs(x) > lim) return false;
      if (goreHit(sgA, x, spec) || goreHit(sgB, x, spec) || goreHit(sgC, x, spec)) return false;
      for (let i = 0; i < soon.length; i++) if (Math.abs(x - soon[i].offset) < halfW(soon[i]) + 0.035) return false;
      return true;
    };
    let best = null, bd = 1e9;
    for (let i = 0; i < soon.length; i++) {
      const c = soon[i], w = halfW(c) + 0.065;
      for (let s = -1; s <= 1; s += 2) {
        const x = clamp(c.offset + s * w, -lim, lim);
        const d = Math.abs(x - G.playerX);
        if (d > 1e-4 && d < bd && safe(x)) { bd = d; best = x; }
      }
    }
    if (best == null) return;
    G.playerX = clamp(G.playerX + clamp(best - G.playerX, -6.5 * dt, 6.5 * dt), -spec.half + 0.02, spec.half - 0.02);
    at.lane = clamp(Math.floor((G.playerX + spec.half) / spec.laneW), laneStart(), laneTop());
  }
  // End the boot intro at once and start the attract demo. sfx adds the menu
  // blip when the player skipped it.
  function endIntro(sfx) {
    if (G.state !== 'intro') return;
    clearKeys();
    if (G.introWait) {
      // First key or tap on a browser that blocks autoplay: unlock sound and
      // let update() start the splash cards from the top with their music.
      audio.ensure();
      return;
    }
    audio.stopSplash();
    G.introT = 0; G.introMusic = false;
    audio.ensure();
    startAttract(false);
    if (sfx) audio.sfxPass();
  }

  function returnToTitle() {
    clearKeys();
    G.practice = null; G.bonus = false; G.route = null; G.routeLog = []; G.siren = 0; G.result = null; G.finishT = 0; G.msg = null;
    G.stageClearT = 0; G.chase = null; G.attr = null;
    audio.stopMusic(); audio.setPaused(false);
    syncPreviewWorld();
    G.state = 'title';
  }

  // ---------------- title menu, car select, route fork ----------------
  function selectCar(i) {
    G.carIndex = ((i % CARS.length) + CARS.length) % CARS.length;
    Art.ensurePaint(G.carIndex, G.colorIndex);
    saveCar(G.carIndex);
  }
  function cycleCar(d) {
    selectCar(G.carIndex + d);
    audio.ensure();
    audio.sfxPass();
  }
  function selectPaint(i) {
    G.colorIndex = ((i % PAINT_COUNT) + PAINT_COUNT) % PAINT_COUNT;
    Art.ensurePaint(G.carIndex, G.colorIndex);
    saveColor(G.colorIndex);
  }
  function cyclePaint(d) {
    selectPaint(G.colorIndex + d);
    audio.ensure();
    audio.sfxPass();
  }
  function toggleSound() {
    audio.ensure();
    SETTINGS.muted = audio.toggleMute();
    saveSettings();
    audio.ensure();
  }
  function cycleDifficulty(d) {
    G.difficulty = mod(G.difficulty + d, DIFFS.length);
    SETTINGS.difficulty = G.difficulty;
    saveSettings();
    audio.ensure(); audio.sfxPass();
  }
  // CAR SELECT opens from the title menu or from STAGE SELECT (C key or the
  // CAR button); ENTER, ESC or a tap outside the panel goes back to the screen
  // it came from.
  let carSelectBack = 'title';
  function openCarSelect(from) {
    audio.ensure();
    audio.sfxPass();
    clearKeys();
    carSelectBack = from === 'practice' ? 'practice' : 'title';
    G.state = 'carselect';
  }
  // STAGE SELECT lists every stage (locked ones can be previewed but not
  // raced). G.pracRow is the stage index over STAGE_DEFS; G.preview holds the
  // stage, era and segment shown in the preview pane, on the title backdrop
  // and in the attract demo.
  function openPractice() {
    audio.ensure(); audio.sfxPass(); clearKeys();
    G.state = 'practice';
    G.pracRow = clamp(G.pracRow | 0, 0, STAGE_DEFS.length - 1);
    G.preview.stage = G.pracRow;
    G.preview.sec = clamp(G.preview.sec | 0, 0, sectionCount(STAGE_DEFS[G.pracRow]) - 1);
    G.selLockT = 0;
    syncPracticeWorld();
  }
  function openOptions() {
    audio.ensure(); audio.sfxPass(); clearKeys();
    G.state = 'options';
    G.optRow = 0;
  }
  function movePractice(d) {
    const n = STAGE_DEFS.length;
    G.pracRow = mod(G.pracRow + d, n);
    G.preview.stage = G.pracRow;
    G.preview.sec = clamp(G.preview.sec | 0, 0, sectionCount(STAGE_DEFS[G.pracRow]) - 1);
    G.selLockT = 0;
    syncPracticeWorld();
    audio.ensure(); audio.sfxPass();
  }
  function cyclePreviewEra(d) {
    G.preview.era = ERAS[mod(eraIndex(G.preview.era) + d, ERAS.length)].id;
    syncPracticeWorld();
    audio.ensure(); audio.sfxPass();
  }
  function cyclePreviewSec(d) {
    const n = sectionCount(STAGE_DEFS[clamp(G.pracRow, 0, STAGE_DEFS.length - 1)]);
    G.preview.sec = mod((G.preview.sec | 0) + d, n);
    syncPracticeWorld();
    audio.ensure(); audio.sfxPass();
  }
  // STAGE SELECT live preview world. The preview pane shows the real game
  // world of the previewed stage, era and section: full skyline, blimps, road,
  // roadside, hazards, traffic and the player's own car. Each section has a
  // loop window that keeps the camera on its best part: the opening straight,
  // a fork split (gore nose and branch) or the finish arch.
  function practiceWindow() {
    const f = G.routeMeta.forks, n = sectionCount(G.stage), sec = G.preview.sec;
    // Fork sections show the split itself: the gantry at the gore nose, the
    // exit bend with the skyline panning out, and the branch road beyond it,
    // so the pan before the road merges back is on show.
    if (sec >= 1 && sec < n - 1) {
      const g = f[sec - 1].goreZ;
      return { z0: Math.max(2000, g - 90 * SEG_LEN), z1: Math.min(G.finishZ - 4 * SEG_LEN, g + 150 * SEG_LEN) };
    }
    // The start and finish sections prefer a time-toll lane of this section, so
    // the preview shows the toll billboard, the lane opening, the pass card and
    // the reader gantry. The second of the three lanes is picked.
    const sc = (G.routeMeta.secs || []).find(s => s.sec === sec);
    if (sc && G.timeGates && G.timeGates.length) {
      const sets = G.timeGates.filter(g => g.z0 > sc.z0 && g.z1 <= sc.z1);
      if (sets.length) {
        const g = sets[Math.min(1, sets.length - 1)];
        const z0 = Math.max(2000, g.z0 - 46 * SEG_LEN), z1 = Math.min(G.finishZ - 4 * SEG_LEN, g.z1 + 22 * SEG_LEN);
        if (z1 - z0 > 70 * SEG_LEN) return { z0: z0, z1: z1 };
      }
    }
    if (sec <= 0) {
      const z0 = 3000;
      const end = f.length ? f[0].goreZ - 34 * SEG_LEN : G.finishZ - 120 * SEG_LEN;
      return { z0: z0, z1: Math.max(z0 + 50 * SEG_LEN, Math.min(end, z0 + 150 * SEG_LEN)) };
    }
    // Finish section: the last stretch into the goal arch.
    return { z0: Math.max(2000, G.finishZ - 112 * SEG_LEN), z1: G.finishZ - 4 * SEG_LEN };
  }
  // Lane for the preview car: near the middle of the player's side, clear of
  // fork gores over the window and clear of hazard patches.
  function practiceLane(z0, z1) {
    const spec = stageSpec(), l0 = laneStart(), l1 = laneTop(), mid = (l0 + l1) / 2;
    const order = [];
    for (let l = l0; l <= l1; l++) order.push(l);
    order.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
    const i0 = Math.max(0, Math.floor(z0 / SEG_LEN)), i1 = Math.min(G.segments.length - 1, Math.ceil(z1 / SEG_LEN));
    const zones = G.zones.filter(zn => zn.z1 + 2500 > z0 && zn.z0 - 2500 < z1);
    for (let oi = 0; oi < order.length; oi++) {
      const l = order[oi], cx = laneCenterX(spec, l);
      let ok = true;
      for (let i = i0; i <= i1 && ok; i += 2) if (goreHit(G.segments[i], cx, spec)) ok = false;
      for (const zn of zones) if (zn.lanes.indexOf(l) >= 0) ok = false;
      if (ok) return l;
    }
    return order[0];
  }
  // Fill the preview road with traffic ahead of the current spot, keeping the
  // preview car's own lane empty over the whole window.
  function practiceFillTraffic() {
    const pv = G.practiceWorld, absZ = G.position + PLAYER_Z;
    G.cars = []; trafficWaves = 0; trafficRng = rng(4242 + G.stageIndex * 131);
    trafficCursor = absZ + 6000;
    spawnTraffic(absZ);
    G.cars = G.cars.filter(c => !(c.lane === pv.lane && c.z > pv.z0 - 2500 && c.z < pv.z1 + 4500));
  }
  function syncPracticeWorld() {
    const p = G.preview, def = STAGE_DEFS[clamp(p.stage | 0, 0, STAGE_DEFS.length - 1)];
    p.stage = clamp(p.stage | 0, 0, STAGE_DEFS.length - 1);
    p.sec = clamp(p.sec | 0, 0, sectionCount(def) - 1);
    loadStage(p.stage, false);
    // Preview the right-hand (or middle) branch at every fork. On two-way
    // stages the oncoming lanes stay oncoming for the whole preview.
    G.plan.choices = def.forks.map(() => 1);
    G.oncomingCut = false;
    rebuildRoute();
    initZones();
    G.eras = [p.era]; G.secIdx = p.sec;
    G.era.cur = p.era; G.era.prev = p.era; G.era.t = 1; G.assets = eraAssets(p.era, def);
    const w = practiceWindow(), spec = stageSpec();
    // When the window shows a time-toll lane the preview car drives the median
    // lane itself; every other window keeps the middle lane of our side.
    const pvGate = (G.timeGates || []).find(g => g.z0 >= w.z0 && g.z1 <= w.z1);
    G.practiceWorld = { z0: w.z0, z1: w.z1, lane: practiceLane(w.z0, w.z1), x: pvGate ? pvGate.laneX : null };
    G.speed = 4600; G.position = Math.max(0, Math.round(w.z0 - PLAYER_Z)); G.bgOffset = 0;
    G.playerX = G.practiceWorld.x != null ? G.practiceWorld.x : laneCenterX(spec, G.practiceWorld.lane); G.steerVis = 0;
    G.camHy = 0; G.camRoll = 0; G.turboCharge = 0; G.turboPrime = 0; G.turboActive = false; G.crash = 0; G.grace = 0; G.coneSlow = 0; G.flyCones = [];
    const sg = findSegment(G.position + PLAYER_Z);
    G.sky.prev = G.sky.cur = (sg && sg.view) || 0; G.sky.t = 1;
    G.skyPan = (sg && sg.skyPan) || 0;
    practiceFillTraffic();
  }
  function updatePracticeWorld(dt) {
    const pv = G.practiceWorld;
    if (!pv) return;
    const spec = stageSpec();
    G.speed = 4600;
    if (G.position + PLAYER_Z >= pv.z1) {
      // Loop the preview run: snap the skyline for the new spot and refill the
      // traffic ahead.
      G.position = Math.max(0, Math.round(pv.z0 - PLAYER_Z));
      const sg = findSegment(G.position + PLAYER_Z);
      G.sky.prev = G.sky.cur = (sg && sg.view) || 0; G.sky.t = 1;
      practiceFillTraffic();
    } else G.position += G.speed * dt;
    G.playerX = (pv.x != null ? pv.x : laneCenterX(spec, pv.lane)) + Math.sin(G.timeElapsed * 0.5) * 0.09;
    const seg = findSegment(G.position + PLAYER_Z);
    G.bgOffset += stageCurve(seg) * (G.speed / MAX_SPEED) * dt * 78;
    updateSky(dt);
  }
  // Try to race the stage under the cursor. Locked stages only flash a note.
  function practiceConfirm() {
    const i = clamp(G.pracRow, 0, STAGE_DEFS.length - 1);
    G.preview.stage = i;
    audio.ensure();
    if (unlockedStages.indexOf(i) < 0) { G.selLockT = 1.8; audio.sfxWarn(); return; }
    audio.sfxPass();
    startFromPicker(i);
  }
  // Leave STAGE SELECT: the title backdrop then shows the previewed world.
  function practiceLeave() {
    G.preview.stage = clamp(G.pracRow, 0, STAGE_DEFS.length - 1);
    G.practiceWorld = null;
    audio.ensure(); audio.sfxPass();
    syncPreviewWorld();
    G.state = 'title';
  }

  // ---------------- STAGE MAP: Esri basemap, live weather, route analytics ----------------
  // Real-world setting of each stage. It is used ONLY for the live basemap
  // tiles and the live weather lookup; the race route is fictional (drawn as a
  // schematic overlay on top of the basemap).
  const STAGE_PLACES = [
    { name: 'MIAMI', lat: 25.76, lon: -80.19 },
    { name: 'BIG SUR', lat: 36.27, lon: -121.81 },
    { name: 'SEATTLE', lat: 47.61, lon: -122.33 },
    { name: 'BOSTON', lat: 42.36, lon: -71.06 },
    { name: 'SEDONA', lat: 34.87, lon: -111.76 },
    { name: 'SAN FRANCISCO', lat: 37.77, lon: -122.42 },
    { name: 'GOLD COUNTRY', lat: 38.02, lon: -120.62 },
    { name: 'TAMPA', lat: 27.95, lon: -82.46 }
  ];
  const MAP_X = 8, MAP_Y = 26, MAP_W = 304, MAP_H = 140, MAP_TW = 128;
  const MAP_ARCGIS = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/';

  // Route analytics: a local record only (localStorage, never sent anywhere) of
  // runs, crashes, near misses and time-toll crossings per stage, binned over
  // 96 buckets of the stage length. STAGE MAP marks the busiest buckets.
  const AN_BUCKETS = 96;
  function loadAnalytics() {
    try {
      const o = JSON.parse(localStorage.getItem('overdrive2019.analytics') || 'null');
      if (o && typeof o === 'object' && o.stages && typeof o.stages === 'object') return o;
    } catch (e) { /* storage can be off */ }
    return { stages: {} };
  }
  let analytics = loadAnalytics();
  function saveAnalytics() { try { localStorage.setItem('overdrive2019.analytics', JSON.stringify(analytics)); } catch (e) { /* ignore */ } }
  function anStage(idx) {
    const k = String(idx | 0);
    let st = analytics.stages[k];
    if (!st || typeof st !== 'object') st = analytics.stages[k] = { runs: 0, crashes: 0, nearMisses: 0, tolls: 0, hot: [] };
    if (!Array.isArray(st.hot) || st.hot.length !== AN_BUCKETS) {
      const hot = [];
      for (let i = 0; i < AN_BUCKETS; i++) hot.push({ c: 0, n: 0, t: 0 });
      st.hot = hot;
    }
    return st;
  }
  function anHot(kind, z) {
    // Attract-mode demo driving never counts: only the player's own runs.
    if (G.attr || G.state === 'attract' || G.stageIndex == null || !G.routeMeta || !(G.finishZ > 0)) return;
    const b = clamp(Math.floor(z / G.finishZ * AN_BUCKETS), 0, AN_BUCKETS - 1);
    const st = anStage(G.stageIndex);
    if (kind === 'c') st.crashes++; else if (kind === 'n') st.nearMisses++; else st.tolls++;
    st.hot[b][kind]++;
    G.anDirty = true;
  }
  function anFlush() { if (G.anDirty) { G.anDirty = false; saveAnalytics(); } }
  function anRun() {
    if (G.attr || G.state === 'attract' || G.stageIndex == null) return;
    anStage(G.stageIndex).runs++;
    G.anDirty = true; anFlush();
  }

  // Live weather from Open-Meteo (free, no key) for the stage's setting. A
  // fresh reading (45 min) sends rollWeather to the matching sky when the
  // stage's own weather pool can show it; otherwise the stage pool decides.
  function loadSavedLiveWeather() {
    try {
      const o = JSON.parse(localStorage.getItem('overdrive2019.livewx') || 'null');
      if (o && typeof o === 'object' && o.stage >= 0 && o.stage < STAGE_DEFS.length && o.wx) return o;
    } catch (e) { /* ignore */ }
    return null;
  }
  function liveWeatherFor(idx) {
    const lw = G.liveWeather;
    if (!lw || lw.stage !== idx) return null;
    if (Date.now() - (lw.ts || 0) > 45 * 60 * 1000) return null;
    return lw;
  }
  function wmoToWx(code) {
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 67) return 'rain';
    if (code >= 71 && code <= 77) return 'snow';
    if (code >= 80 && code <= 82) return 'rain';
    if (code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'storm';
    return 'clear';
  }
  function wmoText(code) {
    if (code === 0) return 'CLEAR SKY'; if (code <= 2) return 'PARTLY CLOUDY'; if (code === 3) return 'OVERCAST';
    if (code <= 48) return 'FOG'; if (code <= 57) return 'DRIZZLE'; if (code <= 67) return 'RAIN';
    if (code <= 77) return 'SNOW'; if (code <= 82) return 'SHOWERS'; if (code <= 86) return 'SNOW SHOWERS';
    if (code <= 99) return 'THUNDERSTORM'; return 'MIXED';
  }
  function fetchLiveWeather(idx, m) {
    const pl = STAGE_PLACES[idx];
    const done = res => {
      if (G.map !== m) return;
      if (!res) { m.weather = { state: 'offline', place: pl.name }; return; }
      const wx = wmoToWx(res.code);
      m.weather = { state: 'ok', place: pl.name, temp: res.temp, wind: res.wind, code: res.code, wx: wx, text: wmoText(res.code) };
      G.liveWeather = { stage: idx, wx: wx, code: res.code, temp: res.temp, place: pl.name, ts: Date.now() };
      try { localStorage.setItem('overdrive2019.livewx', JSON.stringify(G.liveWeather)); } catch (e) { /* ignore */ }
    };
    try {
      if (!window.fetch) { done(null); return; }
      const ctl = window.AbortController ? new AbortController() : null;
      const timer = setTimeout(() => { if (ctl) { try { ctl.abort(); } catch (e) { /* ignore */ } } done(null); }, 7000);
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + pl.lat + '&longitude=' + pl.lon + '&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto';
      fetch(url, ctl ? { signal: ctl.signal } : undefined).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(j => {
        clearTimeout(timer);
        const c = j && j.current;
        if (!c || c.temperature_2m == null) throw new Error('no data');
        done({ temp: Math.round(c.temperature_2m), wind: Math.round(c.wind_speed_10m == null ? 0 : c.wind_speed_10m), code: c.weather_code | 0 });
      }).catch(() => { clearTimeout(timer); done(null); });
    } catch (e) { done(null); }
  }

  // Esri ArcGIS World Street Map tiles (public basemap, no key) around the
  // stage's real-world setting. Tiles sit behind the schematic route overlay.
  // With no network, or when any tile fails, the built-in pixel map is shown.
  function lonToTilePx(lon, z) { return (lon + 180) / 360 * 256 * Math.pow(2, z); }
  function latToTilePx(lat, z) { const s = Math.sin(clamp(lat, -85, 85) * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, z); }
  function mapTiles(idx) {
    const pl = STAGE_PLACES[idx], z = 12;
    const cx = lonToTilePx(pl.lon, z), cy = latToTilePx(pl.lat, z);
    // each 256 px tile is drawn at MAP_TW (128), so the viewport covers
    // 2 * MAP_W by 2 * MAP_H standard tile pixels around the centre
    const tx0 = Math.floor((cx - MAP_W) / 256), tx1 = Math.floor((cx + MAP_W) / 256);
    const ty0 = Math.floor((cy - MAP_H) / 256), ty1 = Math.floor((cy + MAP_H) / 256);
    const tiles = { state: 'loading', t0: Date.now(), list: [] };
    const total = (tx1 - tx0 + 1) * (ty1 - ty0 + 1);
    let ok = 0, fail = 0;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const img = new Image();
      const rec = { img: img, dx: Math.round((tx * 256 - cx) / 2 + MAP_W / 2), dy: Math.round((ty * 256 - cy) / 2 + MAP_H / 2), done: false };
      img.onload = () => { rec.done = true; ok++; if (ok + fail === total) tiles.state = fail ? 'off' : 'ok'; };
      img.onerror = () => { fail++; if (ok + fail === total) tiles.state = fail ? 'off' : 'ok'; };
      img.src = MAP_ARCGIS + z + '/' + ty + '/' + tx;
      tiles.list.push(rec);
    }
    return tiles;
  }
  // Built-in pixel basemap (original art) for offline use and while tiles load.
  function buildMapFallback(idx) {
    const def = STAGE_DEFS[idx], pal = def.palette;
    const cv = document.createElement('canvas'); cv.width = MAP_W; cv.height = MAP_H;
    const c = cv.getContext('2d');
    const r = rng(4242 + idx * 97);
    const rect2 = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    rect2(0, 0, MAP_W, MAP_H, '#15242e');
    // city blocks
    const bcols = ['#1d3340', '#223b47', '#1a2e3a', '#26424c'];
    for (let gy = 0; gy < 9; gy++) for (let gx = 0; gx < 20; gx++) {
      if (r() < 0.3) continue;
      const x = gx * 16 + 2 + (gy % 2), y = gy * 16 + 2 + Math.floor(r() * 2);
      rect2(x, y, 11, 10, bcols[Math.floor(r() * 4)]);
      rect2(x + 2, y + 2, 7, 6, 'rgba(0,0,0,0.22)');
    }
    // street grid and an avenue
    rect2(0, 0, MAP_W, MAP_H, 'rgba(0,0,0,0)');
    for (let x = 0; x < MAP_W; x += 64) { rect2(x, 0, 3, MAP_H, '#3a5262'); rect2(x + 1, 0, 1, MAP_H, '#54748a'); }
    for (let y = 10; y < MAP_H; y += 48) { rect2(0, y, MAP_W, 3, '#3a5262'); rect2(0, y + 1, MAP_W, 1, '#54748a'); }
    for (let k = 0; k < MAP_W; k++) { const yy = Math.round(8 + k * 0.27); if (yy < MAP_H - 3) { rect2(k, yy, 1, 3, '#466174'); rect2(k, yy + 1, 1, 1, '#6f8ea0'); } }
    // water: a bay on the coast side for coast stages, a river otherwise
    if (def.coast) {
      const top = def.coast.side > 0 ? MAP_H - 36 : 6;
      for (let x = 0; x < MAP_W; x++) {
        const wob = Math.round(Math.sin(x * 0.05 + idx) * 5 + Math.sin(x * 0.013 + 1.3) * 4);
        const y0 = top + wob;
        rect2(x, y0, 1, MAP_H - y0, pal.waterDark);
        rect2(x, y0 - 3, 1, 3, def.coast.sandDark); rect2(x, y0 - 1, 1, 1, def.coast.foam);
        rect2(x, y0 + 2, 1, 1, pal.water);
      }
    } else {
      for (let x = 0; x < MAP_W; x++) {
        const y0 = Math.round(64 + Math.sin(x * 0.028 + idx * 1.7) * 16 + Math.sin(x * 0.09) * 4);
        rect2(x, y0, 1, 9, pal.waterDark); rect2(x, y0 + 1, 1, 3, pal.water); rect2(x, y0 + 4, 1, 1, '#9ad0dc');
      }
    }
    // soft vignette at the edges
    for (let k = 0; k < 10; k++) {
      c.fillStyle = 'rgba(4,9,14,' + (0.045 * (10 - k)).toFixed(3) + ')'; c.fillRect(k, k, MAP_W - k * 2, 1); c.fillRect(k, MAP_H - 1 - k, MAP_W - k * 2, 1);
      c.fillRect(k, k, 1, MAP_H - k * 2); c.fillRect(MAP_W - 1 - k, k, 1, MAP_H - k * 2);
    }
    return cv;
  }
  // Build the STAGE MAP model from the previewed world: same route, gates,
  // forks, overpasses, passing lanes and crossings the race uses, folded into
  // a left-to-right schematic strip. The lateral shape comes from the road's
  // own curve (heading and offset integrated along the route, normalised).
  function buildMap(keep) {
    const idx = clamp(G.pracRow, 0, STAGE_DEFS.length - 1);
    const old = keep && G.map && G.map.idx === idx ? G.map : null;
    const segs = G.segments, N = segs.length, span = Math.max(1, G.finishZ);
    const lat = new Float64Array(N + 1);
    let hd = 0, off = 0, lo = 1e9, hi = -1e9;
    for (let i = 0; i < N; i++) {
      lat[i] = off; if (off < lo) lo = off; if (off > hi) hi = off;
      hd += (segs[i].curve || 0); off += hd;
    }
    lat[N] = off;
    // Remove the straight start-to-finish drift so the bends show as bends
    // around the centre line instead of one long diagonal.
    const drift = lat[N] - lat[0];
    lo = 1e9; hi = -1e9;
    for (let i = 0; i <= N; i++) { const v = lat[i] - lat[0] - drift * (i / N); lat[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
    const mid = (lo + hi) / 2, mag = Math.max(1e-6, Math.max(hi - mid, mid - lo));
    const pts = new Float32Array((N + 1) * 2);
    const x0 = MAP_X + 7, xw = MAP_W - 14, yc = MAP_Y + MAP_H / 2;
    for (let i = 0; i <= N; i++) {
      pts[i * 2] = x0 + clamp(i * SEG_LEN / span, 0, 1) * xw;
      pts[i * 2 + 1] = yc + ((lat[i] - mid) / mag) * 17;
    }
    // fork corridors: the driven branch is the main route; the others fan out
    // up (left exits) or down (right exits) from the gore point
    const forks = [];
    for (const f of (G.routeMeta.forks || [])) {
      const chosen = G.plan.choices[f.index] >= 0 ? G.plan.choices[f.index] : 0;
      const gi = clamp(Math.round(f.goreZ / SEG_LEN), 0, N);
      const alts = [];
      for (let ci = 0; ci < f.geom.corridors.length; ci++) {
        if (ci === chosen) continue;
        alts.push({ dy: (ci - chosen) * 11, dx: 24, name: f.names[ci], head: ci < chosen ? '<' : '>' });
      }
      forks.push({ x: pts[gi * 2], y: pts[gi * 2 + 1], chosen: chosen, name: f.names[chosen], arity: f.arity, alts: alts });
    }
    const marks = { over: [], xing: [], wide: [], gate: [], cp: [], ramps: [] };
    if (G.dyn) {
      for (const o of G.dyn.over) if (o.z < span) marks.over.push(o.z);
      for (const w of G.dyn.wide) if (w.z0 < span) marks.wide.push([w.z0, Math.min(w.z1, span)]);
      for (const x of G.dyn.xing) if (x.z < span) marks.xing.push(x.z);
      for (const q of G.dyn.ramps) if (!q.fixed && q.z < span) marks.ramps.push({ z: q.z, exit: q.exit, side: q.side });
    }
    for (const g of (G.timeGates || [])) if (g.z < span) marks.gate.push([g.z0, Math.min(g.z1, span), g.z, g.kind]);
    for (const cp of (G.checkpoints || [])) if (cp.z < span) marks.cp.push(cp.z);
    const hot = [];
    const st = anStage(idx);
    for (let i = 0; i < AN_BUCKETS; i++) { const q = st.hot[i]; if (q.c + q.n + q.t > 0) hot.push({ i: i, c: q.c, n: q.n, t: q.t }); }
    G.map = {
      idx: idx, N: N, span: span, pts: pts, forks: forks, marks: marks, hot: hot, an: st,
      fallback: old ? old.fallback : buildMapFallback(idx),
      tiles: old ? old.tiles : mapTiles(idx),
      weather: old ? old.weather : { state: 'loading', place: STAGE_PLACES[idx].name }, wT0: Date.now()
    };
    if (!old) fetchLiveWeather(idx, G.map);
  }
  function openMap() {
    anFlush();
    audio.ensure(); audio.sfxPass(); clearKeys();
    G.state = 'map';
    G.map = null;
    buildMap();
  }
  function mapMoveStage(d) {
    G.pracRow = mod(G.pracRow + d, STAGE_DEFS.length);
    G.preview.stage = G.pracRow;
    G.preview.sec = clamp(G.preview.sec | 0, 0, sectionCount(STAGE_DEFS[G.pracRow]) - 1);
    G.selLockT = 0;
    syncPracticeWorld();
    buildMap();
    audio.ensure(); audio.sfxPass();
  }
  function mapSection(d) { cyclePreviewSec(d); buildMap(true); }
  function mapClick(x, y) {
    audio.ensure();
    if (x >= MAP_X && x < MAP_X + MAP_W && y >= MAP_Y && y < MAP_Y + MAP_H) { audio.sfxPass(); mapSection(x < MAP_X + MAP_W / 2 ? -1 : 1); return; }
    audio.sfxPass();
    G.state = 'practice';
  }
  function drawMap() {
    const m = G.map;
    if (!m) return;
    const idx = m.idx, def = STAGE_DEFS[idx], pl = STAGE_PLACES[idx], t = G.timeElapsed, blink = Math.floor(t * 2.6) % 2 === 0;
    ctx.fillStyle = '#070f16'; ctx.fillRect(0, 0, W, 224);
    ctx.fillStyle = 'rgba(120,170,200,0.04)';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 8, 180);
    const rows = ['#fffbe0', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c', '#d8553a', '#b84434'];
    Art.drawBigText(ctx, 'STAGE MAP', 8, 3, 2, rows, 'left', 2, '#2f1c14');
    Art.drawText(ctx, def.name, 312, 4, 1, '#fff6dc', 'right', { shadow: '#0d1820' });
    Art.drawText(ctx, pl.name, 312, 14, 1, def.accent, 'right', { shadow: '#0d1820' });
    ctx.fillStyle = def.accent; ctx.fillRect(8, 23, 304, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(8, 24, 304, 1);

    // ---- viewport: Esri World Street Map tiles, or the built-in pixel map ----
    const tiles = m.tiles;
    if (tiles && tiles.state === 'loading' && Date.now() - tiles.t0 > 9000) tiles.state = 'off';
    const live = !!(tiles && tiles.state === 'ok');
    ctx.save();
    ctx.beginPath(); ctx.rect(MAP_X, MAP_Y, MAP_W, MAP_H); ctx.clip();
    ctx.fillStyle = '#0c1a24'; ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
    if (live) { for (const q of tiles.list) if (q.done) ctx.drawImage(q.img, MAP_X + q.dx, MAP_Y + q.dy, MAP_TW, MAP_TW); }
    else ctx.drawImage(m.fallback, MAP_X, MAP_Y);
    ctx.fillStyle = live ? 'rgba(6,14,22,0.36)' : 'rgba(6,14,22,0.08)';
    ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);

    const pts = m.pts, N = m.N, span = m.span;
    const iMax = Math.min(N, Math.floor(span / SEG_LEN));
    const ptAt = z => { const i = clamp(Math.round(z / SEG_LEN), 0, N); return [pts[i * 2], pts[i * 2 + 1]]; };
    const step = Math.max(1, Math.round(iMax / 300));
    // fork branches that the plan does NOT take (dim green), fanning out from the gore
    for (const f of m.forks) {
      for (const a of f.alts) {
        const x1 = clamp(f.x + a.dx, MAP_X + 26, MAP_X + MAP_W - 26), y1 = clamp(f.y + a.dy, MAP_Y + 8, MAP_Y + MAP_H - 8);
        ctx.strokeStyle = '#071018'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(f.x + 10, f.y + a.dy * 0.25, x1, y1); ctx.stroke();
        ctx.strokeStyle = '#4f9a82'; ctx.lineWidth = 2; ctx.stroke();
        a.px = x1; a.py = y1;
      }
    }
    // Cross streets under the motorway: each overpass is drawn as a short cross
    // road passing under the route deck (the route is drawn on top, with
    // bridge parapet ticks). No gate or barrier block sits across the route.
    const dirAt = z => {
      const a = ptAt(Math.max(0, z - 8 * SEG_LEN)), b = ptAt(Math.min(span, z + 8 * SEG_LEN));
      let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1;
      return [tx / tl, ty / tl];
    };
    const crossRoad = (x, y, nx, ny, half) => {
      const ax = x - nx * half, ay = y - ny * half, bx = x + nx * half, by = y + ny * half;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#071018'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#737d89'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = '#c8d2d8'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#3e6e48';
      for (const e of [-1, 1]) ctx.fillRect(Math.round(x + nx * half * e) - 1, Math.round(y + ny * half * e) - 1, 3, 3);
    };
    const overDraw = [];
    let lastOverX = -99, lastOverY = -99;
    for (const z of m.marks.over) {
      const p = ptAt(z), x = Math.round(p[0]), y = Math.round(p[1]);
      if (x - lastOverX < 10 && Math.abs(y - lastOverY) < 4) continue;
      lastOverX = x; lastOverY = y;
      const d = dirAt(z);
      // a short cross street at a slight skew, so it reads as a road and not a gate
      const skew = 0.34, nx = -d[1] * 0.94 + d[0] * skew, ny = d[0] * 0.94 + d[1] * skew;
      crossRoad(x, y, nx, ny, 11);
      overDraw.push({ x: x, y: y, dx: d[0], dy: d[1], nx: nx, ny: ny });
    }
    // Exit and entrance ramps: short slip roads peeling off or joining the
    // route, each with a tiny white gore tick at the split.
    let lastRampX = -99, lastRampY = -99;
    for (const rp of m.marks.ramps) {
      const p = ptAt(rp.z), x = p[0], y = p[1], dir = rp.side < 0 ? -1 : 1;
      if (x - lastRampX < 12 && Math.abs(y - lastRampY) < 4) continue;
      lastRampX = x; lastRampY = y;
      const b = rp.exit ? 1 : -1;
      ctx.lineCap = 'round';
      const path = () => { ctx.beginPath(); ctx.moveTo(x - b * 3, y); ctx.quadraticCurveTo(x + b * 7, y + dir * 1.5, x + b * 11, y + dir * 12); };
      path(); ctx.strokeStyle = '#071018'; ctx.lineWidth = 4; ctx.stroke();
      path(); ctx.strokeStyle = '#767f88'; ctx.lineWidth = 2.2; ctx.stroke();
      path(); ctx.strokeStyle = '#c8d2d8'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#f2ecd8'; ctx.fillRect(Math.round(x + b * 2), Math.round(y + dir * 3), 2, 2);
    }
    // driven route: accent casing, dark deck, dashed centre line
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const route = () => {
      ctx.beginPath();
      for (let i = 0; i <= iMax; i += step) { const x = pts[i * 2], y = pts[i * 2 + 1]; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.lineTo(pts[iMax * 2], pts[iMax * 2 + 1]);
    };
    route(); ctx.strokeStyle = def.accent; ctx.lineWidth = 5; ctx.stroke();
    route(); ctx.strokeStyle = '#0d1820'; ctx.lineWidth = 3; ctx.stroke();
    route(); ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]);
    // bridge parapets: two short pale rails on both sides of the route deck at
    // each overpass, so the crossing reads as a flyover from above
    ctx.lineCap = 'butt'; ctx.strokeStyle = '#eaf2f5'; ctx.lineWidth = 1;
    for (const o of overDraw) {
      for (const sd of [-1, 1]) {
        const ox = o.x + o.nx * 3.9 * sd, oy = o.y + o.ny * 3.9 * sd;
        ctx.beginPath(); ctx.moveTo(ox - o.dx * 4, oy - o.dy * 4); ctx.lineTo(ox + o.dx * 4, oy + o.dy * 4); ctx.stroke();
      }
    }
    // passing lanes: green band below the route
    ctx.strokeStyle = '#6fe08a'; ctx.lineWidth = 2;
    for (const w of m.marks.wide) {
      ctx.beginPath();
      let p = ptAt(w[0]); ctx.moveTo(p[0], p[1] + 4);
      for (let z = w[0] + 6 * SEG_LEN; z < w[1]; z += 6 * SEG_LEN) { p = ptAt(z); ctx.lineTo(p[0], p[1] + 4); }
      p = ptAt(w[1]); ctx.lineTo(p[0], p[1] + 4); ctx.stroke();
    }
    // time-toll lanes: colour band above the route and a gate square at the reader
    const GCOL = { past: '#ffb46a', present: '#ffd36a', future: '#7fe8d8' };
    for (const g of m.marks.gate) {
      const col = GCOL[g[3]] || '#7fe8d8';
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath();
      let p = ptAt(g[0]); ctx.moveTo(p[0], p[1] - 4);
      for (let z = g[0] + 8 * SEG_LEN; z < g[1]; z += 8 * SEG_LEN) { p = ptAt(z); ctx.lineTo(p[0], p[1] - 4); }
      p = ptAt(g[1]); ctx.lineTo(p[0], p[1] - 4); ctx.stroke();
      const pg = ptAt(g[2]), gx = Math.round(pg[0]), gy = Math.round(pg[1]);
      ctx.fillStyle = '#071018'; ctx.fillRect(gx - 3, gy - 8, 7, 7);
      ctx.fillStyle = col; ctx.fillRect(gx - 2, gy - 7, 5, 5);
      ctx.fillStyle = '#071018'; ctx.fillRect(gx - 1, gy - 6, 3, 3);
      ctx.fillStyle = col; ctx.fillRect(gx - 1, gy - 5, 1, 1);
    }
    // checkpoints: white ticks on the route
    for (const z of m.marks.cp) {
      const p = ptAt(z), x = Math.round(p[0]), y = Math.round(p[1]);
      ctx.fillStyle = '#071018'; ctx.fillRect(x - 2, y - 3, 5, 7);
      ctx.fillStyle = '#fff6dc'; ctx.fillRect(x - 1, y - 2, 3, 5);
      ctx.fillStyle = '#071018'; ctx.fillRect(x, y - 1, 1, 3);
    }
    // local hot spots from this device's runs: crashes red, near misses amber, tolls teal
    for (const q of m.hot) {
      const z = (q.i + 0.5) / AN_BUCKETS * span, p = ptAt(z), x = Math.round(p[0]), y = Math.round(p[1]) - 10 - (q.i % 2) * 4;
      if (q.c) { ctx.fillStyle = '#071018'; ctx.fillRect(x - 3, y - 3, 7, 7); ctx.fillStyle = '#ff5a4a'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = '#ffd0c0'; ctx.fillRect(x - 1, y - 1, 2, 2); }
      else if (q.n) { ctx.fillStyle = '#071018'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = '#ffa64a'; ctx.fillRect(x - 1, y - 1, 3, 3); }
      else { ctx.fillStyle = '#071018'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillStyle = '#7fe8d8'; ctx.fillRect(x - 1, y - 1, 3, 3); }
    }
    // fork corridor names: driven branch at the gore, other branches at their ends
    for (const f of m.forks) {
      const fx = Math.round(f.x), fy = Math.round(f.y);
      ctx.fillStyle = '#071018'; ctx.fillRect(fx - 2, fy - 2, 5, 5);
      ctx.fillStyle = '#ffd36a'; ctx.fillRect(fx - 1, fy - 1, 3, 3);
      const nw = Art.microWidth(f.name, 1);
      const nx = clamp(fx - Math.round(nw / 2), MAP_X + 2, MAP_X + MAP_W - nw - 2);
      ctx.fillStyle = 'rgba(4,10,16,0.72)'; ctx.fillRect(nx - 2, fy - 12, nw + 4, 8);
      Art.microText(ctx, f.name, nx, fy - 10, 1, '#fff0c0', 'left');
      for (const a of f.alts) {
        if (a.px == null) continue;
        const lbl = a.head + ' ' + a.name, lw = Art.microWidth(lbl, 1);
        const lx = (a.px + 4 + lw < MAP_X + MAP_W - 2) ? a.px + 4 : a.px - 4 - lw;
        const ly = clamp(a.py - 2, MAP_Y + 2, MAP_Y + MAP_H - 8);
        ctx.fillStyle = '#4f9a82'; ctx.fillRect(Math.round(a.px) - 1, Math.round(a.py) - 1, 3, 3);
        ctx.fillStyle = 'rgba(4,10,16,0.72)'; ctx.fillRect(Math.round(lx) - 2, Math.round(ly) - 1, lw + 4, 7);
        Art.microText(ctx, lbl, Math.round(lx), Math.round(ly), 1, '#9fd6c0', 'left');
      }
    }
    // start and finish
    { const p0 = ptAt(0); ctx.fillStyle = '#071018'; ctx.fillRect(Math.round(p0[0]) - 3, Math.round(p0[1]) - 3, 7, 7); ctx.fillStyle = '#8fe08a'; ctx.fillRect(Math.round(p0[0]) - 2, Math.round(p0[1]) - 2, 5, 5); }
    { const pf = ptAt(span), fx = Math.round(pf[0]) - 4, fy = Math.round(pf[1]) - 5; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { ctx.fillStyle = (a + b) % 2 ? '#10161c' : '#fff6dc'; ctx.fillRect(fx + a * 2, fy + b * 2, 2, 2); } }
    // status chip (top left) and compass (top right)
    const chip = live ? 'ARCGIS WORLD STREET MAP' : (tiles && tiles.state === 'loading' ? 'LOADING ARCGIS TILES...' : 'OFFLINE PIXEL MAP');
    const cw = Art.microWidth(chip, 1) + 8;
    ctx.fillStyle = 'rgba(4,10,16,0.84)'; ctx.fillRect(MAP_X + 2, MAP_Y + 2, cw, 9);
    ctx.fillStyle = live ? '#7fe8d8' : '#ffd36a'; ctx.fillRect(MAP_X + 2, MAP_Y + 2, 2, 9);
    Art.microText(ctx, chip, MAP_X + 7, MAP_Y + 4, 1, '#e8f2f6', 'left');
    ctx.fillStyle = 'rgba(4,10,16,0.84)'; ctx.fillRect(MAP_X + MAP_W - 13, MAP_Y + 2, 11, 17);
    Art.microText(ctx, 'N', MAP_X + MAP_W - 8, MAP_Y + 3, 1, '#fff6dc', 'center');
    ctx.fillStyle = '#ff8a6a'; ctx.fillRect(MAP_X + MAP_W - 8, MAP_Y + 10, 1, 1); ctx.fillRect(MAP_X + MAP_W - 9, MAP_Y + 11, 3, 1); ctx.fillRect(MAP_X + MAP_W - 8, MAP_Y + 12, 1, 4);
    ctx.restore();

    // legend strip between the map and the dashboard
    Art.microText(ctx, 'SCHEMATIC ROUTE - NOT A REAL ROAD', MAP_X, MAP_Y + MAP_H + 3, 1, '#8fa8b8', 'left');
    Art.microText(ctx, live ? 'BASEMAP (C) ESRI' : 'ORIGINAL PIXEL MAP', MAP_X + MAP_W, MAP_Y + MAP_H + 3, 1, live ? '#9fd0c8' : '#ffd36a', 'right');

    // ---- dashboard console: live weather (left) and local route data (right) ----
    dashBase();
    uiBox(8, 183, 150, 33, { cut: 3, line: '#2c4a5e', fill: 'rgba(8,18,28,0.92)' });
    uiBox(162, 183, 150, 33, { cut: 3, line: '#2c4a5e', fill: 'rgba(8,18,28,0.92)' });
    const w = m.weather, wst = (w && w.state === 'loading' && Date.now() - m.wT0 > 9000) ? 'offline' : (w ? w.state : 'offline');
    const pool = (def.world && def.world.weather) || ['clear'];
    Art.microText(ctx, 'LIVE WEATHER', 13, 186, 1, '#9fd0c8', 'left');
    Art.microText(ctx, pl.name, 153, 186, 1, def.accent, 'right');
    if (wst === 'ok') {
      Art.drawText(ctx, w.temp + 'C', 13, 193, 1, '#fff6dc', 'left', { shadow: '#0d1820' });
      Art.microText(ctx, 'WIND ' + w.wind + ' KM/H', 44, 195, 1, '#c8d8e0', 'left');
      Art.fitText(ctx, w.text, 13, 205, 140, '#ffe9a8', 'left', { maxH: 5 });
      const match = pool.some(q => (Array.isArray(q) ? q.indexOf(w.wx) >= 0 : q === w.wx));
      Art.microText(ctx, 'GAME SKY: ' + (WEATHER_NAMES[w.wx] || w.wx) + (match ? ' LIVE' : ' POOL'), 153, 203, 1, match ? '#8fe08a' : '#ffd36a', 'right');
    } else if (wst === 'loading') {
      Art.microText(ctx, blink ? 'FETCHING OPEN-METEO...' : 'FETCHING OPEN-METEO', 13, 195, 1, '#e8f2f6', 'left');
      Art.microText(ctx, 'NO KEY NEEDED - FALLS BACK OFFLINE', 13, 204, 1, '#8fa8b8', 'left');
    } else {
      Art.microText(ctx, 'OFFLINE - STAGE POOL USED', 13, 195, 1, '#ffd36a', 'left');
      Art.microText(ctx, 'STAGE SKY POOL: ' + pool.length + ' SKIES', 13, 204, 1, '#8fa8b8', 'left');
    }
    const A = m.an || anStage(idx);
    Art.microText(ctx, 'ROUTE DATA - THIS DEVICE', 167, 186, 1, '#9fd0c8', 'left');
    Art.microText(ctx, 'RUNS ' + A.runs + '  CRASH ' + A.crashes + '  NEAR ' + A.nearMisses, 167, 195, 1, '#e8f2f6', 'left');
    Art.microText(ctx, 'TIME TOLLS ' + A.tolls + '  HOT SPOTS ' + m.hot.length, 167, 203, 1, '#e8f2f6', 'left');
    const hc = m.hot.filter(q => q.c).length, hn = m.hot.filter(q => !q.c && q.n).length, ht = m.hot.filter(q => !q.c && !q.n).length;
    ctx.fillStyle = '#ff5a4a'; ctx.fillRect(167, 211, 3, 3); Art.microText(ctx, String(hc), 172, 210, 1, '#ffb0a0', 'left');
    ctx.fillStyle = '#ffa64a'; ctx.fillRect(187, 211, 3, 3); Art.microText(ctx, String(hn), 192, 210, 1, '#ffd0a0', 'left');
    ctx.fillStyle = '#7fe8d8'; ctx.fillRect(207, 211, 3, 3); Art.microText(ctx, String(ht), 212, 210, 1, '#b0f0e8', 'left');
    Art.microText(ctx, 'UP/DOWN: STAGE   LEFT/RIGHT: SECTION   ENTER: RACE   M/ESC: BACK', 160, 218, 1, blink ? '#fff0c0' : '#c9d8de', 'center');
  }
  function moveOption(d) {
    G.optRow = mod(G.optRow + d, 7);
    audio.ensure(); audio.sfxPass();
  }
  function applyOptions() {
    audio.setVolumes(SETTINGS.music / 10, SETTINGS.sfx / 10);
    if (document.body) document.body.classList.toggle('tc-manual', !!SETTINGS.gearbox);
  }
  function adjustOption(dir) {
    const row = G.optRow;
    if (row === 0) SETTINGS.music = clamp(SETTINGS.music + dir, 0, 10);
    else if (row === 1) SETTINGS.sfx = clamp(SETTINGS.sfx + dir, 0, 10);
    else if (row === 2) SETTINGS.shake = SETTINGS.shake ? 0 : 1;
    else if (row === 3) SETTINGS.flash = SETTINGS.flash ? 0 : 1;
    else if (row === 4) SETTINGS.gearbox = SETTINGS.gearbox ? 0 : 1;
    else if (row === 5) SETTINGS.radio = mod((SETTINGS.radio | 0) + dir, radioMax() + 1);
    else { audio.ensure(); audio.sfxPass(); return; }
    applyOptions(); saveSettings(); audio.ensure(); audio.sfxPass();
  }
  function optionsActivate() {
    if (G.optRow === 6) backAction();
    else if (G.optRow <= 5) adjustOption(1);
    else { audio.ensure(); audio.sfxPass(); }
  }
  function activateMenu() {
    // START RACE opens STAGE SELECT first (OutRun 2019 style): the player picks
    // stage 1 to play the full run, or any unlocked stage to jump in there.
    if (G.menuRow === 0) openPractice();
    else if (G.menuRow === 1) openCarSelect();
    else if (G.menuRow === 2) cyclePaint(1);
    else if (G.menuRow === 3) cycleDifficulty(1);
    else if (G.menuRow === 4) openPractice();
    else if (G.menuRow === 5) openOptions();
    else toggleSound();
  }
  function moveMenu(d) {
    G.menuRow = mod(G.menuRow + d, 7);
    audio.ensure();
    audio.sfxPass();
  }
  // Confirm and back actions are shared by the keyboard, touch and gamepad.
  function confirmAction() {
    if (G.state === 'intro') endIntro(true);
    else if (G.state === 'attract') endAttract(true);
    else if (G.state === 'title') activateMenu();
    else if (G.state === 'carselect') { audio.ensure(); audio.sfxPass(); G.state = carSelectBack; }
    else if (G.state === 'practice') practiceConfirm();
    else if (G.state === 'map') { audio.ensure(); G.state = 'practice'; practiceConfirm(); }
    else if (G.state === 'options') optionsActivate();
    else if (G.state === 'track') { if (G.trackT > 0.3) beginStage(); }
    else if (G.state === 'standings') { if (G.standT > 0.3) leaveStandings(); }
    else if (G.state === 'paused') pauseChoose();
    else if (G.state === 'gameover' || G.state === 'win' || G.state === 'stageclear') {
      if (G.finishT > 0.7 || G.state === 'stageclear') resultConfirm();
    }
  }
  function backAction() {
    if (G.state === 'intro') endIntro(true);
    else if (G.state === 'attract') endAttract(true);
    else if (G.state === 'playing' || G.state === 'paused') togglePause();
    else if (G.state === 'carselect') { audio.ensure(); audio.sfxPass(); G.state = carSelectBack; }
    else if (G.state === 'options') { audio.ensure(); audio.sfxPass(); G.state = 'title'; }
    else if (G.state === 'practice') practiceLeave();
    else if (G.state === 'map') { audio.ensure(); audio.sfxPass(); G.state = 'practice'; }
    else if (G.state === 'gameover' || G.state === 'win') {
      if (G.finishT > 0.7) { if (G.result && G.result.practice) openPractice(); else returnToTitle(); }
    } else if (G.state === 'stageclear') {
      returnToTitle();
    }
  }
  // Stage clear sheet: award the championship points, bank the time extension
  // for the next stage and move on to the next main stage. Every route of a
  // stage ends at the same shared finish line.
  function nextStageSheet() {
    if (G.state !== 'stageclear') return;
    if (G.practice != null || isFinalStage()) { G.state = 'win'; G.finishT = 0; return; }
    loadStage(G.stageIndex + 1, true);
    G.speed = 0; G.goT = 0; G.state = 'track'; G.trackT = 0; G.route = null; G.finishT = 0; G.stageClearT = 0;
    G.time = Math.max(G.time, 0) + (G.pendingExtend || 0);
    G.pendingExtend = 0;
    G.routeLog.push(G.stage.name);
    audio.stopMusic();
    audio.sfxJingle(G.stage.track);
    if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
  }
  // Generous continues: crash out with time on the clock and keep the same spot
  // on the same route with a fresh clock.
  function resumeContinue() {
    if (G.continues <= 0) return;
    G.continues--;
    G.time = CONTINUE_TIME;
    G.crash = 0; G.crashT = 0; G.grace = 2.5; G.goT = 0; G.finishT = 0; G.msg = null; G.state = 'playing';
    G.speed = MAX_SPEED * 0.3; G.turboActive = false; G.turboCharge = 0; G.turboPrime = 0; G.gearLow = true;
    G.spinDir = 1; G.slideX = 0; G.onOil = false;
    const absZ = G.position + PLAYER_Z;
    // Clear traffic right around the restart and let the rivals run on.
    G.cars = G.cars.filter(c => Math.abs(c.z - absZ) > 5200);
    for (let i = 0; i < G.rivals.length; i++) {
      const rv = G.rivals[i];
      if (rv.rz < absZ + 1500) { rv.rz = absZ + 1800 + i * 900; rv.speed = MAX_SPEED * 0.45; }
    }
    flashMessage('CONTINUE - ' + G.continues + ' LEFT', '#8fe08a', 1.4, 2, 58);
    audio.sfxStageClear();
  }
  function resultConfirm() {
    if (G.state === 'stageclear') {
      if (G.stageClearT < 0.5) return;
      nextStageSheet();
    } else if (G.state === 'gameover') {
      if (G.finishT < 0.6) return;
      if (G.result && G.result.practice) { startPractice(G.practice); return; }
      if (G.continues > 0) resumeContinue(); else returnToTitle();
    } else if (G.state === 'win') {
      if (G.finishT < 0.7) return;
      if (G.result && G.result.practice) { openPractice(); return; }
      returnToTitle();
    }
  }

  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * 224 / r.height };
  }
  function titleClick(x, y) {
    if (y >= HUD_Y) {
      if (y < 198) { G.menuRow = 0; openPractice(); return; }
      const row = y < 206 ? 0 : y < 214 ? 1 : 2;
      const col = x < 160 ? 0 : 1;
      const idx = 1 + col * 3 + row;
      if (G.menuRow !== idx) { G.menuRow = idx; audio.ensure(); audio.sfxPass(); return; }
      // Tapping the left or right side of a value steps it; the middle picks it.
      const cellX = col === 0 ? 6 : 162, cellW = 152;
      if (idx === 2 || idx === 3 || idx === 6) {
        const d = x < cellX + cellW * 0.36 ? -1 : x > cellX + cellW * 0.64 ? 1 : 0;
        if (idx === 2) { if (d) cyclePaint(d); else activateMenu(); }
        else if (idx === 3) { if (d) cycleDifficulty(d); else activateMenu(); }
        else if (d) toggleSound(); else activateMenu();
      } else activateMenu();
      return;
    }
    if (x < 40) cycleCar(-1);
    else if (x > W - 40) cycleCar(1);
    else openPractice();
  }
  // STAGE SELECT layout (shared by the draw and the tap zones): left list
  // rows start at y 31, pitch 13; preview pane x 122..314, y 31..137 (16:9 live
  // world view); era chips y 139..150, x 122 + k*48; segment nodes y 152..178;
  // console 180+.
  const PS_LIST_Y = 31, PS_ROW_H = 13, PS_PANE_X = 122, PS_PANE_Y = 31, PS_PANE_W = 192, PS_PANE_H = 106;
  const PS_GPS_Y = 139, PS_GPS_H = 40;
  const PS_ERA_X = 6, PS_ERA_Y = 143, PS_ERA_W = 55, PS_ERA_H = 12;   // 2x2 era chips under the stage list
  const PS_SEG_Y = 152, PS_SEG_H = 26, PS_NODE_GAP = 3;
  // Segment strip node boxes: START and FINISH are narrow, the FORK nodes
  // share the rest (so 9-letter branch names fit even on the 5-node finale).
  function segNodeRects(n) {
    const out = [], endW = 26, gaps = PS_NODE_GAP * (n - 1), forks = Math.max(1, n - 2);
    const fw = Math.floor((PS_PANE_W - endW * 2 - gaps) / forks);
    let x = PS_PANE_X;
    for (let k = 0; k < n; k++) {
      const w = (k === 0 || k === n - 1) ? endW : fw;
      out.push({ x: x, w: w });
      x += w + PS_NODE_GAP;
    }
    out[n - 1].w += PS_PANE_X + PS_PANE_W - (x - PS_NODE_GAP);
    return out;
  }
  function practiceClick(x, y) {
    // MAP button at the top right opens the STAGE MAP screen.
    if (x >= 272 && x < 312 && y >= 11 && y < 23) { openMap(); return; }
    // CAR button beside it opens the CAR SELECT menu.
    if (x >= 226 && x < 268 && y >= 11 && y < 23) { openCarSelect('practice'); return; }
    // era chips: 2x2 grid under the stage list (checked before the list)
    if (x >= PS_ERA_X && x < PS_ERA_X + PS_ERA_W * 2 + 2 && y >= PS_ERA_Y && y < PS_ERA_Y + PS_ERA_H * 2 + 2) {
      const col = x < PS_ERA_X + PS_ERA_W + 1 ? 0 : 1, row = y < PS_ERA_Y + PS_ERA_H + 1 ? 0 : 1;
      const k = col + row * 2;
      if (k < ERAS.length) { G.preview.era = ERAS[k].id; syncPracticeWorld(); audio.ensure(); audio.sfxPass(); }
      return;
    }
    if (x < PS_PANE_X - 2) {
      if (y < PS_LIST_Y || y >= PS_LIST_Y + STAGE_DEFS.length * PS_ROW_H) return;
      const i = clamp(Math.floor((y - PS_LIST_Y) / PS_ROW_H), 0, STAGE_DEFS.length - 1);
      if (i === G.pracRow) practiceConfirm(); else { G.pracRow = i; G.preview.stage = i; G.preview.sec = clamp(G.preview.sec, 0, sectionCount(STAGE_DEFS[i]) - 1); G.selLockT = 0; syncPracticeWorld(); audio.ensure(); audio.sfxPass(); }
      return;
    }
    if (y >= 180) { if (x < PS_PANE_X + PS_PANE_W / 2) practiceConfirm(); else practiceLeave(); return; }
    // GPS panel: tap a stretch of the route to preview that segment
    if (x >= PS_PANE_X && x < PS_PANE_X + PS_PANE_W && y >= PS_GPS_Y && y < PS_GPS_Y + PS_GPS_H) {
      const n = sectionCount(STAGE_DEFS[clamp(G.pracRow, 0, STAGE_DEFS.length - 1)]);
      G.preview.sec = clamp(Math.floor((x - PS_PANE_X) / PS_PANE_W * n), 0, n - 1);
      G.selLockT = 0; syncPracticeWorld(); audio.ensure(); audio.sfxPass();
      return;
    }
    if (y >= PS_PANE_Y && y < PS_PANE_Y + PS_PANE_H) practiceConfirm();
  }
  function optionsClick(x, y) {
    if (y >= 160) { backAction(); return; }
    const row = Math.floor((y - 38) / 15);
    if (row < 0 || row > 6) return;
    if (row === 6) { audio.ensure(); backAction(); return; }
    const was = G.optRow;
    G.optRow = row;
    if (row <= 1 || row === 5) adjustOption(x < 170 ? -1 : 1);
    else if (was === row && x < 170) audio.sfxPass();
    else adjustOption(1);
  }
  function carSelectClick(x, y) {
    if (y >= HUD_Y) {
      const rowsN = Math.ceil(CARS.length / 4), swY = 183 + rowsN * 10;
      if (y < 192) {
        const i = Math.floor((x - 8) / 76);
        if (i >= 0 && i < Math.min(4, CARS.length)) { selectCar(i); audio.ensure(); audio.sfxPass(); }
      } else if (y < 183 + rowsN * 10) {
        const i = 4 + Math.floor((x - 8) / 76);
        if (i >= 4 && i < CARS.length) { selectCar(i); audio.ensure(); audio.sfxPass(); }
      } else if (y < swY + 11) {
        const k = Math.floor((x - 8) / 38);
        if (k >= 0 && k < PAINT_COUNT) { selectPaint(k); audio.ensure(); audio.sfxPass(); }
      } else {
        G.state = carSelectBack; audio.ensure(); audio.sfxPass();
      }
      return;
    }
    if (x < 90) cycleCar(-1);
    else if (x > 230) cycleCar(1);
    else { G.state = carSelectBack; audio.ensure(); audio.sfxPass(); }
  }

  // ---------------- input ----------------
  const keys = { up: false, down: false, left: false, right: false, gas: false, brake: false };
  // Number of pressed touch buttons per control. B, C and the D-pad share gas
  // and brake, so two fingers on one control must not cancel each other.
  const heldCount = Object.create(null);
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };

  function resetRunStats() {
    G.runStats = { topSpeed: 0, crashes: 0, nearMisses: 0, stageTimes: [] };
    G.stageT = 0; G.onOil = false; G.inWater = false; G.slideX = 0; G.sprayT = 0; G.nearMissCd = 0; G.placeMsgCd = 0;
    G.champ = { round: 0, pts: CHAMP_NAMES.map(() => 0), last: null };
  }
  function launchStage(i) {
    G.time = DIFFS[G.difficulty].time; G.timeElapsed = 0; G.goT = 0; G.crash = 0; G.acc = 0;
    G.particles = []; G.msg = null; G.finishT = 0; G.stageClearT = 0; G.result = null; G.newBest = false;
    G.route = null; G.routeLog = [STAGE_DEFS[i].name]; G.menuRow = 0;
    G.continues = G.practice == null ? CONTINUES_PER_RACE : 0;
    G.endingT = 0; G.endingStarted = false;
    loadStage(i, true);
    // The track sheet comes first; beginStage() starts the race.
    G.speed = 0; G.goT = 0; G.state = 'track'; G.trackT = 0;
    audio.setPaused(false);
    audio.stopMusic();
    audio.sfxJingle(G.stage.track);
    if (document.activeElement !== canvas) canvas.focus({ preventScroll: true });
  }
  // Start a run: a new score and seed (used for traffic, weather and rivals),
  // then launch the first stage (or the chosen practice stage).
  function startRun(practiceStage) {
    audio.ensure();
    G.practice = practiceStage; G.bonus = false;
    G.runCount = (G.runCount || 0) + 1; G.runSeed = G.runCount * 131 + 7;
    resetRunStats(); G.score = 0;
    launchStage(practiceStage == null ? 0 : practiceStage);
  }
  function startGame() { startRun(null); }
  function startPractice(i) {
    if (i == null || unlockedStages.indexOf(i) < 0) return;
    startRun(i);
  }
  // Bonus stages are full single-stage races (rivals, traffic, hazards, own
  // music) for the bonus stages unlocked by clearing main stages.
  function startBonus(i) {
    if (i == null || !STAGE_DEFS[i] || !STAGE_DEFS[i].bonus || unlockedStages.indexOf(i) < 0) return;
    audio.ensure();
    G.practice = null; G.bonus = true;
    G.runCount = (G.runCount || 0) + 1; G.runSeed = G.runCount * 131 + 7;
    resetRunStats(); G.score = 0;
    launchStage(i);
  }
  // STAGE SELECT entry (OutRun 2019 style): any unlocked main stage starts a
  // championship run from there to the final stage (stage 1 = the full run,
  // a later stage = jump in at that stage). Bonus stages stay single-stage
  // bonus races.
  function startRunFrom(i) {
    if (i == null || unlockedStages.indexOf(i) < 0) return;
    if (STAGE_DEFS[i].bonus) { startBonus(i); return; }
    audio.ensure();
    G.practice = null; G.bonus = false;
    G.runCount = (G.runCount || 0) + 1; G.runSeed = G.runCount * 131 + 7;
    resetRunStats(); G.score = 0;
    launchStage(i);
  }
  function startFromPicker(i) {
    if (!STAGE_DEFS[i] || unlockedStages.indexOf(i) < 0) return;
    if (STAGE_DEFS[i].bonus) startBonus(i);
    else startRunFrom(i);
  }

  function togglePause() {
    if (G.state === 'playing') {
      G.state = 'paused'; G.pauseRow = 0; audio.setPaused(true);
    } else if (G.state === 'paused') {
      G.state = 'playing'; audio.setPaused(false);
    }
  }
  // Pause menu: RESUME or TITLE SCREEN. Used by keys, gamepad and taps.
  const PAUSE_ROWS = ['RESUME', 'TITLE SCREEN'];
  const PAUSE_ROW_X = 76, PAUSE_ROW_Y = 86, PAUSE_ROW_W = 168, PAUSE_ROW_H = 20, PAUSE_ROW_GAP = 4;
  function pauseRowRect(i) { return { x: PAUSE_ROW_X, y: PAUSE_ROW_Y + i * (PAUSE_ROW_H + PAUSE_ROW_GAP), w: PAUSE_ROW_W, h: PAUSE_ROW_H }; }
  function movePause(d) {
    G.pauseRow = mod(G.pauseRow + d, PAUSE_ROWS.length);
    audio.ensure(); audio.sfxPass();
  }
  function pauseChoose() {
    if (G.pauseRow === 1) { audio.ensure(); audio.sfxPass(); returnToTitle(); }
    else togglePause();
  }
  function pauseClick(x, y) {
    for (let i = 0; i < PAUSE_ROWS.length; i++) {
      const r = pauseRowRect(i);
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) { G.pauseRow = i; pauseChoose(); return; }
    }
  }

  // Manual gearbox shift (C or Shift key, or the touch SHIFT button).
  function shiftGear() {
    if (SETTINGS.gearbox !== 1 || G.state !== 'playing' || G.crash > 0) return;
    G.gearLow = !G.gearLow;
    if (G.gearLow) { G.turboActive = false; G.turboPrime = 0; }
    audio.ensure(); audio.sfxPass();
    flashMessage(G.gearLow ? 'GEAR LOW' : 'GEAR HIGH', G.gearLow ? '#8fd8ff' : '#ffe08a', 0.65, 2, 56);
  }

  function clearKeys() {
    for (const k in keys) keys[k] = false;
    for (const k in heldCount) heldCount[k] = 0;
    document.querySelectorAll('#touch-controls .is-held').forEach(el => el.classList.remove('is-held'));
    padClear();
  }

  // Menu navigation with the arrow keys or WASD (first press only).
  function menuKey(code) {
    const left = code === 'ArrowLeft' || code === 'KeyA';
    const right = code === 'ArrowRight' || code === 'KeyD';
    const up = code === 'ArrowUp' || code === 'KeyW';
    const down = code === 'ArrowDown' || code === 'KeyS';
    if (G.state === 'title') {
      if (up) moveMenu(-1);
      else if (down) moveMenu(1);
      else if (left || right) {
        const d = left ? -1 : 1;
        if (G.menuRow === 1) cycleCar(d);
        else if (G.menuRow === 2) cyclePaint(d);
        else if (G.menuRow === 3) cycleDifficulty(d);
        else if (G.menuRow === 6) toggleSound();
        else moveMenu(d);
      }
    } else if (G.state === 'carselect') {
      if (left) cycleCar(-1);
      else if (right) cycleCar(1);
      else if (up) cyclePaint(-1);
      else if (down) cyclePaint(1);
    } else if (G.state === 'practice') {
      if (left) cyclePreviewEra(-1);
      else if (right) cyclePreviewEra(1);
      else if (up) movePractice(-1);
      else if (down) movePractice(1);
    } else if (G.state === 'map') {
      if (left) mapSection(-1);
      else if (right) mapSection(1);
      else if (up) mapMoveStage(-1);
      else if (down) mapMoveStage(1);
    } else if (G.state === 'options') {
      if (up) moveOption(-1);
      else if (down) moveOption(1);
      else if (left) adjustOption(-1);
      else if (right) adjustOption(1);
    } else if (G.state === 'paused') {
      if (up || left) movePause(-1);
      else if (down || right) movePause(1);
    }
  }

  // Gamepad support (web build and any browser with the Gamepad API).
  function padEdge(btn) {
    const menu = G.state === 'title' || G.state === 'carselect' || G.state === 'route' || G.state === 'practice' || G.state === 'options' || G.state === 'map';
    if (G.state === 'playing') { if (btn === 9) togglePause(); return; }
    if (G.state === 'paused') {
      if (btn === 9 || btn === 1 || btn === 8) togglePause();
      else if (btn === 0) pauseChoose();
      else if (btn === 12 || btn === 14) movePause(-1);
      else if (btn === 13 || btn === 15) movePause(1);
      return;
    }
    if (btn === 12) { if (menu) menuKey('ArrowUp'); return; }
    if (btn === 13) { if (menu) menuKey('ArrowDown'); return; }
    if (btn === 14) { if (menu) menuKey('ArrowLeft'); return; }
    if (btn === 15) { if (menu) menuKey('ArrowRight'); return; }
    if (G.state === 'practice' && (btn === 4 || btn === 5)) { cyclePreviewSec(btn === 4 ? -1 : 1); return; }
    if (G.state === 'map' && (btn === 4 || btn === 5)) { mapSection(btn === 4 ? -1 : 1); return; }
    if (btn === 0 || btn === 9) confirmAction();
    else if (btn === 1 || btn === 8) backAction();
  }
  function pollGamepad() {
    gpad.l = gpad.r = gpad.gas = gpad.brake = gpad.up = gpad.down = false;
    let gp = null;
    try {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) if (p && p.connected) { gp = p; break; }
    } catch (e) { gp = null; }
    gpad.active = !!gp;
    if (!gp) { gpad.prev = []; return; }
    const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes && gp.axes.length ? (gp.axes[0] || 0) : 0;
    gpad.l = ax < -0.35 || b(14);
    gpad.r = ax > 0.35 || b(15);
    gpad.up = b(12); gpad.down = b(13);
    gpad.gas = b(0) || b(7) || gpad.up;
    gpad.brake = b(1) || b(6) || gpad.down;
    const now = [b(0), b(1), b(8), b(9), b(12), b(13), b(14), b(15)];
    const map = [0, 1, 8, 9, 12, 13, 14, 15];
    if (gpad.prev.length === now.length) {
      for (let i = 0; i < now.length; i++) if (now[i] && !gpad.prev[i]) padEdge(map[i]);
    }
    gpad.prev = now;
  }

  window.addEventListener('keydown', e => {
    const code = e.code;
    const ctrl = KEYMAP[code];
    const menu = G.state === 'title' || G.state === 'carselect';
    if (ctrl) {
      e.preventDefault();
      if (!e.repeat) menuKey(code);
      if (!menu) keys[ctrl] = true;
      return;
    }
    if (['Enter', 'Space', 'KeyP', 'Escape', 'KeyM'].includes(code)) e.preventDefault();
    if (e.repeat) return;
    // Horn, taunt and gear shift keys during a stage. With the manual gearbox
    // on, C (or Shift) shifts LOW / HIGH; otherwise C is the taunt key.
    if (G.state === 'playing' && code === 'KeyH') { audio.sfxHorn(); return; }
    if (G.state === 'playing' && (code === 'ShiftLeft' || code === 'ShiftRight')) { if (SETTINGS.gearbox === 1) shiftGear(); return; }
    if (G.state === 'playing' && code === 'KeyC') {
      if (SETTINGS.gearbox === 1) { shiftGear(); return; }
      audio.sfxYeehaw(); flashMessage('YEE-HAW!', '#ffe08a', 0.8, 2, 70); return;
    }
    if (G.state === 'practice' && code === 'Tab') { e.preventDefault(); cyclePreviewSec(e.shiftKey ? -1 : 1); return; }
    if (G.state === 'practice' && code === 'KeyC') { e.preventDefault(); openCarSelect('practice'); return; }
    // STAGE SELECT: M opens the STAGE MAP screen (Esri basemap, live weather,
    // route analytics). On the map M, ESC or P goes back; ENTER starts the race.
    if (G.state === 'practice' && code === 'KeyM') { e.preventDefault(); openMap(); return; }
    if (G.state === 'map') {
      if (code === 'KeyM' || code === 'KeyP' || code === 'Escape') backAction();
      else if (code === 'Enter' || code === 'Space') confirmAction();
      return;
    }
    if (code === 'Enter' || code === 'Space') confirmAction();
    else if (code === 'KeyP' || code === 'Escape') backAction();
    else if (code === 'KeyM') toggleSound();
  });
  window.addEventListener('keyup', e => {
    const ctrl = KEYMAP[e.code];
    if (ctrl) { keys[ctrl] = false; e.preventDefault(); }
  });

  // ---------------- full screen on phones ----------------
  // Browsers only allow full screen from a tap. On a touch phone in landscape
  // the first tap on the game (or the FULL key) asks for full screen, so one
  // touch after turning the phone fills the whole display. Without full screen
  // the landscape CSS still fits the game to the viewport.
  const rootEl = document.documentElement;
  const fsBtn = document.querySelector('#touch-controls .full');
  function fsActive() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function touchLandscape() {
    try { return window.matchMedia('(orientation: landscape)').matches && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches); } catch (e) { return false; }
  }
  function requestGameFullscreen() {
    if (fsActive() || !touchLandscape()) return;
    const req = rootEl.requestFullscreen || rootEl.webkitRequestFullscreen;
    if (!req) return;
    try {
      const p = req.call(rootEl);
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* not allowed without a gesture */ }
    try {
      if (screen.orientation && screen.orientation.lock) {
        const q = screen.orientation.lock('landscape');
        if (q && q.catch) q.catch(function () {});
      }
    } catch (e) { /* orientation lock is optional */ }
  }
  function exitGameFullscreen() {
    const ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (!fsActive() || !ex) return;
    try {
      const p = ex.call(document);
      if (p && p.catch) p.catch(function () {});
    } catch (e) { /* ignore */ }
  }
  function syncFullscreenUI() {
    fitCanvas();
    if (!fsBtn) return;
    const on = fsActive();
    fsBtn.classList.toggle('is-on', on);
    fsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    fsBtn.setAttribute('aria-label', on ? 'Leave full screen' : 'Enter full screen');
    fsBtn.textContent = on ? 'EXIT' : 'FULL';
  }
  document.addEventListener('fullscreenchange', syncFullscreenUI);
  document.addEventListener('webkitfullscreenchange', syncFullscreenUI);
  // Turning the phone sideways asks for full screen too. Some browsers allow
  // it on rotation, the rest wait for the next tap (handled below).
  let wasLandscape = touchLandscape();
  function onViewportChange() {
    fitCanvas();
    const nowL = touchLandscape();
    if (nowL && !wasLandscape) setTimeout(requestGameFullscreen, 120);
    wasLandscape = nowL;
  }
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', () => setTimeout(onViewportChange, 160));

  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    audio.ensure();
    requestGameFullscreen();
    const p = canvasPoint(e);
    if (G.state === 'intro') endIntro(true);
    else if (G.state === 'attract') endAttract(true);
    else if (G.state === 'title') titleClick(p.x, p.y);
    else if (G.state === 'carselect') carSelectClick(p.x, p.y);
    else if (G.state === 'practice') practiceClick(p.x, p.y);
    else if (G.state === 'map') mapClick(p.x, p.y);
    else if (G.state === 'options') optionsClick(p.x, p.y);
    else if (G.state === 'stageclear') { if (G.stageClearT > 0.5) confirmAction(); }
    else if ((G.state === 'gameover' || G.state === 'win') && G.finishT > 0.7) confirmAction();
    else if (G.state === 'track') { if (G.trackT > 0.3) beginStage(); }
    else if (G.state === 'standings') { if (G.standT > 0.3) leaveStandings(); }
    else if (G.state === 'paused') pauseClick(p.x, p.y);
  });

  // Touch controls: the face buttons and pills use pointerdown/up, and the
  // whole D-pad dish is one touch surface that reads an 8-way direction from
  // where the thumb sits, so a slide steers at once and a diagonal (for
  // example gas plus right) works with one thumb. A = brake, B and C = gas,
  // X = gear (manual gearbox only), Y = horn, Z = yee-haw. START pauses or
  // confirms; FULL toggles full screen. B, C and the D-pad share gas and
  // brake, so held presses are counted per control.
  function controlDown(ctrl, isKey) {
    const st = G.state;
    if (st === 'intro') { if (ctrl !== 'left' && ctrl !== 'right') endIntro(true); return; }
    if (st === 'attract') { endAttract(true); return; }
    if (st === 'title') {
      if (ctrl === 'left' || ctrl === 'right') {
        const d = ctrl === 'left' ? -1 : 1;
        if (G.menuRow === 1) cycleCar(d);
        else if (G.menuRow === 2) cyclePaint(d);
        else if (G.menuRow === 3) cycleDifficulty(d);
        else if (G.menuRow === 6) toggleSound();
        else moveMenu(d);
      } else if (ctrl === 'up') moveMenu(-1);
      else if (ctrl === 'down') moveMenu(1);
      else if (ctrl === 'gas') activateMenu();
      else if (ctrl === 'brake') moveMenu(1);
      return;
    }
    if (st === 'practice') {
      if (ctrl === 'left') cyclePreviewEra(-1);
      else if (ctrl === 'right') cyclePreviewEra(1);
      else if (ctrl === 'up') movePractice(-1);
      else if (ctrl === 'down') movePractice(1);
      else if (ctrl === 'gas') practiceConfirm();
      else if (ctrl === 'brake') practiceLeave();
      return;
    }
    if (st === 'options') {
      if (ctrl === 'left') adjustOption(-1);
      else if (ctrl === 'right') adjustOption(1);
      else if (ctrl === 'up') moveOption(-1);
      else if (ctrl === 'down') moveOption(1);
      else if (ctrl === 'gas') confirmAction();
      else if (ctrl === 'brake') menuKey('ArrowDown');
      return;
    }
    if (st === 'carselect') {
      if (ctrl === 'left') cycleCar(-1);
      else if (ctrl === 'right') cycleCar(1);
      else if (ctrl === 'up' || ctrl === 'brake') cyclePaint(-1);
      else if (ctrl === 'down' || ctrl === 'gas') cyclePaint(1);
      return;
    }
    if (st === 'paused') {
      if (ctrl === 'up' || ctrl === 'left') movePause(-1);
      else if (ctrl === 'down' || ctrl === 'right' || ctrl === 'brake') movePause(1);
      else if (ctrl === 'gas') pauseChoose();
      return;
    }
    if (st === 'gameover' || st === 'win') {
      if (G.finishT > 0.7 && (ctrl === 'gas' || ctrl === 'up' || ctrl === 'brake' || ctrl === 'down')) confirmAction();
      return;
    }
    if (st === 'stageclear') {
      if ((ctrl === 'gas' || ctrl === 'up' || ctrl === 'brake' || ctrl === 'down') && G.stageClearT > 0.5) confirmAction();
      return;
    }
    if (st === 'track') {
      if (ctrl === 'gas' || ctrl === 'up') { if (G.trackT > 0.3) beginStage(); if (G.state === 'playing' && isKey) keys[ctrl] = true; }
      else if (isKey && ctrl !== 'brake' && ctrl !== 'down') keys[ctrl] = true;
      return;
    }
    if (st === 'standings') {
      if ((ctrl === 'gas' || ctrl === 'up' || ctrl === 'brake' || ctrl === 'down') && G.standT > 0.3) leaveStandings();
      return;
    }
    if (isKey) keys[ctrl] = true;
  }
  // Face buttons and pills: press, run the action, hold the key until release.
  const touchButtons = document.querySelectorAll('#touch-controls button:not(.dp)');
  touchButtons.forEach(el => {
    const ctrl = el.dataset.control;
    const isKey = Object.prototype.hasOwnProperty.call(keys, ctrl);
    const down = e => {
      e.preventDefault();
      if (el.classList.contains('is-held')) return;
      el.classList.add('is-held');
      audio.ensure();
      if (ctrl === 'full') { if (fsActive()) exitGameFullscreen(); else requestGameFullscreen(); return; }
      requestGameFullscreen();
      if (ctrl === 'pause') {
        if (G.state === 'paused' || G.state === 'playing') togglePause();
        else if ((G.state === 'gameover' || G.state === 'win') && G.finishT > 0.7) confirmAction();
        else if (G.state === 'intro') endIntro(true);
        else if (G.state === 'attract') endAttract(true);
        else if (G.state === 'title') activateMenu();
        else if (G.state === 'stageclear') { if (G.stageClearT > 0.5) confirmAction(); }
        else if (G.state === 'carselect' || G.state === 'practice' || G.state === 'options') backAction();
        return;
      }
      if (ctrl === 'gear') { if (G.state === 'playing' && SETTINGS.gearbox === 1) shiftGear(); return; }
      if (ctrl === 'horn') { if (G.state === 'playing') audio.sfxHorn(); return; }
      if (ctrl === 'taunt') {
        if (G.state === 'playing' && SETTINGS.gearbox !== 1) { audio.sfxYeehaw(); flashMessage('YEE-HAW!', '#ffe08a', 0.8, 2, 70); }
        return;
      }
      if (isKey) heldCount[ctrl] = (heldCount[ctrl] || 0) + 1;
      controlDown(ctrl, isKey);
    };
    const up = e => {
      e.preventDefault();
      if (!el.classList.contains('is-held')) return;
      el.classList.remove('is-held');
      if (isKey) {
        heldCount[ctrl] = Math.max(0, (heldCount[ctrl] || 0) - 1);
        if (heldCount[ctrl] === 0) keys[ctrl] = false;
      }
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  });

  // D-pad: the round dish is one touch surface. The thumb can land anywhere on
  // it (or just beside it in the landscape overlay), slide from left to right
  // to change steer at once, and rest on a diagonal to hold two directions:
  // up = gas, down = brake, left/right = steer. The four arm buttons only show
  // the arrows and the pressed glow; menus use the first direction only, so a
  // rolling thumb cannot pick two menu rows.
  const dpadEl = document.querySelector('#touch-controls .gen-dpad');
  const PAD_DIRS = ['up', 'down', 'left', 'right'];
  const PAD_OFF = { up: false, down: false, left: false, right: false };
  const padArms = {};
  const padOn = { up: false, down: false, left: false, right: false };
  let dpadPointer = null;
  if (dpadEl) for (const d of PAD_DIRS) padArms[d] = dpadEl.querySelector('.dp.' + d);
  function padClear() {
    dpadPointer = null;
    for (const d of PAD_DIRS) {
      if (padOn[d] && padArms[d]) padArms[d].classList.remove('is-held');
      padOn[d] = false;
      if (keys[d]) keys[d] = false;
    }
  }
  function padSet(next) {
    // Release first, so a slide from one arm to the next never holds both.
    for (const d of PAD_DIRS) {
      if (padOn[d] && !next[d]) {
        padOn[d] = false;
        padArms[d].classList.remove('is-held');
        heldCount[d] = Math.max(0, (heldCount[d] || 0) - 1);
        if (heldCount[d] === 0) keys[d] = false;
      }
    }
    for (const d of PAD_DIRS) {
      if (!padOn[d] && next[d]) {
        padOn[d] = true;
        padArms[d].classList.add('is-held');
        heldCount[d] = (heldCount[d] || 0) + 1;
        controlDown(d, true);
      }
    }
  }
  function padRead(e) {
    const r = dpadEl.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const ax = Math.abs(dx), ay = Math.abs(dy);
    // Small center dead zone: resting on the hub does nothing.
    if (r.width < 1 || Math.max(ax, ay) < r.width * 0.05) return PAD_OFF;
    // 8-way read: an axis turns on as soon as it is within about 22 degrees of
    // a diagonal, so steering while on gas or brake is easy to hold.
    const t = 0.4142, horiz = ax >= ay * t, vert = ay >= ax * t;
    return { up: vert && dy < 0, down: vert && dy > 0, left: horiz && dx < 0, right: horiz && dx > 0 };
  }
  function padDigest(next) {
    // Driving takes both directions of a diagonal (gas plus steer). Menus take
    // one direction per press, so a thumb on a diagonal fires a single key.
    if (G.state === 'playing' || G.state === 'track') return next;
    const one = { up: false, down: false, left: false, right: false };
    for (const d of PAD_DIRS) if (next[d]) { one[d] = true; break; }
    return one;
  }
  if (dpadEl) {
    dpadEl.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (dpadPointer !== null) return;
      audio.ensure();
      requestGameFullscreen();
      dpadPointer = e.pointerId;
      try { dpadEl.setPointerCapture(e.pointerId); } catch (err) { /* capture is optional */ }
      padSet(padDigest(padRead(e)));
    });
    dpadEl.addEventListener('pointermove', e => {
      if (e.pointerId !== dpadPointer) return;
      e.preventDefault();
      // While driving the direction follows the sliding thumb; in menus the
      // first direction stays latched until release.
      if (G.state === 'playing' || G.state === 'track') padSet(padRead(e));
    });
    const padEnd = e => {
      if (e.pointerId !== dpadPointer) return;
      e.preventDefault();
      dpadPointer = null;
      padSet(PAD_OFF);
    };
    dpadEl.addEventListener('pointerup', padEnd);
    dpadEl.addEventListener('pointercancel', padEnd);
    dpadEl.addEventListener('lostpointercapture', padEnd);
    dpadEl.addEventListener('contextmenu', e => e.preventDefault());
  }

  window.addEventListener('blur', () => {
    clearKeys();
    if (G.state === 'playing') togglePause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearKeys();
      if (G.state === 'playing') togglePause();
    }
  });

  // ---------------- gameplay helpers ----------------
  function findSegment(z) {
    return G.segments[clamp(Math.floor(z / SEG_LEN), 0, G.segments.length - 1)];
  }
  function flashMessage(text, color, dur, scale, y) {
    G.msg = { text: text, color: color || '#ffffff', t: 0, dur: dur || 1.2, scale: scale || 2, y: y == null ? 34 : y };
  }
  function spawnSparks(x, y, count) {
    const cols = ['#fff6c8', '#ffd25c', '#ff8a4a', '#ffd9a0', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, sp = 50 + Math.random() * 230;
      G.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 55, grav: 330, life: 0.3 + Math.random() * 0.45, maxLife: 0.75, col: cols[Math.floor(Math.random() * cols.length)], size: Math.random() > 0.55 ? 2 : 1 });
    }
  }
  function spawnDust(burst) {
    const pal = G.stage.palette;
    const cols = burst ? ['#fff4d8', '#ffd27a', '#ffffff'] : [pal.groundLight, pal.groundDark, '#ffffff'];
    const n = burst ? 16 : 3;
    for (let i = 0; i < n; i++) {
      const side = burst ? (Math.random() < 0.5 ? -1 : 1) : (G.playerX > 0 ? 1 : -1);
      G.particles.push({
        x: W / 2 + side * (18 + Math.random() * (burst ? 22 : 10)) - (burst ? 0 : side * 0),
        y: 170 + Math.random() * 7,
        vx: -side * (35 + Math.random() * (burst ? 150 : 80)), vy: -18 - Math.random() * (burst ? 115 : 55),
        grav: burst ? 190 : 95, life: 0.28 + Math.random() * 0.32, maxLife: 0.6, col: cols[Math.floor(Math.random() * cols.length)], size: Math.random() > 0.6 ? 2 : 1
      });
    }
  }
  function updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.vx *= Math.exp(-dt * 1.25); p.life -= dt;
      if (p.life <= 0) G.particles.splice(i, 1);
    }
  }

  // Mid-section secret road: the ramp eases the car onto the sky bridge or into
  // the tunnel, which holds to the end of this section. The plan marks the
  // shortcut as taken, the route ahead is rebuilt with the secret road in place
  // of the normal middle, and fresh traffic is queued up for the new road.
  // Score bonus +500.
  function takeShortcut(sec) {
    if (!G.plan || G.plan.taken[sec]) return;
    G.plan.taken[sec] = true;
    rebuildRoute();
    // The secret bridge or tunnel replaces the rest of this section, so the
    // dynamic road is rolled again: no toll lane, passing lane, overpass or
    // crossing can sit on the new road. Lanes that already opened stay gone.
    if (G.dyn) initRoadDynamics(G.position + PLAYER_Z + 20 * SEG_LEN);
    G.score += 500;
    G.shake = Math.max(G.shake, 0.22);
    audio.sfxJump();
    const name = sec % 2 === 0 ? 'SKYWAY BRIDGE!' : 'SECRET TUNNEL!';
    flashMessage(name + ' +500', '#ffe36a', 1.1, 2, 64);
    // Old traffic is cleared and the wave cursor restarts a little ahead on the
    // new road.
    G.cars = G.cars.filter(c => c.chase);
    trafficCursor = G.position + PLAYER_Z + 6000;
    if (trafficRng) spawnTraffic(G.position + PLAYER_Z);
  }

  // A crash bounce must never throw the car over the median into the oncoming
  // lanes: on two-way stages the car stays on its own side of the divider.
  function keepOurSide(x) {
    const sp = stageSpec();
    if (!oncomingNow()) return x;
    return sp.leftHand ? Math.min(x, sp.divider - 0.3) : Math.max(x, sp.divider + 0.3);
  }

  // Brief crash: a crash costs the player a moment of speed and control, then
  // the car recovers (and the manual gearbox returns to LOW).
  function triggerCrash(kind, other) {
    if (G.state === 'attract') return;   // demo runs never take a crash
    if (G.crash > 0) return;
    if (SETTINGS.gearbox === 1) G.gearLow = true;
    const dir = G.playerX >= other.offset ? 1 : -1;
    G.crash = G.crashMax = DIFFS[G.difficulty].crash; G.spinDir = dir;
    G.speed = Math.max(MAX_SPEED * 0.1, G.speed * 0.24);
    G.turboActive = false; G.turboCharge = 0; G.turboPrime = 0; G.slideX = 0;
    G.shake = 1;
    G.runStats.crashes++;
    anHot('c', G.position + PLAYER_Z);
    if (kind === 'CAR') {
      G.playerX = keepOurSide(clamp(G.playerX + dir * 0.22, -2, 2));
      other.kick -= dir * 0.18;
      if (other.rz != null) { other.rz += 220; other.x = clamp(other.x + dir * 0.1, -2, 2); } else other.z += 220;
      other.passed = true;
    } else {
      G.playerX = keepOurSide(clamp(G.playerX - dir * 0.33, -2, 2));
    }
    // Only the chase cruiser busts the player; traffic patrol cars are ordinary traffic.
    const cop = kind === 'CAR' && !!other.chase;
    spawnSparks(W / 2, 152, 24);
    audio.sfxCrash();
    flashMessage(kind === 'CAR' ? (cop ? 'BUSTED!' : (other.dir < 0 ? 'HEAD-ON!' : 'CRASH!')) : 'WIPEOUT!', cop ? '#8fd4ff' : '#ff9a62', 0.95, 2, 64);
  }

  function collideCars() {
    const absZ = G.position + PLAYER_Z;
    const spec = stageSpec();
    // Traffic is solid again: same-direction cars, oncoming cars, patrol cars
    // and the chase cruiser all crash the player on contact. Traffic holds its
    // lane (see updateCars), so a touch is always the driver's mistake. The
    // player hit box is smaller than the car art (PLAYER_HIT_HALF and the
    // shorter HIT_Z window), so close passes stay clean.
    for (const car of G.cars) {
      const dz = car.z - absZ;
      const w = car.worldW * spec.half / 2 + PLAYER_HIT_HALF;
      if (dz > HIT_Z_FRONT && dz < HIT_Z_BACK && Math.abs(G.playerX - car.offset) < w) {
        triggerCrash('CAR', car);
        break;
      }
    }
    // Cross-street traffic on a red light: a crossing car that shares the
    // player's line inside the intersection band is a crash.
    if (G.dyn && G.dyn.xing && G.dyn.xing.length) {
      for (const xi of G.dyn.xing) {
        if (Math.abs(absZ - xi.zc) > 470) continue;
        for (let k = 0; k < xi.cars; k++) {
          const x = xingCarX(xi, k);
          if (x == null || Math.abs(G.playerX - x) >= 0.34) continue;
          triggerCrash('CAR', { offset: x, dir: 1, kick: 0, passed: true, z: xi.zc });
          return;
        }
      }
    }
    // Rivals are racers, not roadblocks: they move over for the player (see
    // updateRivals) and never crash the player's car.
  }

  function collideSprites(playerSeg) {
    const spec = stageSpec();
    const exL = playerSeg.xl || 0, exR = playerSeg.xr || 0;
    if (G.playerX >= -(spec.half + exL) - 0.02 && G.playerX <= spec.half + exR + 0.02) return;
    if (G.dyn && G.dyn.over && G.dyn.over.some(o => o.idx === playerSeg.index)) return;
    for (const s of playerSeg.sprites) {
      if (!s.collide) continue;
      if (s.offset > 0 ? exR > 0.01 : exL > 0.01) continue;    // props cleared for the new lane
      if (Math.abs(G.playerX - s.offset * spec.half) < (s.hitW || 0.1) * spec.half) {
        triggerCrash('SPRITE', s);
        break;
      }
    }
  }

  // True when another same-direction traffic car sits within gap of car in lane l.
  function laneBusy(car, l, gap) {
    for (const o of G.cars) {
      if (o === car || o.chase || o.dir !== car.dir || o.lane !== l) continue;
      if (Math.abs(o.z - car.z) < gap) return true;
    }
    return false;
  }

  function updateCars(dt) {
    const absZ = G.position + PLAYER_Z;
    for (let i = G.cars.length - 1; i >= 0; i--) {
      const car = G.cars[i];
      car.kick *= Math.exp(-dt * 6);
      // Police chase car: stays just behind the player, follows the player's line,
      // and closes in when the player slows down.
      if (car.chase) {
        if (!G.chase) { G.cars.splice(i, 1); continue; }
        const behind = absZ - car.z;
        const want = 1350 + Math.sin(G.timeElapsed * 1.3) * 200;
        let target = G.speed + clamp((behind - want) * 1.5, -MAX_SPEED * 0.5, MAX_SPEED * 0.55);
        // The cruiser never rear-ends the player: if the player brakes or slows,
        // the cop backs off instead of turning a slow corner into a bust.
        if (behind < 900) target = Math.min(target, G.speed - MAX_SPEED * 0.3);
        car.speed += (clamp(target, 0, BOOST_MAX) - car.speed) * Math.min(1, dt * 3.2);
        car.z += car.speed * dt;
        if (car.z > absZ - 620) { car.z = absZ - 620; if (car.speed > G.speed) car.speed = G.speed; }
        if (car.z < absZ - 9000) car.z = absZ - 9000;
        const ospec = stageSpec();
        let ox = G.playerX + Math.sin(G.timeElapsed * 2.1 + 0.7) * 0.04;
        ox = clamp(ox, -ospec.half * 0.86, ospec.half * 0.86);
        if (G.stage.oncoming) ox = ospec.leftHand ? Math.min(ox, ospec.divider - 0.2) : Math.max(ox, ospec.divider + 0.2);
        car.offset = ox; car.baseOffset = ox; car.kick = 0;
        continue;
      }
      // Keep a gap to the car ahead in the same lane: traffic never drives through itself.
      if (car.dir > 0) {
        let lead = null, leadGap = 1e9;
        for (let j = 0; j < G.cars.length; j++) {
          const o = G.cars[j];
          if (o === car || o.chase || o.dir !== car.dir || o.lane !== car.lane) continue;
          const g = o.z - car.z;
          if (g > 0 && g < leadGap) { leadGap = g; lead = o; }
        }
        car.passT = Math.max(0, (car.passT || 0) - dt);
        car.keepCd = Math.max(0, (car.keepCd || 0) - dt);
        if (lead && leadGap < 2600) {
          // Freeway overtake: a faster car that catches a slower lead signals,
          // checks that the next lane is clear and steers over to pass. It never
          // cuts across the player's nose.
          const specO = stageSpec();
          if (leadGap < 1700 && car.speed > lead.speed * 1.03 && !car.yielding && !car.chg && car.passT <= 0) {
            const oLo = laneStart(), oHi = laneTop();
            const opts = car.lane > oLo ? [car.lane - 1, car.lane + 1] : [car.lane + 1];
            for (const l of opts) {
              if (l < oLo || l > oHi) continue;
              if (laneBlocked(l, car.z) || laneBlocked(l, car.z + 1600)) continue;
              const lx = laneCenterX(specO, l);
              if (Math.abs(lx) > specO.half * 0.9 || laneBusy(car, l, 1900)) continue;
              if (Math.abs(lx - G.playerX) < specO.laneW * 0.78 && car.z - absZ > -2200 && car.z - absZ < 5200) continue;
              car.lane = l; car.mergedFor = null; car.yieldTarget = lx; car.yielding = true; car.passT = 3.4;
              break;
            }
          }
          // Ease off early and gently behind the leading car (no hard braking in
          // front of the player); never crawl: keep at least 60% of its pace.
          const want = lead.speed * clamp((leadGap - 480) / 1200, 0.6, 1);
          if (car.speed > want) car.speed = Math.max(want, car.speed - MAX_SPEED * 0.5 * dt);
        }
      }
      // Autobahn lane discipline: slower keep-right cars ease toward the right-
      // hand lane, one lane at a time. They blink first, wait for a clear gap,
      // then drift across over about two seconds instead of snapping over. Cars
      // that do not keep right, and fast cars, stay where they are.
      if (car.dir > 0 && !car.chase) {
        const specA = stageSpec();
        if (car.chg) {
          const ch = car.chg;
          ch.t += dt;
          if (ch.t > ch.signal) {
            const k = clamp((ch.t - ch.signal) / ch.dur, 0, 1);
            const e = k * k * (3 - 2 * k);
            car.baseOffset = lerp(ch.from, ch.to, e);
            if (k >= 1) { car.baseOffset = ch.to; car.chg = null; car.keepCd = 1.4 + (car.phase % 1) * 1.8; }
          }
        } else if (car.keepRight && (specA.leftHand ? car.lane > 0 : car.lane < specA.total - 1) && car.keepCd <= 0 && !car.yielding && car.passT <= 0) {
          const l = car.lane + (specA.leftHand ? -1 : 1), lx = laneCenterX(specA, l);
          let ok = !laneBlocked(l, car.z - 600) && !laneBlocked(l, car.z) && !laneBlocked(l, car.z + 2000);
          // Keep lane order through fork zones, shortcut ramps and merge zones.
          if (ok && G.routeMeta) {
            for (const f of G.routeMeta.forks) if (car.z > f.promptZ - 2000 && car.z < f.goreZ + 16000) { ok = false; break; }
            if (ok) for (const s of G.routeMeta.ramps) if (car.z > s.z - 3000 && car.z < s.z + 3600) { ok = false; break; }
          }
          // Never pull across in front of the player or into the player's lane.
          const pdz = car.z - absZ;
          if (ok && Math.abs(lx - G.playerX) < specA.laneW * 0.78 && pdz > -2000 && pdz < 5600) ok = false;
          if (ok && laneBusy(car, l, 3000)) ok = false;
          if (ok) {
            car.chg = { from: car.baseOffset, to: lx, t: 0, signal: 0.55 + (car.phase % 0.4), dur: 2.0 + (car.phase % 0.6) };
            car.lane = l;
          } else car.keepCd = 0.55;
        }
      }
      // Only while a police cruiser is giving chase does traffic move over:
      // cars ahead of the racer pick a free lane (or pull to the road edge away
      // from the chase) and steer over smoothly.
      if (car.dir > 0 && !car.chase) {
        const specY = stageSpec();
        const gapY = car.z - absZ;
        const reachY = car.worldW * specY.half / 2 + PLAYER_HALF;
        const dxY = G.playerX - car.offset;
        const threatened = !!G.chase && gapY > -400 && gapY < 4600 && Math.abs(dxY) < reachY + 0.36 && G.speed > car.speed * 0.55;
        if (threatened && car.yieldTarget == null && !car.chg) {
          const cur = car.lane, yLo = laneStart(), yHi = laneTop();
          const opts = dxY < 0 ? [cur + 1, cur - 1, cur + 2, cur - 2] : [cur - 1, cur + 1, cur - 2, cur + 2];
          let best = -1;
          for (const l of opts) {
            if (l < yLo || l > yHi) continue;
            if (laneBlocked(l, car.z) || laneBlocked(l, car.z + 1100)) continue;
            const lx = laneCenterX(specY, l);
            if (Math.abs(lx - G.playerX) < reachY + 0.05 || Math.abs(lx) > specY.half * 0.9) continue;
            if (laneBusy(car, l, 1500)) continue;
            best = l; break;
          }
          if (best >= 0) {
            car.lane = best; car.mergedFor = null;
            car.yieldTarget = laneCenterX(specY, best);
            car.yielding = true;
          } else {
            // No free lane: pull to the side away from the player and lift off.
            const limY = specY.half * 0.94;
            const sgn = dxY >= 0 ? -1 : 1;
            let tY = car.baseOffset + sgn * 0.3;
            if (Math.abs(tY) > limY) tY = car.baseOffset - sgn * 0.18;
            tY = clamp(tY, -limY, limY);
            if (Math.abs(tY - car.baseOffset) > 0.03) { car.yieldTarget = tY; car.yielding = true; }
          }
        }
        if (car.yielding && car.yieldTarget != null && !car.chg) {
          car.baseOffset += (car.yieldTarget - car.baseOffset) * Math.min(1, dt * 5.5);
          if (Math.abs(car.baseOffset - car.yieldTarget) < 0.012) { car.baseOffset = car.yieldTarget; car.yielding = false; car.yieldTarget = null; }
        }
      }
      car.z += car.speed * car.dir * dt;
      // Oncoming traffic never drives into a zipper-barrier stretch: the
      // barrier has taken that carriageway, so oncoming cars leave the road at
      // the zone edge (the far end of the works zone from the player's side).
      if (car.dir < 0 && zipOpenAt(car.z)) { G.cars.splice(i, 1); continue; }
      // Same-direction cars sway gently inside their lane; oncoming cars hold their line.
      const sway = Math.sin(G.timeElapsed * car.weaveFreq + car.phase) * car.weaveAmp;
      const lim = stageSpec().half * 0.855;
      car.offset = clamp(car.baseOffset + sway + (car.dir > 0 ? car.kick : 0), -lim, lim);
      // Cars already in a coned lane move over to the next open lane: one lane
      // at a time, steering across smoothly, never across the player's nose,
      // and only once the target lane is clear of other traffic.
      if (car.dir > 0) {
        for (let zi = 0; zi < G.zones.length; zi++) {
          const zn = G.zones[zi];
          if (zn.type !== 'cones' || car.lane !== zn.lane) continue;
          const reach = Math.max(5600, car.speed * 1.15);
          if (car.z > zn.z0 - reach && car.z < zn.z1 + 100 && car.mergedFor !== zn.z0) {
            const spec = stageSpec(), urgent = car.z > zn.z0 - 1700;
            const pdz = car.z - absZ, cLo = laneStart(), cHi = laneTop();
            const opts = [car.lane + 1, car.lane - 1, car.lane + 2, car.lane - 2];
            for (let oi = 0; oi < opts.length; oi++) {
              const l = opts[oi];
              if (l < cLo || l > cHi || laneBlocked(l, car.z) || laneBlocked(l, car.z + reach)) continue;
              if (!urgent && laneBusy(car, l, 2000)) continue;
              // Check every lane the car crosses, including the player's lane.
              const step = l > car.lane ? 1 : -1;
              let okLane = true;
              for (let k = car.lane + step; ; k += step) {
                if (!urgent && k !== l && laneBusy(car, k, 1700)) { okLane = false; break; }
                if (pdz > -2600 && pdz < 5200 && Math.abs(laneCenterX(spec, k) - G.playerX) < spec.laneW * 0.82) { okLane = false; break; }
                if (k === l) break;
              }
              if (!okLane) continue;
              car.mergedFor = zn.z0; car.lane = l; car.chg = null;
              car.yieldTarget = laneCenterX(spec, l); car.yielding = true;
              break;
            }
          }
        }
      }
      // Cars already in a lane that a median time-toll lane takes move over to
      // the next open lane, the same way they leave a coned lane.
      if (car.dir > 0 && !car.chg) {
        const specT = stageSpec();
        if (Math.abs(laneCenterX(specT, car.lane)) < XLANE * 0.5 + 0.18) {
          for (let gi = 0; gi < G.timeGates.length; gi++) {
            const g = G.timeGates[gi], reach = Math.max(9000, car.speed * 1.7);
            if (car.z <= g.z0 - reach || car.z >= g.z1 + 100 || car.mergedFor === g.z0) continue;
            const pdz = car.z - absZ, tLo = laneStart(), tHi = laneTop(), opts = [car.lane + 1, car.lane - 1, car.lane + 2, car.lane - 2];
            for (let oi = 0; oi < opts.length; oi++) {
              const l = opts[oi];
              if (l < tLo || l > tHi || laneBlocked(l, car.z) || laneBlocked(l, car.z + 2600)) continue;
              if (car.z < g.z0 - 1700 && laneBusy(car, l, 1800)) continue;
              if (pdz > -2600 && pdz < 5200 && Math.abs(laneCenterX(specT, l) - G.playerX) < specT.laneW * 0.82) continue;
              car.mergedFor = g.z0; car.lane = l; car.chg = null;
              car.yieldTarget = laneCenterX(specT, l); car.yielding = true;
              break;
            }
          }
        }
      }
      if (!car.passed && car.z < absZ - 420) {
        car.passed = true;
        if (G.crash <= 0) {
          const oncoming = car.dir < 0;
          if (car.spriteKey === 'police') G.score += oncoming ? 500 : 400;
          else G.score += oncoming ? (G.turboActive ? 400 : 250) : (G.turboActive ? 200 : 100);
          audio.sfxPass();
          const gapX = Math.abs(G.playerX - car.offset) - (car.worldW * stageSpec().half / 2 + PLAYER_HALF);
          if (gapX >= 0 && gapX < 0.13 && G.nearMissCd <= 0) {
            G.nearMissCd = 0.3;
            G.runStats.nearMisses++;
            anHot('n', G.position + PLAYER_Z);
            audio.sfxWhoosh(oncoming);
            if (!oncoming && Math.random() < 0.35) audio.sfxHorn();
          }
        }
      }
      if (car.z < absZ - 2800) G.cars.splice(i, 1);
    }
    // Police siren and alert: loudest when a cruiser is close ahead.
    let siren = 0;
    for (const car of G.cars) {
      if (car.spriteKey !== 'police') continue;
      if (car.chase) { siren = Math.max(siren, 0.92); continue; }
      const gap = car.z - absZ;
      if (gap > -700 && gap < 25000) siren = Math.max(siren, Math.min(1, Math.max(0, 1 - gap / 25000)));
      if (!car.alerted && gap > 0 && gap < 17000 && !G.msg && G.crash <= 0 && G.state === 'playing') {
        car.alerted = true;
        flashMessage(car.dir < 0 ? 'POLICE AHEAD!' : 'POLICE PATROL!', '#8fd4ff', 1.1, 2, 56);
      }
    }
    G.siren = siren;
    spawnTraffic(absZ);
  }

  function triggerWallCrash(msg, gx, halfW, median) {
    if (G.state === 'attract') return;   // demo runs never take a crash
    if (G.crash > 0) return;
    const spec = stageSpec();
    if (gx == null) gx = spec.fork;
    const dir = G.playerX >= gx ? 1 : -1;
    G.crash = G.crashMax = Math.max(0.6, DIFFS[G.difficulty].crash - 0.05); G.spinDir = dir;
    G.speed = Math.max(MAX_SPEED * 0.12, G.speed * 0.32);
    G.turboActive = false; G.turboCharge = 0; G.turboPrime = 0; G.shake = 1; G.slideX = 0;
    G.runStats.crashes++;
    anHot('c', G.position + PLAYER_Z);
    G.playerX = clamp(gx + dir * ((halfW || 0.26) + 0.06), -spec.half - 0.9, spec.half + 0.9);
    spawnSparks(W / 2, 152, 22);
    audio.sfxCrash();
    flashMessage(msg || 'CRASH!', '#ff9a62', 0.95, 2, 64);
  }

  // Solid road furniture at the player's position: gore noses (one or two) and
  // the raised median barrier of two-way stages.
  function goreHit(surf, x, spec) {
    const gw = 0.013;
    if (surf.gore1 > 0 && Math.abs(x - surf.gorX * spec.half) < surf.gore1 * spec.half + gw) return { x: surf.gorX * spec.half, hw: surf.gore1 * spec.half + gw, median: false };
    if (surf.g2a > 0 && Math.abs(x - surf.g2x * spec.half) < surf.g2a * spec.half + gw) return { x: surf.g2x * spec.half, hw: surf.g2a * spec.half + gw, median: false };
    if (surf.mbar != null) return Math.abs(x - surf.mbar * spec.half) < 0.086 ? { x: surf.mbar * spec.half, hw: 0.086, median: true, zip: true } : null;
    if (surf.median && Math.abs(x - spec.divider) < 0.086) return { x: spec.divider, hw: 0.086, median: true };
    return null;
  }

  // Surface hazards under the player: ice patches, flood sheets and cone lines.
  // A cone hit knocks the cone off the road and slows the car for a moment:
  // the car keeps control and never stops, so a cone line costs time.
  const CONE_SLOW_T = 1.1, CONE_SPEED_CAP = 0.42;
  function hitCone(zn, coneZ) {
    if (G.state === 'attract') return;   // demo runs never take a hit
    const spec = stageSpec();
    const c = laneCenterX(spec, zn.lane);
    const dir = G.playerX >= c ? 1 : -1;
    if (!zn.down) zn.down = [];
    zn.down.push(coneZ);
    // knock the cone sprite off the road; rebuildZoneMaps keeps it down
    if (G.zoneMap) {
      const arr = G.zoneMap.get(Math.floor(coneZ / SEG_LEN));
      if (arr) for (const it of arr) if (it.key === 'cone' && Math.abs(it.z - coneZ) < 1) it.knocked = true;
    }
    G.speed = Math.min(G.speed, Math.max(MAX_SPEED * 0.26, G.speed * 0.72));
    G.coneSlow = CONE_SLOW_T;
    G.turboActive = false; G.turboPrime = 0; G.turboCharge = Math.max(0, G.turboCharge - 0.12);
    G.shake = Math.max(G.shake, 0.5);
    // one small shove per cone line, so a long line never walks the car off
    // its lane or into the median
    if (!zn.nudged) { zn.nudged = true; G.playerX = clamp(G.playerX + dir * 0.03, -spec.half + 0.12, spec.half - 0.12); }
    for (let k = 0; k < 2 && G.flyCones.length < 8; k++) {
      G.flyCones.push({
        x: W / 2 + dir * (4 + Math.random() * 9) + (Math.random() * 10 - 5), y: 148 + Math.random() * 6,
        vx: dir * (24 + Math.random() * 66) + (Math.random() * 20 - 10), vy: -(132 + Math.random() * 84),
        rot: Math.random() * 6.28, vr: dir * (6 + Math.random() * 8), sc: 1.7 + Math.random() * 0.9,
        life: 1.15 + Math.random() * 0.25, bounces: 0
      });
    }
    spawnSparks(W / 2 + dir * 6, 152, 8);
    audio.sfxCone();
    flashMessage('CONES! SLOWED', '#ffb04a', 0.85, 2, 64);
  }
  // Knocked cones tumble up over the car, bounce twice and fade.
  function updateFlyCones(dt) {
    const arr = G.flyCones;
    for (let i = arr.length - 1; i >= 0; i--) {
      const f = arr[i];
      f.life -= dt;
      f.vy += 520 * dt;
      f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
      if (f.y > 170 && f.vy > 0 && f.bounces < 2) { f.y = 170; f.vy *= -0.36; f.vx *= 0.62; f.vr *= 0.55; f.bounces++; }
      if (f.life <= 0 || f.y > 205 || f.x < -28 || f.x > W + 28) arr.splice(i, 1);
    }
  }
  function drawFlyCones() {
    const spr = Art.SPR.cone, arr = G.flyCones;
    if (!spr || !arr.length) return;
    for (let i = 0; i < arr.length; i++) {
      const f = arr[i], w = Math.round(8 * f.sc), h = Math.round(12 * f.sc);
      ctx.save();
      ctx.globalAlpha = clamp(f.life / 0.3, 0, 1);
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.rotate(f.rot);
      ctx.drawImage(spr.canvas, -(w >> 1), -(h >> 1), w, h);
      ctx.restore();
    }
  }
  // Pickups (time and turbo on storm stages).
  function updatePickups(absZ) {
    for (const p of G.pickups) {
      if (p.taken || G.crash > 0) continue;
      const dz = absZ - p.z;
      if (dz < -180 || dz > 300) continue;
      if (Math.abs(G.playerX - p.x) > 0.30) continue;
      p.taken = true;
      if (p.kind === 'time') {
        G.time += 10; G.score += 150;
        flashMessage('+10 SEC', '#8fe08a', 0.9, 2, 64); audio.sfxPickup();
      } else {
        G.turboCharge = 1; G.turboPrime = 1; G.turboActive = true; G.score += 150;
        flashMessage('ROCKET!', '#bfeaff', 0.9, 2, 64); audio.sfxTurbo();
        G.shake = Math.max(G.shake, 0.3);
      }
    }
  }
  function updateSurface() {
    const absZ = G.position + PLAYER_Z;
    const spec = stageSpec();
    let water = false, oil = false;
    for (const zn of G.zones) {
      if (zn.type === 'cones') continue;
      if (absZ < zn.z0 || absZ > zn.z1) continue;
      let hit = false;
      for (const l of zn.lanes) {
        if (Math.abs(G.playerX - laneCenterX(spec, l)) < spec.laneW * 0.5 + 0.02) { hit = true; break; }
      }
      if (!hit) continue;
      if (zn.type === 'oil') oil = true; else water = true;
      if (!zn.seen) {
        zn.seen = true;
        if (zn.type === 'oil') { flashMessage('OIL SLICK!', '#d8c8f0', 1.1, 2, 58); audio.sfxIce(); }
        else { flashMessage(zn.log ? 'FLOODED DIP!' : 'WATER SPRAY!', '#bfe4f4', 1.0, 2, 58); audio.sfxSplash(); }
      }
      // Log ramp: hit the flooded dip fast and the car jumps the log.
      if (zn.log && G.crash <= 0 && !G.jumpActive && G.speed > MAX_SPEED * 0.45 && absZ <= zn.z0 + 1100) {
        G.jumpActive = true; G.jumpVy = 210; G.jumpH = Math.max(G.jumpH, 2);
        audio.sfxJump();
        flashMessage('LOG JUMP!', '#ffe08a', 0.9, 2, 62);
      }
    }
    G.inWater = water; G.onOil = oil;
    if (G.crash <= 0 && G.grace <= 0 && !G.jumpActive) {
      for (const zn of G.zones) {
        if (zn.type !== 'cones') continue;
        if (absZ < zn.z0 - 40 || absZ > zn.z1 + 40) continue;
        if (Math.abs(G.playerX - laneCenterX(spec, zn.lane)) > spec.laneW * 0.5 + 0.02) continue;
        // the first cone still standing at the nose of the car goes flying
        let hit = 0;
        for (let z = zn.z0 + 120; z < zn.z1; z += 220) {
          if (zn.down && zn.down.indexOf(z) >= 0) continue;
          const dz = absZ - z;
          if (dz >= -40 && dz < 300) { hit = z; break; }
        }
        if (hit) { hitCone(zn, hit); break; }
      }
    }
  }

  // Corner arrow boards stand beside the road: clip one and it knocks away.
  function knockSigns(seg) {
    if (!seg || !seg.sprites) return;
    const spec = stageSpec();
    for (let i = seg.sprites.length - 1; i >= 0; i--) {
      const s = seg.sprites[i];
      if (s.knocked || (s.key !== 'arrowL' && s.key !== 'arrowR')) continue;
      if (Math.abs(G.playerX - s.offset * spec.half) > 0.22) continue;
      s.knocked = true;
      G.shake = Math.max(G.shake, 0.22);
      audio.sfxPass();
      const dir = s.offset < 0 ? -1 : 1;
      for (let k = 0; k < 8; k++) {
        G.particles.push({ x: W / 2 + dir * (84 + Math.random() * 28), y: 130 + Math.random() * 22, vx: dir * (30 + Math.random() * 120), vy: -40 - Math.random() * 110, grav: 260, life: 0.3 + Math.random() * 0.25, maxLife: 0.55, col: k % 2 ? '#e8b63e' : '#98a4a8', size: 2 });
      }
    }
  }

  // Championship points 9-6-4-2-1: the player plus the four rivals score after
  // every stage. The player goes into the line-up at the place just earned.
  function awardChamp(place, playerZ) {
    if (!G.champ) G.champ = { round: 0, pts: CHAMP_NAMES.map(() => 0), last: null };
    const rivals = G.rivals || [];
    const done = rivals.filter(rv => rv.finishOrder > 0).sort((a, b) => a.finishOrder - b.finishOrder);
    const others = rivals.filter(rv => !rv.finishOrder).sort((a, b) => b.rz - a.rz);
    if (playerZ != null) {
      const p = 1 + rivals.filter(rv => rv.finishOrder > 0 || rv.rz > playerZ).length;
      place = p;
    }
    const lineup = done.concat(others);
    lineup.splice(clamp(place - 1, 0, lineup.length), 0, { player: true });
    const stagePts = new Array(CHAMP_NAMES.length).fill(0);
    for (let i = 0; i < lineup.length && i < CHAMP_PTS.length; i++) {
      const who = lineup[i];
      const idx = who.player ? 0 : 1 + rivals.indexOf(who);
      if (idx < 0 || idx >= CHAMP_NAMES.length) continue;
      stagePts[idx] = CHAMP_PTS[i];
      G.champ.pts[idx] += CHAMP_PTS[i];
    }
    G.champ.round = Math.max(G.champ.round, legNo());
    G.champ.last = { stage: legNo(), name: G.stage.name, rows: CHAMP_NAMES.map((nm, i) => ({ name: nm, pts: stagePts[i], total: G.champ.pts[i] })) };
  }
  // Championship table state is no longer used (each stage clears straight to
  // the next main stage), kept as a safe no-op for old input handlers.
  function leaveStandings() {
    if (G.state === 'standings') { G.state = 'playing'; G.standT = 0; }
  }
  // Start a stage after the track sheet: own music track first (or the chosen
  // radio station), the GO beep and the start-light flash.
  function stageMusicStart() {
    const radio = SETTINGS.radio | 0;
    const n = audio.trackCount;
    if (radio > n) audio.stopMusic();
    else audio.startMusic(radio >= 1 ? radio - 1 : G.stage.track);
  }
  function beginStage() {
    if (G.state !== 'track') return;
    G.state = 'playing'; G.goT = 0; G.speed = 0; G.trackT = 0;
    anRun();
    stageMusicStart();
    audio.sfxStart();
  }

  function triggerStageFinish() {
    const def = G.stage;
    const routePlan = { stage: G.stageIndex, choices: G.plan.choices.slice(), taken: G.plan.taken.slice() };
    // Only this stage's picks (stage name and fork names) for the clear sheet.
    const stageRoute = G.routeLog.slice(Math.max(0, G.routeLog.lastIndexOf(def.name)));
    G.jumpActive = false; G.jumpH = 0; G.jumpVy = 0; G.crash = 0; G.grace = 0; G.coneSlow = 0; G.flyCones = [];
    G.turboActive = false; G.turboCharge = 0; G.turboPrime = 0; G.msg = null; G.siren = 0; G.chase = null; G.bustMsg = false;
    if (G.stageT > 0.5) G.runStats.stageTimes.push(G.stageT);
    // Clearing a main stage in a race run unlocks the matching bonus stage.
    if (G.practice == null && !G.bonus && G.stageIndex < MAIN_STAGE_COUNT) unlockStage(MAIN_STAGE_COUNT + G.stageIndex);
    if (G.practice != null) {
      const bonus = Math.floor(Math.max(0, G.time)) * 100;
      G.score += bonus;
      recordBest();
      G.result = { practice: true, stageName: def.name, bonus: bonus, score: Math.floor(G.score), timeLeft: Math.max(0, G.time), stageTime: G.stageT, topSpeed: Math.round(G.runStats.topSpeed), crashes: G.runStats.crashes, nearMisses: G.runStats.nearMisses, difficulty: DIFFS[G.difficulty].name, routePlan: routePlan };
      G.state = 'win'; G.finishT = 0;
      audio.stopMusic(); audio.sfxWin();
      return;
    }
    // Every route of the stage ends here at the one shared finish line.
    const place = 1 + G.rivals.filter(rv => rv.finishOrder > 0).length;
    const racers = Math.max(1, G.rivals.length + 1);
    const podBonus = place === 1 ? 3000 : place === 2 ? 2000 : place === 3 ? 1000 : 0;
    if (G.bonus) {
      // Bonus stage clear: a single-stage race result, separate from the
      // four-stage championship and its points.
      const timeBonus = Math.floor(Math.max(0, G.time)) * 100;
      const stageBonus = 1500 + podBonus;
      G.position = Math.min(G.position, G.finishZ - PLAYER_Z + 30);
      G.speed = Math.min(G.speed, MAX_SPEED * 0.78);
      G.score += stageBonus + timeBonus;
      recordBest();
      G.result = {
        bonusClear: true, stageName: def.name, bonus: timeBonus + stageBonus, podBonus: podBonus,
        score: Math.floor(G.score), timeLeft: Math.max(0, G.time), stageTime: G.stageT,
        place: place, racers: racers, podium: place <= 3, difficulty: DIFFS[G.difficulty].name,
        topSpeed: Math.round(G.runStats.topSpeed), crashes: G.runStats.crashes, nearMisses: G.runStats.nearMisses, routePlan: routePlan
      };
      G.state = 'win'; G.finishT = 0; G.pendingExtend = 0;
      audio.stopMusic(); audio.sfxWin();
      return;
    }
    awardChamp(place, G.position + PLAYER_Z);
    const standing = CHAMP_NAMES.map((nm, i) => ({ name: nm, pts: G.champ.pts[i] })).sort((a, b) => b.pts - a.pts || (a.name === 'YOU' ? -1 : b.name === 'YOU' ? 1 : 0));
    const final = isFinalStage();
    const stageBonus = 1500 + podBonus + legNo() * 300;
    G.score += stageBonus;
    if (final) {
      G.position = Math.min(G.position, G.finishZ - PLAYER_Z + 30);
      G.speed = Math.min(G.speed, MAX_SPEED * 0.78);
      const bonus = Math.floor(Math.max(0, G.time)) * 100;
      G.score += bonus;
      recordBest();
      G.result = {
        champ: standing.map(s => s.name + ' ' + s.pts).join('  '), champPlace: standing.findIndex(s => s.name === 'YOU') + 1,
        bonus: bonus + stageBonus, podBonus: podBonus, score: Math.floor(G.score), timeLeft: Math.max(0, G.time), route: G.routeLog.slice(),
        stages: MAIN_STAGE_COUNT, place: place, racers: racers, podium: place <= 3,
        difficulty: DIFFS[G.difficulty].name,
        topSpeed: Math.round(G.runStats.topSpeed), crashes: G.runStats.crashes, nearMisses: G.runStats.nearMisses,
        stageTimes: G.runStats.stageTimes.slice(), routePlan: routePlan
      };
      G.state = 'win'; G.finishT = 0; G.pendingExtend = 0;
      audio.stopMusic(); audio.sfxWin();
      return;
    }
    // Stage clear sheet, then the next main stage starts from its own grid.
    G.pendingExtend = DIFFS[G.difficulty].extend;
    G.result = {
      stageClear: true, stageName: def.name, stageNo: legNo(), podium: place <= 3, place: place, racers: racers,
      bonus: stageBonus, podBonus: podBonus, score: Math.floor(G.score), timeLeft: Math.max(0, G.time),
      route: stageRoute, extend: G.pendingExtend, nextName: (STAGE_DEFS[G.stageIndex + 1] || {}).name || '',
      champ: standing.map(s => s.name + ' ' + s.pts).join('  '), champPlace: standing.findIndex(s => s.name === 'YOU') + 1,
      difficulty: DIFFS[G.difficulty].name, routePlan: routePlan
    };
    G.state = 'stageclear'; G.stageClearT = 0; G.finishT = 0;
    audio.stopMusic(); audio.sfxStageClear();
  }

  function triggerGameOver() {
    G.time = 0; G.state = 'gameover'; G.finishT = 0;
    const prog = clamp((G.position + PLAYER_Z) / Math.max(1, G.finishZ), 0, 1);
    G.result = { stage: legNo(), stageName: G.stage.name, score: Math.floor(G.score), practice: G.practice != null, bonus: !!G.bonus, topSpeed: Math.round(G.runStats.topSpeed), crashes: G.runStats.crashes, nearMisses: G.runStats.nearMisses, progress: prog, place: G.place, racers: G.racers, difficulty: DIFFS[G.difficulty].name, continues: G.continues, route: G.routeLog.slice() };
    G.turboActive = false; G.turboCharge = 0; G.turboPrime = 0; G.crash = 0; G.msg = null; G.bustMsg = false;
    recordBest();
    G.speed = Math.min(G.speed, MAX_SPEED * 0.45);
    audio.stopMusic(); audio.sfxGameOver();
  }

  // ---------------- update ----------------
  function update(dt) {
    if (G.state === 'paused') return;
    G.frame++;
    G.timeElapsed += dt;
    // Route analytics are flushed to localStorage at most every 1.5 s.
    if (G.anDirty && (G.anFlushT = (G.anFlushT || 0) - dt) <= 0) { G.anFlushT = 1.5; anFlush(); }
    // The menus (title, car select, practice list, options) keep the title
    // theme playing once the audio context is running.
    if ((G.state === 'title' || G.state === 'carselect' || G.state === 'practice' || G.state === 'options') && audio.ctx && !audio.musicPlaying && !SETTINGS.muted) audio.startMusic(0);
    // The attract demo keeps the stage theme once sound is live (for example
    // when the audio context resumes after the demo has already started).
    if (G.state === 'attract' && audio.isLive() && !audio.musicPlaying && !SETTINGS.muted && (SETTINGS.radio | 0) <= audio.trackCount) { audio.setPaused(false); stageMusicStart(); }
    if (G.state === 'practice') {
      if (G.selLockT > 0) G.selLockT = Math.max(0, G.selLockT - dt);
      updatePracticeWorld(dt);
      return;
    }
    // STAGE MAP is a still screen: the clock runs for blink, nothing else.
    if (G.state === 'map') return;
    if (G.state === 'options') { if (G.selLockT > 0) G.selLockT = Math.max(0, G.selLockT - dt); return; }
    if (G.state === 'intro') {
      // Boot splash: if sound is not unlocked yet, hold the first card until
      // the first key or tap (or run silently when muted or with no Web Audio).
      if (!G.introMusic && !SETTINGS.muted) {
        if (audio.isLive()) { G.introMusic = true; G.introWait = false; G.introT = 0; audio.startSplash(); }
        else if (audio.ctx) { G.introWait = true; return; }
        else { G.introMusic = true; }
      }
      G.introT += dt; if (G.introT >= INTRO_DUR) endIntro(false); return;
    }
    if (G.state === 'track') { G.trackT += dt; if (G.trackT > 3.0) beginStage(); return; }
    if (G.state === 'standings') {
      G.standT += dt; updateParticles(dt); G.shake = Math.max(0, G.shake - dt * 2.8);
      if (G.standT > 3.2) leaveStandings();
      return;
    }

    if (G.state === 'title' || G.state === 'carselect') {
      G.speed = 4300;
      G.position += G.speed * dt;
      const loop = (G.segments.length - 38) * SEG_LEN;
      if (G.position >= loop) G.position -= loop;
      G.playerX = (G.startX || 0) + Math.sin(G.timeElapsed * 0.43) * (G.startX ? 0.09 : 0.3);
      G.steerVis = 0;
      // The menu backdrop shows the stage, era and segment picked in STAGE
      // SELECT: the skyline view and the world come from the preview.
      const pv = previewView(G.preview.sec);
      if (G.sky.cur !== pv || G.sky.prev !== pv) { G.sky.prev = pv; G.sky.cur = pv; G.sky.t = 1; }
      if (G.era.cur !== G.preview.era || G.era.prev !== G.preview.era || !G.assets) {
        G.era.cur = G.preview.era; G.era.prev = G.preview.era; G.era.t = 1; G.assets = eraAssets(G.preview.era);
      }
      const seg = findSegment(G.position + PLAYER_Z);
      G.bgOffset += stageCurve(seg) * (G.speed / MAX_SPEED) * dt * 78;
      updateSky(dt);
      updateParticles(dt);
      return;
    }

    if (G.state === 'stageclear') {
      G.stageClearT += dt;
      updateParticles(dt);
      G.shake = Math.max(0, G.shake - dt * 3);
      // Roll on to the next main stage automatically after the sheet.
      if (G.stageClearT > 4.2 || (G.stageClearT > 1.2 && (keys.gas || keys.up || gpad.gas))) nextStageSheet();
      return;
    }

    if (G.state === 'gameover' || G.state === 'win') {
      G.finishT += dt;
      G.shake = Math.max(0, G.shake - dt * 3);
      G.steerVis *= Math.exp(-dt * 4);
      G.speed = Math.max(0, G.speed - MAX_SPEED * 0.35 * dt);
      const limit = Math.max(0, G.finishZ - PLAYER_Z - 320);
      G.position = Math.min(limit, G.position + G.speed * dt);
      updateParticles(dt);
      if (G.state === 'win' && G.practice == null) {
        // Ending theme after the win jingle; a bonus clear returns to its own track.
        G.endingT += dt;
        if (!G.endingStarted && G.endingT > 1.3 && audio.ctx && !SETTINGS.muted) {
          G.endingStarted = true;
          audio.startMusic(G.bonus ? G.stage.track : audio.endingTrack);
        }
      } else if (G.state === 'gameover' && G.practice == null) {
        if (G.finishT > 2.0 && audio.ctx && !audio.musicPlaying && !SETTINGS.muted) stageMusicStart();
      }
      return;
    }

    // ---- playing ----
    const spec = stageSpec();
    G.goT += dt;
    if (G.msg) {
      G.msg.t += dt;
      if (G.msg.t >= G.msg.dur) {
        G.msg = null;
        if (G.bustMsg) { G.bustMsg = false; flashMessage('BUSTED! -1.5 SEC', '#ff9a62', 1.3, 2, 58); }
      }
    }
    if (G.placeMsgCd > 0) G.placeMsgCd -= dt;
    if (G.nearMissCd > 0) G.nearMissCd -= dt;
    G.stageT += dt;
    updateSurface();
    if (G.crash > 0) {
      G.crash -= dt;
      if (G.crash <= 0) { G.crash = 0; G.grace = 0.45; }
    }
    if (G.grace > 0) G.grace -= dt;
    if (G.coneSlow > 0) G.coneSlow = Math.max(0, G.coneSlow - dt);
    if (G.fadeT > 0) G.fadeT = Math.max(0, G.fadeT - dt);
    if (G.eraFlash > 0) G.eraFlash = Math.max(0, G.eraFlash - dt);
    G.shake = Math.max(0, G.shake - dt * 2.8);

    const playerSeg = findSegment(G.position + PLAYER_Z);
    updateSky(dt);
    const speedPct = G.speed / MAX_SPEED;
    const attract = G.state === 'attract';
    let steer, gas, brake;
    if (attract) {
      // Attract demo: the AI driver plans a clear lane and avoids all traffic.
      const ai = attractDrive(dt);
      steer = ai.steer; brake = ai.brake; gas = ai.gas;
    } else {
      steer = ((keys.right || gpad.r) ? 1 : 0) - ((keys.left || gpad.l) ? 1 : 0);
      gas = keys.up || keys.gas || gpad.gas;
      brake = keys.down || keys.brake || gpad.brake;
    }
    // Wheel view: the steering pose eases in slowly, so the car rolls through
    // five rear-quarter poses one by one like Lotus Turbo Challenge: about 26
    // frames from straight to full lock at 60 Hz (pose 1 after 4 frames, then
    // 9, 13, 18 and the deep 3/4 pose after 22). Grip, speed and acceleration
    // do not change.
    {
      const dv = steer - G.steerVis;
      const dvMax = dt / 0.42;
      G.steerVis += clamp(dv, -dvMax, dvMax);
    }

    // Lotus-style camera: the horizon pitches with the hill ahead and rolls into
    // the bend, while the road sways under the car only when the player steers.
    {
      let sl = 0;
      const sn = G.segments.length;
      for (let k = 0; k < 8; k++) {
        const sg = G.segments[Math.min(sn - 1, playerSeg.index + k)];
        sl += (sg.p2.world.y - sg.p1.world.y) / SEG_LEN;
      }
      sl /= 8;
      const camSp = clamp(G.speed / MAX_SPEED, 0, 1);
      G.camHy += (clamp(sl * 46, -12, 12) * camSp - G.camHy) * Math.min(1, dt * 4.2);
      G.camRoll += (clamp(-stageCurve(playerSeg) * 0.0075, -0.024, 0.024) * camSp - G.camRoll) * Math.min(1, dt * 4.6);
    }

    let dx = dt * 2.5 * Math.min(1.15, speedPct + 0.08);
    // A rocket at full thrust is hard to steer, as in OutRun 2019. The car
    // stays controllable, but tight lane changes need planning.
    if (G.turboActive) dx *= 0.62;
    if (G.onOil && G.crash <= 0) {
      // Oil slicks: light steering and the car keeps sliding the way it was turning.
      dx *= 0.5;
      if (steer !== 0) G.slideX += steer * 1.35 * dt * 0.75;
    }
    if (G.crash <= 0) {
      // Full player control: the road curve never pulls the car sideways.
      // Only the steering input and oil slide move the car across lanes.
      if (steer !== 0) G.playerX += steer * dx;
      G.playerX += G.slideX * dt;
    }
    G.slideX *= Math.exp(-dt * (G.onOil ? 1.2 : 2.6));
    // Fork hand-over glide: ease the car onto the lane beside the median when
    // the new stage is a two-way highway and the exit arrived on its left side.
    if (G.glide) {
      const gl = G.glide; gl.t += dt;
      const k = clamp(gl.t / gl.dur, 0, 1);
      const off = (gl.x1 - gl.x0) * ((-Math.cos(k * Math.PI) / 2) + 0.5);
      G.playerX += off - gl.off; gl.off = off;
      if (k >= 1) G.glide = null;
    }

    const spd0 = G.speed;
    const manual = SETTINGS.gearbox === 1;
    const lowGear = manual && G.gearLow;
    let top = G.turboActive ? BOOST_MAX : (lowGear ? MAX_SPEED * LOW_GEAR : MAX_SPEED);
    // Cone slowdown: the cap starts at 58% of top speed and eases back to 100%
    // over CONE_SLOW_T seconds.
    if (G.coneSlow > 0) top = Math.min(top, MAX_SPEED * (1 - CONE_SPEED_CAP * Math.min(1, G.coneSlow / CONE_SLOW_T)));
    if (G.crash > 0) {
      G.speed -= MAX_SPEED * 1.3 * dt;
      if (G.speed < 0) G.speed = 0;
    } else if (gas) {
      if (G.turboActive) G.speed += ACCEL * TURBO_KICK * dt;
      else {
        const cap = lowGear ? MAX_SPEED * LOW_GEAR : MAX_SPEED;
        if (G.speed < cap) G.speed = Math.min(cap, G.speed + ACCEL * (manual && !lowGear ? HIGH_ACCEL : 1) * dt);
      }
    } else if (brake) {
      G.speed += BRAKING * dt;
    } else {
      G.speed += DECEL * dt;
    }
    const limL = spec.half + (playerSeg.xl || 0), limR = spec.half + (playerSeg.xr || 0);
    const off = G.playerX < -limL || G.playerX > limR;
    G.offRoad = off && G.crash <= 0;
    if (off && G.speed > OFFROAD_LIMIT) G.speed += OFFROAD_DECEL * dt;
    if (G.inWater && !G.jumpActive && G.speed > MAX_SPEED * 0.3) G.speed -= MAX_SPEED * 0.14 * dt;
    if (G.speed > top) G.speed += (top - G.speed) * Math.min(1, dt * 5);
    G.speed = clamp(G.speed, 0, BOOST_MAX);
    // Throttle feel for the film pass: +1 at full gas, up to 1.5 in turbo.
    G.accelFx += (clamp((G.speed - spd0) / (ACCEL * dt), -1, 1.5) - G.accelFx) * Math.min(1, dt * 6);
    { const kmh = speedKmh(); if (kmh > G.runStats.topSpeed) G.runStats.topSpeed = kmh; }

    const LIMIT_L = limL + 1.0, LIMIT_R = limR + 1.0;
    if (G.playerX < -LIMIT_L) { G.playerX = -LIMIT_L; if (G.speed > OFFROAD_LIMIT) G.speed += OFFROAD_DECEL * dt; }
    if (G.playerX > LIMIT_R) { G.playerX = LIMIT_R; if (G.speed > OFFROAD_LIMIT) G.speed += OFFROAD_DECEL * dt; }
    const onRoad = G.playerX >= -limL && G.playerX <= limR;

    // OutRun 2019 rocket gauge. The rainbow band fills with speed (also at the
    // top of LOW gear). Once it is full, the white TURBO band fills in HIGH
    // gear and fires the rocket by itself. Lift the gas, tap the brake, leave
    // the road, crash or shift to LOW to end the boost; brake/off-road/LOW also
    // drain the rainbow charge, while a clean lift clears only the white band.
    if (G.crash <= 0) {
      const lowTop = MAX_SPEED * LOW_GEAR * 0.94;
      const canCharge = !attract && !off && gas &&
        (lowGear ? G.speed >= lowTop : G.speed >= MAX_SPEED * 0.94);
      if (G.turboActive) {
        if (!gas || brake || off || lowGear) {
          G.turboActive = false;
          G.turboPrime = 0;
          if (brake || off || lowGear) G.turboCharge = Math.max(0, G.turboCharge - dt * 0.6);
        }
      } else if (canCharge) {
        if (G.turboCharge < 1) {
          G.turboCharge = Math.min(1, G.turboCharge + dt / TURBO_CHARGE_TIME);
          G.turboPrime = 0;
        } else if (!lowGear) {
          G.turboPrime = Math.min(1, G.turboPrime + dt / TURBO_PRIME_TIME);
          if (G.turboPrime >= 1) {
            G.turboActive = true;
            audio.sfxTurbo();
            flashMessage('ROCKET BOOST!', '#bfeaff', 1.0, 2, 62);
            G.shake = Math.max(G.shake, 0.4);
          }
        } else {
          // LOW gear keeps the rainbow band but never fills the white band.
          G.turboPrime = 0;
        }
      } else {
        G.turboPrime = 0;
        const crawl = lowGear ? MAX_SPEED * LOW_GEAR * 0.5 : MAX_SPEED * 0.55;
        if (off || brake || lowGear || G.speed < crawl) G.turboCharge = Math.max(0, G.turboCharge - dt * 0.5);
        else if (!gas) G.turboCharge = Math.max(0, G.turboCharge - dt * 0.1);
      }
    } else {
      G.turboActive = false;
      G.turboPrime = 0;
      G.turboCharge = Math.max(0, G.turboCharge - dt * 2.2);
    }

    // Jump physics (log ramps and shortcut ramps).
    if (G.jumpActive) {
      G.jumpVy -= 490 * dt;
      G.jumpH += G.jumpVy * dt;
      if (G.jumpH <= 0) {
        G.jumpH = 0; G.jumpVy = 0; G.jumpActive = false;
        G.shake = Math.max(G.shake, 0.45);
        audio.sfxLand();
        spawnDust(true);
      }
    }
    // Mid-section secret ramp: the chevron strip over the ramp lanes eases the
    // car onto the sky bridge or into the tunnel when it is hit at speed. The
    // route ahead is rebuilt with the secret road in place.
    if (!G.jumpActive && G.crash <= 0 && playerSeg.sramp != null) {
      const sec = playerSeg.sramp;
      if (G.plan && !G.plan.taken[sec] && G.speed >= MAX_SPEED * 0.5 && G.playerX >= playerSeg.rampX0 - 0.02 && G.playerX <= playerSeg.rampX1 + 0.02) takeShortcut(sec);
    }
    // Bridge parapets and tunnel walls are solid: the deck holds the car in.
    // Touch the side at speed and it costs a crash, like clipping a wall.
    if (!attract && !G.jumpActive && G.crash <= 0 && G.grace <= 0 && playerSeg && (playerSeg.sky || playerSeg.tunnel)) {
      if (Math.abs(G.playerX) > spec.half - 0.02) {
        triggerWallCrash(playerSeg.sky ? 'BRIDGE RAIL!' : 'TUNNEL WALL!', (G.playerX < 0 ? -1 : 1) * spec.half * 0.82, 0.05, false);
      }
    }

    G.position += G.speed * dt;
    updateCars(dt);
    updateRivals(dt);
    maybeStartChase();
    if (G.place !== G.prevPlace) {
      if (G.placeMsgCd <= 0) {
        G.placeMsgCd = 0.9;
        if (G.place < G.prevPlace) { flashMessage('NOW ' + ordinal(G.place) + '!', '#ffe07a', 1.0, 2, 58); audio.sfxPass(); }
        else flashMessage('DROPPED TO ' + ordinal(G.place), '#ff9a62', 0.9, 2, 58);
      }
      G.prevPlace = G.place;
    }

    // Fork prompt and latch. The prompt appears FORK_APPROACH segments before
    // the gore nose and follows the corridor the car is in. At the nose the choice is
    // latched: the route ahead is rebuilt from that branch and the branch name
    // is logged. On two-way stages the oncoming lanes stay oncoming to the
    // finish, so the player only ever drives the lanes inside the chosen fork
    // corridor.
    if (G.routeMeta && G.position + PLAYER_Z >= G.forkZ && G.forkZ < 1e8) {
      const fk = nextOpenFork(G.routeMeta.forks);
      if (fk) {
        if (!G.route || G.route.fork !== fk.index) {
          G.route = { fork: fk.index, names: fk.names, arity: fk.arity, bounds: fk.geom.bounds, choice: 0 };
          audio.sfxPass();
        }
        G.route.choice = choiceOfX(fk.geom.bounds, G.playerX);
        if (G.position + PLAYER_Z >= fk.goreZ) {
          const side = G.route.choice;
          G.plan.choices[fk.index] = side;
          rebuildRoute();
          G.route = null;
          G.routeLog.push(fk.names[side]);
          G.score += 400;
          flashMessage(fk.names[side] + '!', G.stage.accent || '#ffe08a', 1.1, 2, 46);
          audio.sfxCheckpoint();
          G.placeMsgCd = 0;
        }
      }
    }
    // Gore noses and the median barrier are solid.
    if (!attract && G.crash <= 0 && G.grace <= 0 && !G.jumpActive) {
      const surf = findSegment(G.position + PLAYER_Z);
      const hit = goreHit(surf, G.playerX, spec);
      if (hit) triggerWallCrash(hit.zip ? 'MOVABLE BARRIER!' : hit.median ? 'MEDIAN CRASH!' : 'CRASH!', hit.x, hit.hw, hit.median);
    }

    if (attract) {
      // Demo: the car is eased around any traffic it is about to touch, and a
      // demo run never takes a crash.
      attractEvade(dt);
    } else if (G.crash <= 0 && G.grace <= 0 && !G.jumpActive) {
      collideCars();
      if (G.crash <= 0) collideSprites(playerSeg);
      knockSigns(playerSeg);
    }
    updateChase(dt);
    if (G.inWater && G.speed > 1500 && G.crash <= 0) {
      G.sprayT -= dt;
      if (G.sprayT <= 0) {
        G.sprayT = 0.025;
        for (let k = 0; k < 3; k++) {
          const side = k % 2 === 0 ? 1 : -1;
          G.particles.push({ x: W / 2 + G.steerVis * 4 + side * (14 + Math.random() * 10), y: 170 + Math.random() * 6, vx: side * (40 + Math.random() * 90), vy: -30 - Math.random() * 70, grav: 160, life: 0.22 + Math.random() * 0.25, maxLife: 0.5, col: (k === 1 ? '#ffffff' : '#cfe8f6'), size: Math.random() > 0.6 ? 2 : 1 });
        }
      }
    }

    if (off && G.speed > OFFROAD_LIMIT * 0.8 && G.crash <= 0) {
      G.dustT -= dt;
      if (G.dustT <= 0) { G.dustT = 0.035; spawnDust(false); }
    } else {
      G.dustT = 0;
    }

    if (G.crash <= 0 && onRoad) G.score += dt * 42 * (0.35 + speedPct) * (G.turboActive ? 2 : 1);

    // Pickups and tumbleweeds use the same distance as the surface check.
    updatePickups(G.position + PLAYER_Z);
    updateTimeGates(G.position + PLAYER_Z);
    // Mid-stage checkpoint gates: each gate adds time.
    for (const cp of G.checkpoints) {
      if (cp.done || G.position + PLAYER_Z < cp.z) continue;
      cp.done = true; G.time += cp.bonus; G.score += 300;
      flashMessage('CHECKPOINT +' + cp.bonus + ' SEC', '#9fe08a', 1.3, 2, 62);
      audio.sfxCheckpoint();
      G.shake = Math.max(G.shake, 0.2);
    }
    G.time -= dt;
    // A demo run that runs out of time restarts on a fresh demo instead of
    // showing the game over sheet.
    if (G.time <= 0) { if (attract) { startAttract(false); return; } triggerGameOver(); updateParticles(dt); return; }
    // Last ten seconds: one warning beep on every tick.
    if (G.time <= 10) {
      const sec = Math.ceil(G.time);
      if (sec !== G.lastWarnSec && sec >= 1) { G.lastWarnSec = sec; audio.sfxWarn(); }
    } else {
      G.lastWarnSec = -1;
    }

    G.bgOffset += stageCurve(playerSeg) * speedPct * dt * 78;
    updateParticles(dt);
    updateFlyCones(dt);

    if (attract) {
      // Attract demo: loop on the same stage at the finish (or after 75 s).
      if (G.position + PLAYER_Z >= G.finishZ || G.stageT > 75) { startAttract(false); return; }
      return;
    }
    if (G.position + PLAYER_Z >= G.finishZ) triggerStageFinish();
  }

  // ---------------- projection + road rendering ----------------
  function project(p, camX, camY, camZ, roadW, hy) {
    const c = p.camera, s = p.screen, w = p.world;
    c.x = w.x - camX; c.y = w.y - camY; c.z = w.z - camZ;
    const sc = CAM_DEPTH / c.z;
    s.scale = sc;
    s.x = Math.round(W / 2 + sc * c.x * W / 2 * CAM_XSCALE);
    s.y = Math.round(HORIZON_Y + (hy || 0) - sc * c.y * VIEW_H / 2 * CAM_YSCALE);
    s.w = Math.round(sc * roadW * W / 2 * CAM_XSCALE);
  }

  // ---------------- freeway barrier styles ----------------
  // Barrier material codes: 1 traditional grey W-beam, 2 blue guard rail,
  // 3 green guard rail, 4 poured concrete Jersey barrier. Every stage mixes
  // them in long runs along the road edge, and the two-way medians alternate
  // all four so no freeway reads as one flat concrete wall.
  const RAIL_PAL = {
    1: { hi: '#e2eaee', hi2: '#cfd9de', mid: '#93a1ac', mid2: '#84929d', lo: '#5c6974', post: '#4a555f', cap: '#f2efe4' },
    2: { hi: '#a8d4f6', hi2: '#8fc2ea', mid: '#3f7fbe', mid2: '#3371ad', lo: '#1f4f80', post: '#17395c', cap: '#d8ecfa' },
    3: { hi: '#b0e8b6', hi2: '#98dba2', mid: '#3f9a5a', mid2: '#348a4e', lo: '#1f6a3a', post: '#154d2a', cap: '#dcf4de' },
    4: { hi: '#f0ede2', hi2: '#e0dccd', mid: '#b9b3a2', mid2: '#a8a291', lo: '#7c7666', post: '#5c574b', cap: '#f2efe4' }
  };
  const RAIL_RUNS = { coralbay: [3, 1, 2, 1, 3], coast: [2, 1, 3, 2, 4], skyway: [2, 1, 4, 2, 3], paradox: [4, 1, 2, 4, 3], mesa: [4, 1, 4, 3], harbor: [2, 4, 1, 2], ridge: [1, 3, 4, 1], stormcoast: [2, 4, 3, 1] };
  const RAIL_RUN_LEN = 26;
  function railStyleAt(seg) {
    const pat = RAIL_RUNS[G.stage && G.stage.id] || [1, 1, 3];
    return pat[Math.floor((seg.index || 0) / RAIL_RUN_LEN) % pat.length];
  }
  function railPal(style) { return RAIL_PAL[style] || RAIL_PAL[1]; }

  // Landscaped motorway median for two-way stages: a low planted island on the
  // divider with pale concrete kerbs, grass, a clipped hedge, flowers and a
  // barrier along the traffic side. style 1..4 picks the barrier material
  // (grey W-beam, blue rail, green rail or concrete Jersey barrier). side is
  // the traffic side (+1 right / -1 left, mirrored on left-hand stages).
  // cap = 1 marks the first segment of a run with an amber and dark nose.
  function drawRail(cx1, y1, w1, cx2, y2, w2, style, idx, cap, side, endCap) {
    const parity = idx % 2 === 0;
    const ts = side || 1, st = 1 + (((style | 0) - 1 + 4) % 4), pal = railPal(st);
    const hw1 = Math.max(1, w1 * 0.07), hw2 = Math.max(1, w2 * 0.07);
    const h1 = Math.max(1, w1 * 0.05), h2 = Math.max(1, w2 * 0.05);
    const hh1 = Math.max(1, w1 * 0.06), hh2 = Math.max(1, w2 * 0.06);
    const L1 = cx1 - hw1, R1 = cx1 + hw1, L2 = cx2 - hw2, R2 = cx2 + hw2;
    // shadow on the tarmac at the foot of the island
    poly(ctx, L1 - hw1 * 0.35, y1, R1 + hw1 * 0.5, y1, R2 + hw2 * 0.5, y2, L2 - hw2 * 0.35, y2, '#222930');
    // low concrete kerbs: far side shaded, traffic side lit, darker at the foot
    poly(ctx, L1, y1 - h1, L1, y1, L2, y2, L2, y2 - h2, parity ? '#a8a28f' : '#9d9785');
    poly(ctx, R1, y1 - h1, R1, y1, R2, y2, R2, y2 - h2, parity ? '#c4beaa' : '#b8b29e');
    poly(ctx, R1, y1 - h1 * 0.3, R1, y1, R2, y2, R2, y2 - h2 * 0.3, '#8f8977');
    // planted top between the kerbs
    const top = (a, col) => poly(ctx, cx1 - hw1 * a, y1 - h1, cx1 + hw1 * a, y1 - h1, cx2 + hw2 * a, y2 - h2, cx2 - hw2 * a, y2 - h2, col);
    top(1, dither(parity ? '#63a54c' : '#579646', parity ? '#579646' : '#63a54c'));
    // clipped hedge rising above the kerb: side faces, sunlit top and leaf tips
    const f = 0.8;
    const hL1 = cx1 - hw1 * f, hR1 = cx1 + hw1 * f, hL2 = cx2 - hw2 * f, hR2 = cx2 + hw2 * f;
    const ty1 = y1 - h1 - hh1, ty2 = y2 - h2 - hh2;
    poly(ctx, hL1, ty1, hL1, y1 - h1, hL2, y2 - h2, hL2, ty2, st === 2 ? (parity ? '#3e7d37' : '#37722f') : (parity ? '#437f36' : '#3b7630'));
    poly(ctx, hR1, ty1, hR1, y1 - h1, hR2, y2 - h2, hR2, ty2, parity ? '#478a3c' : '#3f7f36');
    poly(ctx, hL1, ty1, hR1, ty1, hR2, ty2, hL2, ty2, parity ? '#74b75a' : '#66a950');
    poly(ctx, lerp(hL1, hR1, 0.55), ty1, hR1, ty1, hR2, ty2, lerp(hL2, hR2, 0.55), ty2, parity ? '#5c9f48' : '#519143');
    if (parity) poly(ctx, lerp(hL1, hR1, 0.14), ty1, lerp(hL1, hR1, 0.4), ty1, lerp(hL2, hR2, 0.4), ty2, lerp(hL2, hR2, 0.14), ty2, '#8cc66a');
    // flowers on the hedge top every fourth segment
    if (parity && idx % 4 === 0) {
      const fw = Math.max(1, Math.round(w1 * 0.022)), fh = Math.max(1, Math.round(w1 * 0.018));
      ctx.fillStyle = ['#f4d24e', '#f08a5a', '#f6f2e2'][(idx / 4 | 0) % 3];
      ctx.fillRect(Math.round(cx1 - fw * 0.5), Math.round(ty1 - fh * 0.2), fw, fh);
    }
    // barrier along the traffic side, low on the kerb
    const g1 = cx1 + ts * hw1 * 1.12, g2 = cx2 + ts * hw2 * 1.12, rw1 = Math.max(0.7, hw1 * 0.15), rw2 = Math.max(0.7, hw2 * 0.15);
    const rh1 = h1 * 1.05, rh2 = h2 * 1.05;
    if (st === 4) {
      // poured concrete Jersey barrier: tall pale cap, shaded face, damp base
      const cw1 = rw1 * 2.5, cw2 = rw2 * 2.5, ch1 = h1 * 2.0, ch2 = h2 * 2.0;
      poly(ctx, g1 - cw1, y1 - ch1, g1 + cw1, y1 - ch1, g2 + cw2, y2 - ch2, g2 - cw2, y2 - ch2, parity ? pal.hi2 : pal.mid);
      poly(ctx, g1 - cw1, y1 - ch1 * 0.26, g1 + cw1, y1 - ch1 * 0.26, g2 + cw2, y2 - ch2 * 0.26, g2 - cw2, y2 - ch2 * 0.26, pal.lo);
      poly(ctx, g1 - cw1 * 0.84, y1 - ch1 * 1.22, g1 + cw1 * 0.84, y1 - ch1 * 1.22, g2 + cw2 * 0.84, y2 - ch2 * 1.22, g2 - cw2 * 0.84, y2 - ch2 * 1.22, parity ? pal.hi : pal.cap);
      if (parity) poly(ctx, g1 + ts * cw1 * 0.55, y1 - ch1, g1 + ts * cw1, y1 - ch1, g2 + ts * cw2, y2 - ch2, g2 + ts * cw2 * 0.55, y2 - ch2, pal.post);
    } else {
      // W-beam guard rail, low on the kerb, on posts: bright top flange, shaded web, dark lower lip
      poly(ctx, g1 - rw1, y1 - rh1, g1 + rw1, y1 - rh1, g2 + rw2, y2 - rh2, g2 - rw2, y2 - rh2, parity ? pal.hi : pal.hi2);
      poly(ctx, g1 - rw1, y1 - rh1 * 0.62, g1 + rw1, y1 - rh1 * 0.62, g2 + rw2, y2 - rh2 * 0.62, g2 - rw2, y2 - rh2 * 0.62, parity ? pal.mid : pal.mid2);
      poly(ctx, g1 - rw1, y1 - rh1 * 0.3, g1 + rw1, y1 - rh1 * 0.3, g2 + rw2, y2 - rh2 * 0.3, g2 - rw2, y2 - rh2 * 0.3, pal.lo);
      if (parity) {
        const pw = Math.max(1, w1 * 0.016), px1 = cx1 + ts * hw1;
        poly(ctx, px1 - pw, y1, px1 + pw, y1, px1 + pw, y1 - h1 * 0.82, px1 - pw, y1 - h1 * 0.82, pal.post);
      }
    }
    // a slim rail peeks over the hedge on the far side
    poly(ctx, L1 - hw1 * 0.08, y1 - h1 * 0.9, L1 + hw1 * 0.1, y1 - h1 * 0.9, L2 + hw2 * 0.1, y2 - h2 * 0.9, L2 - hw2 * 0.08, y2 - h2 * 0.9, parity ? '#dbe3e8' : '#c9d3d9');
    // hazard-striped nose where a median run starts, and a matching striped
    // end block where a run stops (before a Y gore or the goal stretch)
    const stripe = (cx, hw, y, h, hh) => {
      const n = 5;
      for (let k = 0; k < n; k++) {
        const a = cx - hw * 0.8 + 2 * hw * 0.8 * k / n, b = cx - hw * 0.8 + 2 * hw * 0.8 * (k + 1) / n;
        poly(ctx, a, y - h - hh * 0.9, b, y - h - hh * 0.9, b, y - h - hh * 0.25, a, y - h - hh * 0.25, k % 2 === 0 ? '#f2c14e' : '#22282e');
      }
    };
    if (cap) stripe(cx1, hw1, y1, h1, hh1);
    if (endCap) stripe(cx2, hw2, y2, h2, hh2);
  }

  // Movable (zipper) median barrier for the coastal expressway: a run of pale
  // concrete blocks riding a blue steel base rail, with an amber hazard nose
  // at the moving head. Drawn at the segment's own mbar x so the run bends
  // across the road as it slides.
  function drawZipperRail(cx1, y1, w1, cx2, y2, w2, idx, flags) {
    const parity = idx % 2 === 0;
    const hw1 = Math.max(1, w1 * 0.058), hw2 = Math.max(1, w2 * 0.058);
    const bh1 = Math.max(1.6, w1 * 0.105), bh2 = Math.max(1.6, w2 * 0.105);
    poly(ctx, cx1 - hw1 * 1.7, y1 + 1, cx1 + hw1 * 1.7, y1 + 1, cx2 + hw2 * 1.7, y2 + 1, cx2 - hw2 * 1.7, y2 + 1, 'rgba(20,26,32,0.5)');
    // concrete block face
    poly(ctx, cx1 - hw1, y1 - bh1, cx1 + hw1, y1 - bh1, cx2 + hw2, y2 - bh2, cx2 - hw2, y2 - bh2, parity ? '#b9b3a2' : '#a8a291');
    // blue steel base rail with a bright flange
    poly(ctx, cx1 - hw1, y1 - bh1 * 0.46, cx1 + hw1, y1 - bh1 * 0.46, cx2 + hw2, y2 - bh2 * 0.46, cx2 - hw2, y2 - bh2 * 0.46, parity ? '#3f7fbe' : '#3371ad');
    poly(ctx, cx1 - hw1, y1 - bh1 * 0.3, cx1 + hw1, y1 - bh1 * 0.3, cx2 + hw2, y2 - bh2 * 0.3, cx2 - hw2, y2 - bh2 * 0.3, '#1f4f80');
    if (parity) poly(ctx, cx1 - hw1, y1 - bh1 * 0.46, cx1 + hw1, y1 - bh1 * 0.46, cx1 + hw1, y1 - bh1 * 0.38, cx1 - hw1, y1 - bh1 * 0.38, '#8fc2ea');
    // pale cap
    const cw1 = hw1 * 0.72, cw2 = hw2 * 0.72, ch1 = Math.max(0.8, w1 * 0.03), ch2 = Math.max(0.8, w2 * 0.03);
    poly(ctx, cx1 - cw1, y1 - bh1 - ch1, cx1 + cw1, y1 - bh1 - ch1, cx2 + cw2, y2 - bh2 - ch2, cx2 - cw2, y2 - bh2 - ch2, parity ? '#f2efe4' : '#e4e0d2');
    if (parity) { const jw = Math.max(0.6, hw1 * 0.2), jx = cx1 + hw1 * 0.55; poly(ctx, jx - jw, y1 - bh1, jx + jw, y1 - bh1, jx + jw, y1 - bh1 * 0.5, jx - jw, y1 - bh1 * 0.5, '#8a8474'); }
    // amber clearance lamp every eighth segment along the moving run
    if (idx % 8 === 0) {
      const lw = Math.max(1, hw1 * 0.55), lh = Math.max(1, w1 * 0.03);
      ctx.fillStyle = '#2a2018'; ctx.fillRect(Math.round(cx1 - lw - 0.5), Math.round(y1 - bh1 - ch1 - lh - 0.5), Math.ceil(lw * 2 + 1), Math.ceil(lh + 1));
      ctx.fillStyle = parity ? '#ffd45c' : '#ffb347'; ctx.fillRect(Math.round(cx1 - lw), Math.round(y1 - bh1 - ch1 - lh), Math.ceil(lw * 2), Math.ceil(lh));
    }
    // amber hazard nose at the moving head
    if (flags) {
      const n = 5, top = y1 - bh1 - ch1 * 1.5, bot = y1 - bh1 * 0.05;
      for (let k = 0; k < n; k++) {
        const a = cx1 - hw1 * 1.1 + 2 * hw1 * 1.1 * k / n, b = cx1 - hw1 * 1.1 + 2 * hw1 * 1.1 * (k + 1) / n;
        poly(ctx, a, top, b, top, b, bot, a, bot, k % 2 === 0 ? '#f2c14e' : '#22282e');
      }
      if (flags === 2) { ctx.fillStyle = '#ffe07a'; ctx.fillRect(Math.round(cx1 - Math.max(1, hw1 * 0.3)), Math.round(top - Math.max(1, w1 * 0.03)), Math.max(2, Math.round(hw1 * 0.6)), Math.max(2, Math.round(w1 * 0.035))); }
    }
  }

  // Tunnel ceiling: a dark roof spanning the inner wall tops of one tunnel
  // segment, with a lighter centre panel, concrete ribs and strip lights. It is
  // drawn for every tunnel segment, including near ones whose road band is
  // below the screen, so the roof always closes over the top of the view.
  function drawTunnelCeiling(seg, parity) {
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const x1 = p1.x, y1 = p1.y, w1 = p1.w, x2 = p2.x, y2 = p2.y, w2 = p2.w;
    const bw1 = Math.max(1, w1 * 0.06), bw2 = Math.max(1, w2 * 0.06), bh1 = w1 * 0.56, bh2 = w2 * 0.56;
    const lx1 = x1 - w1 + bw1, rx1 = x1 + w1 - bw1, lx2 = x2 - w2 + bw2, rx2 = x2 + w2 - bw2;
    const t1 = y1 - bh1, t2 = y2 - bh2;
    const P = (u, f) => [lerp(lerp(lx1, rx1, u), lerp(lx2, rx2, u), f), lerp(t1, t2, f)];
    const quad = (u0, u1, f0, f1, col) => {
      const a = P(u0, f0), b = P(u1, f0), c = P(u1, f1), d = P(u0, f1);
      poly(ctx, a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], col);
    };
    // roof plane: dark base, lighter centre panel, steel edge beams
    quad(0, 1, 0, 1, parity ? '#0e131d' : '#0b1019');
    quad(0.13, 0.87, 0, 1, parity ? '#192131' : '#141c2b');
    quad(0, 0.075, 0, 1, parity ? '#222d40' : '#1c2638');
    quad(0.925, 1, 0, 1, parity ? '#222d40' : '#1c2638');
    quad(0.075, 0.13, 0, 1, parity ? '#33425a' : '#2b384e');
    quad(0.87, 0.925, 0, 1, parity ? '#33425a' : '#2b384e');
    // transverse arch ribs every five segments
    if (seg.index % 5 < 2) {
      quad(0.02, 0.98, 0, 0.26, parity ? '#3b4a62' : '#334158');
      quad(0.02, 0.98, 0, 0.07, '#6a7d99');
    }
    // cool strip lights running along both roof edges, broken into panels
    quad(0.17, 0.235, 0.08, 0.92, '#263a52');
    quad(0.765, 0.83, 0.08, 0.92, '#263a52');
    if ((seg.index % 6) < 4) {
      quad(0.185, 0.22, 0.14, 0.86, parity ? '#dff6ff' : '#9fe2ff');
      quad(0.78, 0.815, 0.14, 0.86, parity ? '#dff6ff' : '#9fe2ff');
    }
  }

  // 16-bit ordered dither: a 2x2 checkerboard mixing two shades, cached per pair.
  const ditherCache = new Map();
  function dither(a, b) {
    const key = a + '|' + b;
    let pat = ditherCache.get(key);
    if (!pat) {
      const cv = document.createElement('canvas'); cv.width = 2; cv.height = 2;
      const c = cv.getContext('2d');
      c.fillStyle = a; c.fillRect(0, 0, 2, 2);
      c.fillStyle = b; c.fillRect(0, 0, 1, 1); c.fillRect(1, 1, 1, 1);
      pat = ctx.createPattern(cv, 'repeat');
      ditherCache.set(key, pat);
    }
    return pat;
  }

  // Coast stages: open water and a sand shelf follow the road on its bay side.
  function drawCoastSide(seg, parity, x1, y1, w1, x2, y2, w2, r1, r2) {
    const C = G.stage.palette, cs = G.stage.coast;
    const s = cs.side;
    const ex1 = x1 + s * (w1 + r1), ex2 = x2 + s * (w2 + r2);
    const bw1 = w1 * 0.5, bw2 = w2 * 0.5;
    const bx1 = ex1 + s * bw1, bx2 = ex2 + s * bw2;
    const far = W * 2.5;
    // Each far segment's ground fill covers one pixel row of the segment
    // before it, so coast polygons reach one row lower (yb) to stay visible.
    const yb = y1 + 1;
    // Open water from the shore out past the edge of the screen.
    poly(ctx, bx1, yb, bx1 + s * far, yb, bx2 + s * far, y2, bx2, y2,
      dither(parity ? C.water : C.waterDark, parity ? C.waterDark : C.water));
    // One broken swell line out in the water, drifting slowly with time.
    if (((seg.index + Math.floor(G.timeElapsed * 2.4)) & 7) < 5) {
      const a1 = bx1 + s * w1 * 0.62, a2 = bx2 + s * w2 * 0.62;
      const fw1 = Math.max(0.6, w1 / 75), fw2 = Math.max(0.6, w2 / 75);
      poly(ctx, a1 - s * fw1, yb, a1 + s * fw1, yb, a2 + s * fw2, y2, a2 - s * fw2, y2, cs.foam);
    }
    // Sand shelf from the rumble edge down to the waterline, then wet sand
    // and a pale foam line at the shore.
    poly(ctx, ex1, yb, bx1, yb, bx2, y2, ex2, y2, dither(parity ? cs.sandLight : cs.sandDark, parity ? cs.sandDark : cs.sandLight));
    poly(ctx, ex1 + s * bw1 * 0.84, yb, bx1, yb, bx2, y2, ex2 + s * bw2 * 0.84, y2, cs.sandDark);
    const fw1 = Math.max(0.6, w1 / 90), fw2 = Math.max(0.6, w2 / 90);
    poly(ctx, bx1 - s * fw1, yb, bx1 + s * fw1, yb, bx2 + s * fw2, y2, bx2 - s * fw2, y2, cs.foam);
  }

  // Surface style shared by drawn road segments and the horizon ribbon.
  function roadStyle(seg, parity) {
    const C = G.stage.palette;
    let roadA = parity ? C.roadLight : C.roadDark, roadB = parity ? C.roadDark : C.roadLight, roadDither = true;
    let rumCol = parity ? C.rumbleLight : C.rumbleDark;
    let laneCol = parity ? C.laneLight : C.laneDark;
    let drawLanes = true;
    if (seg.sky) {
      // Elevated skyway deck: steel surface, pale concrete parapets.
      roadA = parity ? '#7d8894' : '#6d7884'; roadB = parity ? '#6d7884' : '#7d8894';
      rumCol = parity ? '#eef2f4' : '#d6dde2';
      laneCol = parity ? '#f4f8fa' : '#dde5ea';
    } else if (seg.tunnel) {
      // Secret tunnel: dark tarmac with pale lane marks and red and white kerbs.
      roadA = parity ? '#343a48' : '#2c323f'; roadB = parity ? '#2c323f' : '#343a48';
      rumCol = parity ? '#d84a3a' : '#efe8d8';
      laneCol = parity ? '#e8e2d0' : '#cfc9b8';
    } else if (seg.ramp) {
      roadA = parity ? C.rampLight : C.rampDark; roadB = roadA; roadDither = false;
      rumCol = parity ? C.rampRumbleLight : C.rampRumbleDark;
      laneCol = C.rampLane; drawLanes = false;
    } else if (seg.finish) {
      roadA = parity ? '#f2ead2' : '#1c2630'; roadB = roadA; roadDither = false;
      rumCol = parity ? '#c9583c' : '#f2ead2';
      drawLanes = false;
    }
    return { roadA: roadA, roadB: roadB, roadDither: roadDither, rumCol: rumCol, laneCol: laneCol, drawLanes: drawLanes };
  }

  // Widened road surface: extra lane dividers, the HOV paint and diamond
  // marks of a time-toll lane, the outer edge line, then the at-grade
  // cross-street apron, zebra crossings and stop bar of an intersection.
  // Median time-toll lane: an HOV lane painted down the centre of the road
  // with solid white edge lines and diamond marks. tolm is the open share of
  // the lane width on this segment, so the lane tapers in and out.
  function drawMedianToll(seg, spec, x1, y1, w1, x2, y2, w2) {
    const f = seg.tolm || 0;
    if (f <= 0.02) return;
    const fr = f * XLANE * 0.5 / spec.half;
    poly(ctx, x1 - w1 * fr, y1, x1 + w1 * fr, y1, x2 + w2 * fr, y2, x2 - w2 * fr, y2, dither(seg.tolA, seg.tolB));
    const lw1 = Math.max(1, w1 / 68), lw2 = Math.max(1, w2 / 68);
    for (const sd of [-1, 1]) {
      poly(ctx, x1 + sd * w1 * fr - lw1, y1, x1 + sd * w1 * fr + lw1, y1, x2 + sd * w2 * fr + lw2, y2, x2 + sd * w2 * fr - lw2, y2, '#f4eedc');
    }
    if (f >= 0.95 && seg.index % 5 === 2) {
      const wm = (w1 + w2) / 2, bh = Math.max(1, y1 - y2), cy = (y1 + y2) / 2, cx = (x1 + x2) / 2;
      const dh = Math.min(wm * fr * 0.9, bh * 0.45), dw = dh * 0.62;
      if (dh >= 1.2) {
        const P = [[cx, cy - dh], [cx + dw, cy], [cx, cy + dh], [cx - dw, cy]];
        const Q = P.map(p => [cx + (p[0] - cx) * 0.52, cy + (p[1] - cy) * 0.52]);
        for (let k = 0; k < 4; k++) {
          const a = P[k], b = P[(k + 1) % 4], qa = Q[k], qb = Q[(k + 1) % 4];
          poly(ctx, a[0], a[1], b[0], b[1], qb[0], qb[1], qa[0], qa[1], '#f4eedc');
        }
      }
    }
  }

  function drawRoadExtras(seg, spec, parity, laneCol, C, x1, y1, w1, x2, y2, w2, exL1, exL2, exR1, exR2, dash) {
    if (exL1 > 0.2 || exR1 > 0.2) {
      const lw1 = Math.max(1, w1 / 68), lw2 = Math.max(1, w2 / 68);
      const lf = spec.laneW / spec.half;
      for (const sd of [-1, 1]) {
        const e1 = sd > 0 ? exR1 : exL1, e2 = sd > 0 ? exR2 : exL2;
        if (e1 <= 0.05) continue;
        const ext1 = e1 / w1, ext2 = e2 / w2;
        const nL = sd > 0 ? (seg.xnR || 1) : (seg.xnL || 1);
        if (dash) for (let k = 0; k < nL; k++) {
          if (Math.max(ext1, ext2) <= k * lf + 0.04) continue;   // lane not open yet here
          const f = 1 + k * lf;
          poly(ctx, x1 + sd * w1 * f - lw1, y1, x1 + sd * w1 * f + lw1, y1, x2 + sd * w2 * f + lw2, y2, x2 + sd * w2 * f - lw2, y2, laneCol);
        }
      }
    }
    if (seg.xg > 0 && !seg.bridge && !seg.sky && !seg.tunnel) {
      const xg = seg.xg, XW = 2.7;
      const pa = parity ? '#4d515b' : '#464a53';
      const walk = parity ? '#8f8c82' : '#837f76';
      for (const sd of [-1, 1]) {
        const bx1 = x1 + sd * w1, bx2 = x2 + sd * w2, ax1 = bx1 + sd * w1 * XW, ax2 = bx2 + sd * w2 * XW;
        poly(ctx, bx1, y1, ax1, y1, ax2, y2, bx2, y2, (xg === 1 || xg === 6) ? dither(walk, parity ? '#7d7a71' : '#89867c') : dither(pa, parity ? '#43464e' : '#4a4e57'));
        const kw = Math.max(1, Math.round(w1 / 52));
        if (xg === 1) { ctx.fillStyle = '#c9c6b8'; ctx.fillRect(Math.round(Math.min(bx1, ax1)), Math.round(y1 - kw * 2), Math.round(Math.abs(ax1 - bx1)), kw); }
        if (xg === 6) { ctx.fillStyle = '#c9c6b8'; ctx.fillRect(Math.round(Math.min(bx2, ax2)), Math.round(y2 - kw * 2), Math.round(Math.abs(ax2 - bx2)), kw); }
        if (xg >= 3 && xg <= 5) {
          const t = Math.max(1, Math.round(w1 * 0.024));
          const ym = lerp(y1, y2, 0.5), yl = lerp(y1, y2, 0.22), yr = lerp(y1, y2, 0.78);
          const x0 = Math.round(Math.min(bx1 + sd * w1 * 0.08, ax1 - sd * w1 * 0.06)), xb = Math.round(Math.max(bx1 + sd * w1 * 0.08, ax1 - sd * w1 * 0.06));
          const wlen = xb - x0;
          ctx.fillStyle = C.centerLight; ctx.fillRect(x0, Math.round(ym - t * 1.6), wlen, t); ctx.fillRect(x0, Math.round(ym + t * 0.6), wlen, t);
          if (seg.index % 2 === 0) {
            ctx.fillStyle = '#e8e4d6';
            for (let q = 0; q < 3; q++) { ctx.fillRect(Math.round(x0 + wlen * (q * 0.34 + 0.06)), Math.round(yl), Math.max(2, Math.round(wlen * 0.16)), Math.max(1, t - 1)); ctx.fillRect(Math.round(x0 + wlen * (q * 0.34 + 0.22)), Math.round(yr), Math.max(2, Math.round(wlen * 0.16)), Math.max(1, t - 1)); }
          }
        } else if (xg === 2 || xg === 5) {
          const t = Math.max(1, Math.round(w1 * 0.024)), ye = xg === 2 ? y1 : y2;
          const x0 = Math.round(Math.min(bx1 + sd * w1 * 0.05, ax1 - sd * w1 * 0.03)), xb = Math.round(Math.max(bx1 + sd * w1 * 0.05, ax1 - sd * w1 * 0.03));
          ctx.fillStyle = '#e8e4d6'; ctx.fillRect(x0, Math.round(ye - t), xb - x0, t);
        }
      }
      if (xg === 1 || xg === 6) {
        // zebra crossing across the base road
        for (let k = 0; k < 12; k++) {
          const f0 = -0.94 + k * 0.158, f1 = f0 + 0.088;
          poly(ctx, x1 + w1 * f0, y1, x1 + w1 * f1, y1, x2 + w2 * f1, y2, x2 + w2 * f0, y2, parity ? '#eae6d8' : '#dcd8ca');
        }
      }
      if (xg === 1) {
        // stop bar across the lanes that approach the crossing
        const f0 = oncomingNow() && !spec.leftHand ? spec.divFrac + 0.06 : -0.94, t = Math.max(1, Math.round(w1 * 0.05));
        const sx0 = Math.round(x1 + w1 * f0), sx1 = Math.round(x1 + w1 * (oncomingNow() && spec.leftHand ? spec.divFrac - 0.06 : 0.94));
        if (sx1 > sx0) { ctx.fillStyle = '#f2eedf'; ctx.fillRect(sx0, Math.round(y1 - t), sx1 - sx0, t); }
      }
    }
  }

  function drawSegment(seg) {
    const C = G.stage.palette;
    const spec = laneSpec(G.stage);
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const x1 = p1.x, y1 = p1.y, w1 = p1.w, x2 = p2.x, y2 = p2.y, w2 = p2.w;
    const parity = seg.index % 2 === 0;
    const style = roadStyle(seg, parity);
    const roadA = style.roadA, roadB = style.roadB, roadDither = style.roadDither;
    const rumL = style.rumCol, laneCol = style.laneCol, drawLanes = style.drawLanes;
    // Dithered ground beside the road: grass, sand or rock; water under sky
    // and river bridges; dark concrete outside a tunnel wall.
    let gA, gB;
    if (seg.sky || seg.bridge) { gA = parity ? C.water : C.waterDark; gB = parity ? C.waterDark : C.water; }
    else if (seg.tunnel) { gA = parity ? '#12141c' : '#0e1017'; gB = parity ? '#0e1017' : '#12141c'; }
    else { gA = parity ? C.groundLight : C.groundDark; gB = parity ? C.groundDark : C.groundLight; }
    const r1 = Math.max(1, w1 / 8), r2 = Math.max(1, w2 / 8);
    ctx.fillStyle = dither(gA, gB);
    // Ground stops at the far edge of this band (y2), not one row past it:
    // the next segment's ground would else paint over this segment's last road
    // row, which hollows out the road where the far bands are only 1 px tall.
    ctx.fillRect(0, y2, W, Math.max(1, y1 - y2));
    const exL1 = (seg.xl || 0) / spec.half * w1, exL2 = (seg.xl || 0) / spec.half * w2;
    const exR1 = (seg.xr || 0) / spec.half * w1, exR2 = (seg.xr || 0) / spec.half * w2;
    // An extra lane on the water side carries the shore out with it, so the
    // new lane sits on the sand edge and the water stays outside its barrier.
    if (G.stage.coast && !seg.sky && !seg.bridge && !seg.tunnel) {
      const cs = G.stage.coast.side;
      drawCoastSide(seg, parity, x1, y1, w1 + (cs < 0 ? exL1 : exR1), x2, y2, w2 + (cs < 0 ? exL2 : exR2), r1, r2);
    }
    // Ghost branches of a two-way Y fork sit on the ground under the main
    // road. The main road then paints over their shared throat, so the legs
    // emerge from one clean carriageway instead of showing two road surfaces.
    if (seg.ghosts) for (let gi = 0; gi < seg.ghosts.length; gi++) { const gh = seg.ghosts[gi]; if (gh.on) drawGhostBranch(seg, gh); }
    poly(ctx, x1 - w1 - exL1 - r1, y1, x1 - w1 - exL1, y1, x2 - w2 - exL2, y2, x2 - w2 - exL2 - r2, y2, rumL);
    poly(ctx, x1 + w1 + exR1 + r1, y1, x1 + w1 + exR1, y1, x2 + w2 + exR2, y2, x2 + w2 + exR2 + r2, y2, rumL);
    poly(ctx, x1 - w1 - exL1, y1, x1 + w1 + exR1, y1, x2 + w2 + exR2, y2, x2 - w2 - exL2, y2, roadDither ? dither(roadA, roadB) : roadA);
    // Motorway edges: a paved hard shoulder and a solid white edge line inside
    // the rumble strip on both sides. Skipped on decks, tunnels, slip ramps,
    // the finish zebra and where a merge or exit wedge takes over the edge.
    if (!seg.sky && !seg.tunnel && !seg.finish && !seg.ramp && !(seg.merge > 0) && !(seg.split > 0) && !(seg.conv > 0)) {
      const slw1 = Math.max(1, w1 / 76), slw2 = Math.max(1, w2 / 76), sf = 0.06;
      for (const sd of [-1, 1]) {
        const e1 = (sd > 0 ? exR1 : exL1) / w1, e2 = (sd > 0 ? exR2 : exL2) / w2;
        const f1 = 1 + e1, f2 = 1 + e2, g1 = f1 - sf, g2 = f2 - sf;
        poly(ctx, x1 + sd * w1 * g1, y1, x1 + sd * w1 * f1, y1, x2 + sd * w2 * f2, y2, x2 + sd * w2 * g2, y2, parity ? 'rgba(18,24,30,0.30)' : 'rgba(18,24,30,0.22)');
        poly(ctx, x1 + sd * w1 * g1 - slw1, y1, x1 + sd * w1 * g1 + slw1, y1, x2 + sd * w2 * g2 + slw2, y2, x2 + sd * w2 * g2 - slw2, y2, parity ? '#f4eedc' : '#e2dcc8');
      }
    }
    const dash = (seg.index % 4) < 2;
    drawRoadExtras(seg, spec, parity, laneCol, C, x1, y1, w1, x2, y2, w2, exL1, exL2, exR1, exR2, dash);
    drawMedianToll(seg, spec, x1, y1, w1, x2, y2, w2);
    // Construction zone: orange and white striped work barriers stand in for
    // the guardrail on both road edges (edgeRailOk skips these segments), with
    // an amber marker lamp on every other segment.
    if (seg.work) {
      const bw1 = Math.max(1, w1 * 0.034), bw2 = Math.max(1, w2 * 0.034), bh1 = w1 * 0.1, bh2 = w2 * 0.1;
      const top1 = parity ? '#ff8a3a' : '#f6f0e0', low1 = parity ? '#f6f0e0' : '#ff8a3a', low2 = parity ? '#d8d2c0' : '#e2621e';
      for (const sd of [-1, 1]) {
        const xa = x1 + sd * (w1 + Math.max(1, w1 / 8)), xb = x2 + sd * (w2 + Math.max(1, w2 / 8));
        if (w1 > 5) poly(ctx, xa - bw1, y1 + 1, xa + bw1, y1 + 1, xb + bw2, y2 + 1, xb - bw2, y2 + 1, 'rgba(20,26,32,0.5)');
        poly(ctx, xa - bw1, y1 - bh1, xa + bw1, y1 - bh1, xb + bw2, y2 - bh2, xb - bw2, y2 - bh2, top1);
        poly(ctx, xa - bw1, y1 - bh1 * 0.52, xa + bw1, y1 - bh1 * 0.52, xb + bw2, y2 - bh2 * 0.52, xb - bw2, y2 - bh2 * 0.52, low1);
        poly(ctx, xa - bw1, y1 - bh1 * 0.22, xa + bw1, y1 - bh1 * 0.22, xb + bw2, y2 - bh2 * 0.22, xb - bw2, y2 - bh2 * 0.22, low2);
        if (parity) {
          const pw = Math.max(1, w1 * 0.02);
          poly(ctx, xa - pw, y1, xa + pw, y1, xa + pw, y1 - bh1 * 1.08, xa - pw, y1 - bh1 * 1.08, '#3a3f46');
          if ((seg.index & 3) < 2 && w1 > 6) {
            const lw = Math.max(2, Math.round(w1 * 0.04));
            ctx.fillStyle = '#ffd257';
            ctx.fillRect(Math.round(xa - lw / 2), Math.round(y1 - bh1 * 1.08 - lw), lw, lw);
          }
        }
      }
    }
    // Skyway parapets: low white walls with a blue steel guard band and pale
    // posts on both sides of the high deck, river-bridge style.
    if (seg.sky) {
      const bw1 = Math.max(1, w1 * 0.05), bw2 = Math.max(1, w2 * 0.05), bh1 = w1 * 0.12, bh2 = w2 * 0.12;
      for (const s of [-1, 1]) {
        const ex1 = x1 + s * w1, ex2 = x2 + s * w2;
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex2 + bw2, y2 - bh2, ex2 - bw2, y2 - bh2, '#f2f5f6');
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex1 + bw1, y1, ex1 - bw1, y1, parity ? '#b9c4cc' : '#a3b0ba');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.62, ex1 + bw1, y1 - bh1 * 0.62, ex2 + bw2, y2 - bh2 * 0.62, ex2 - bw2, y2 - bh2 * 0.62, parity ? '#4f93c4' : '#3f7fae');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.34, ex1 + bw1, y1 - bh1 * 0.34, ex2 + bw2, y2 - bh2 * 0.34, ex2 - bw2, y2 - bh2 * 0.34, parity ? '#2c5f88' : '#25527a');
        if ((seg.index & 3) < 2) {
          const pw1 = Math.max(1, w1 * 0.016), ph1 = bh1 * 0.95;
          ctx.fillStyle = '#eef4f6'; ctx.fillRect(Math.round(ex1 - pw1), Math.round(y1 - ph1), Math.round(pw1 * 2 + 1), Math.round(ph1));
        }
      }
    }
    // River bridge: tall concrete decks with a steel rail band and posts.
    if (seg.bridge) {
      const bw1 = Math.max(1, w1 * 0.06), bw2 = Math.max(1, w2 * 0.06), bh1 = w1 * 0.2, bh2 = w2 * 0.2;
      for (const s of [-1, 1]) {
        const ex1 = x1 + s * w1, ex2 = x2 + s * w2;
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex2 + bw2, y2 - bh2, ex2 - bw2, y2 - bh2, parity ? '#e4ebee' : '#cfd9de');
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex1 + bw1, y1, ex1 - bw1, y1, parity ? '#aab7c0' : '#96a4af');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.62, ex1 + bw1, y1 - bh1 * 0.62, ex1 + bw1, y1 - bh1 * 0.32, ex1 - bw1, y1 - bh1 * 0.32, parity ? '#6b8598' : '#5a7488');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.18, ex1 + bw1, y1 - bh1 * 0.18, ex1 + bw1, y1, ex1 - bw1, y1, '#5c6974');
        if (seg.index % 6 < 2) {
          const pw1 = Math.max(1, w1 * 0.014), ph1 = bh1 * 1.1;
          ctx.fillStyle = '#f0f5f7'; ctx.fillRect(Math.round(ex1 - pw1), Math.round(y1 - ph1), Math.round(pw1 * 2 + 1), Math.round(ph1));
        }
      }
    }
    // Secret tunnel: concrete walls and a dark roof turn the road into a tube.
    // Drawn near to far: each roof band sits above its own road band, so the
    // ceiling closes overhead and opens onto the exit portal ahead.
    if (seg.tunnel) {
      const bw1 = Math.max(1, w1 * 0.06), bw2 = Math.max(1, w2 * 0.06), bh1 = w1 * 0.56, bh2 = w2 * 0.56;
      for (const s of [-1, 1]) {
        const ex1 = x1 + s * w1, ex2 = x2 + s * w2;
        // outer wall cap, road-facing panel, cool light band, tile band,
        // yellow safety stripe and kerb plinth
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex2 + bw2, y2 - bh2, ex2 - bw2, y2 - bh2, parity ? '#4d5a6e' : '#3f4c5f');
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex1 + bw1, y1, ex1 - bw1, y1, parity ? '#283244' : '#1f2838');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.92, ex1 + bw1, y1 - bh1 * 0.92, ex1 + bw1, y1 - bh1 * 0.83, ex1 - bw1, y1 - bh1 * 0.83, parity ? '#bfeaff' : '#78c4e6');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.58, ex1 + bw1, y1 - bh1 * 0.58, ex1 + bw1, y1 - bh1 * 0.5, ex1 - bw1, y1 - bh1 * 0.5, parity ? '#46556c' : '#3a475c');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.3, ex1 + bw1, y1 - bh1 * 0.3, ex1 + bw1, y1 - bh1 * 0.24, ex1 - bw1, y1 - bh1 * 0.24, parity ? '#e2b344' : '#c99a2e');
        poly(ctx, ex1 - s * bw1 * 0.9, y1 - bh1 * 0.12, ex1 + s * bw1 * 0.1, y1 - bh1 * 0.12, ex2 + s * bw2 * 0.1, y2 - bh2 * 0.12, ex2 - s * bw2 * 0.9, y2 - bh2 * 0.12, parity ? '#6b778a' : '#5c687b');
      }
      drawTunnelCeiling(seg, parity);
    }
    // Shortcut ramp: amber chevron strip over the ramp lanes.
    if (seg.sramp != null) {
      const f0 = seg.rampX0 / spec.half, f1 = seg.rampX1 / spec.half;
      const ax1 = x1 + w1 * f0, bx1 = x1 + w1 * f1, ax2 = x2 + w2 * f0, bx2 = x2 + w2 * f1;
      const stripe = (seg.index % 2) === 0;
      poly(ctx, ax1, y1, bx1, y1, bx2, y2, ax2, y2, stripe ? '#f2b83a' : '#d99a26');
      const bw1 = Math.max(1, w1 * 0.014), bw2 = Math.max(1, w2 * 0.014);
      poly(ctx, ax1 - bw1, y1, ax1 + bw1, y1, ax2 + bw2, y2, ax2 - bw2, y2, '#20242a');
      poly(ctx, bx1 - bw1, y1, bx1 + bw1, y1, bx2 + bw2, y2, bx2 - bw2, y2, '#20242a');
      const cm = (f0 + f1) * 0.5, cw = (f1 - f0) * 0.30;
      for (let k = 0; k < 2; k++) {
        const t = k === 0 ? 0.28 : 0.72;
        const px = lerp(x1, x2, t), py = lerp(y1, y2, t), pw = lerp(w1, w2, t);
        const c0 = px + pw * (cm - cw), c1 = px + pw * cm, c2 = px + pw * (cm + cw);
        poly(ctx, c0, py, c1, py - pw * 0.055, c2, py, c1, py - pw * 0.014, '#20242a');
      }
    }
    // Convergence zone: merge wedges taper into the shared road from both
    // shoulders, painted with slanted white hatch bars like a real merge gore.
    // Two-way stages merge on the player's shoulder only: the oncoming
    // carriageway runs straight through.
    if (seg.conv > 0) {
      const rampCol = parity ? '#454e5a' : '#3a434f';
      for (const s of (oncomingNow() ? [spec.leftHand ? -1 : 1] : [-1, 1])) {
        const o1 = 0.42 * seg.conv;
        poly(ctx, x1 + s * w1, y1, x1 + s * w1 * (1 + o1), y1, x2 + s * w2, y2, x2 + s * w2, y2, rampCol);
        const elw1 = Math.max(1, w1 / 44), elw2 = Math.max(1, w2 / 44);
        poly(ctx, x1 + s * w1 * (1 + o1) - elw1, y1, x1 + s * w1 * (1 + o1) + elw1, y1, x2 + s * w2 + elw2, y2, x2 + s * w2 - elw2, y2, '#f4eedc');
        if (parity && o1 > 0.05) {
          const P = (t, u) => { const bx = lerp(x1 + s * w1, x2 + s * w2, t), ox = lerp(x1 + s * w1 * (1 + o1), x2 + s * w2, t); return [lerp(bx, ox, u), lerp(y1, y2, t)]; };
          const a = P(0.08, 0.10), b = P(0.46, 0.10), c = P(0.72, 0.90), d = P(0.34, 0.90);
          poly(ctx, a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], '#e8e2d0');
        }
      }
    }
    // Interchange exits: the outer shoulders peel away into two exit ramps, one on each side.
    if (seg.split > 0) {
      const f1 = seg.split, f2 = seg.split2 || 0;
      const rampCol = parity ? '#454e5a' : '#3a434f';
      for (const s of [-1, 1]) {
        const o1 = 1 + 0.46 * f1, o2 = 1 + 0.46 * f2;
        const bx1 = x1 + s * w1 * o1, bx2 = x2 + s * w2 * o2;
        poly(ctx, x1 + s * w1, y1, bx1, y1, bx2, y2, x2 + s * w2, y2, rampCol);
        // white line on the mainline edge, dashed lane line, outer edge line
        const ilw1 = Math.max(1, w1 / 54), ilw2 = Math.max(1, w2 / 54);
        poly(ctx, x1 + s * w1 - ilw1, y1, x1 + s * w1 + ilw1, y1, x2 + s * w2 + ilw2, y2, x2 + s * w2 - ilw2, y2, '#f2ecd8');
        if (dash && f1 > 0.1) {
          const dlw1 = Math.max(1, w1 / 56), dlw2 = Math.max(1, w2 / 56);
          const rx1 = x1 + s * w1 * (1 + 0.35 * f1), rx2 = x2 + s * w2 * (1 + 0.35 * f2);
          poly(ctx, rx1 - dlw1, y1, rx1 + dlw1, y1, rx2 + dlw2, y2, rx2 - dlw2, y2, '#f2ecd8');
        }
        // solid white outer edge line and a low steel guard rail on the ramp side
        const elw1 = Math.max(1, w1 / 40), elw2 = Math.max(1, w2 / 40);
        poly(ctx, bx1 - elw1, y1, bx1 + elw1, y1, bx2 + elw2, y2, bx2 - elw2, y2, '#f4eedc');
        const bw1 = Math.max(1, w1 * 0.032), bw2 = Math.max(1, w2 * 0.032), bh1 = w1 * 0.062, bh2 = w2 * 0.062;
        const wx1 = bx1 + s * bw1, wx2 = bx2 + s * bw2;
        poly(ctx, wx1 - bw1, y1 - bh1, wx1 + bw1, y1 - bh1, wx2 + bw2, y2 - bh2, wx2 - bw2, y2 - bh2, parity ? railPal(railStyleAt(seg)).hi : railPal(railStyleAt(seg)).hi2);
        poly(ctx, wx1 - bw1, y1 - bh1 * 0.62, wx1 + bw1, y1 - bh1 * 0.62, wx2 + bw2, y2 - bh2 * 0.62, wx2 - bw2, y2 - bh2 * 0.62, parity ? railPal(railStyleAt(seg)).mid : railPal(railStyleAt(seg)).mid2);
        if (parity) {
          const pw2 = Math.max(1, w1 * 0.014);
          ctx.fillStyle = railPal(railStyleAt(seg)).post;
          ctx.fillRect(Math.round(wx1 - pw2), Math.round(y1 - bh1 * 0.9), Math.max(1, Math.round(pw2 * 2)), Math.ceil(bh1 * 0.9));
        }
      }
    }
    // Fictional ground slip roads: the rolled exit and entrance ramps, and the
    // interchange ramps that flank a fork exit bend. Each ramp has its own
    // lane on the ground: a tapered exit / merge taper, a grace lane beside the
    // highway, then a bend that carries it away (exit) or brings it in
    // (on-ramp). A hatched gore wedge sits between the highway edge and a ramp
    // that is bending away from it. Scenery only: the road never changes.
    const paintRamp = (s, e1, e2, f1, f2, gw1, gw2) => {
      const full = (2 / spec.total) * 0.96;
      const q1 = clamp(f1 / full, 0, 1), q2 = clamp(f2 / full, 0, 1);
      const k1 = Math.max(1, w1 / 44), k2 = Math.max(1, w2 / 44);
      // gore: paved wedge between the highway edge and the ramp inner edge,
      // filled with slanted white hatch bars like a real exit gore. No raised
      // block sits in the wedge, so the lanes never look walled off.
      if (gw1 + gw2 > 0.02) {
        const gx1 = x1 + s * w1, gx2 = x2 + s * w2;
        const ix1 = gx1 + s * w1 * gw1, ix2 = gx2 + s * w2 * gw2;
        poly(ctx, gx1, y1, ix1, y1, ix2, y2, gx2, y2, roadDither ? dither(roadA, roadB) : roadA);
        if ((seg.index & 1) === 0 && Math.abs(ix1 - gx1) + Math.abs(ix2 - gx2) > 2) {
          const P = (t, u) => [lerp(lerp(gx1, gx2, t), lerp(ix1, ix2, t), u), lerp(y1, y2, t)];
          const a = P(0.08, 0.06), b = P(0.44, 0.06), c = P(0.74, 0.94), d = P(0.38, 0.94);
          poly(ctx, a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], parity ? '#f2ecd8' : '#e2dcc8');
        }
        // solid white line along the ramp side of the gore
        const glw1 = Math.max(1, w1 / 56), glw2 = Math.max(1, w2 / 56);
        poly(ctx, ix1 - glw1, y1, ix1 + glw1, y1, ix2 + glw2, y2, ix2 - glw2, y2, '#f2ecd8');
      }
      if (q1 > 0.03 || q2 > 0.03) {
        const in1 = x1 + s * w1 * e1, in2 = x2 + s * w2 * e2;
        const out1 = x1 + s * w1 * (e1 + f1), out2 = x2 + s * w2 * (e2 + f2);
        // dark verge edge on the outer side, then the same asphalt as the highway
        const v1 = k1 * 1.6 * q1, v2 = k2 * 1.6 * q2;
        poly(ctx, in1, y1, out1 + s * v1, y1, out2 + s * v2, y2, in2, y2, '#1a2026');
        poly(ctx, in1, y1, out1, y1, out2, y2, in2, y2, roadDither ? dither(roadA, roadB) : roadA);
        // pale edge lines: the outer line is solid; the inner line is dashed
        // while the lane runs beside the highway (the grace lane and its
        // taper), and solid once the ramp bends away from the road
        const lw1 = Math.max(0.45, w1 / 52) * q1, lw2 = Math.max(0.45, w2 / 52) * q2;
        const hug = e1 < 1.02 && e2 < 1.02;
        if (!hug || (seg.index % 4) < 2) poly(ctx, in1 - s * lw1, y1, in1 + s * lw1, y1, in2 + s * lw2, y2, in2 - s * lw2, y2, '#f2ecd8');
        poly(ctx, out1 - s * lw1, y1, out1 + s * lw1, y1, out2 + s * lw2, y2, out2 - s * lw2, y2, '#f2ecd8');
        // low steel W-beam guard rail on the outer edge of the ramp
        const rh1 = w1 * 0.062 * q1, rh2 = w2 * 0.062 * q2;
        if (rh1 + rh2 > 1) {
          const rw1 = Math.max(0.6, w1 * 0.016) * q1, rw2 = Math.max(0.6, w2 * 0.016) * q2;
          const rx1 = out1 + s * rw1, rx2 = out2 + s * rw2;
          poly(ctx, rx1 - rw1, y1 - rh1, rx1 + rw1, y1 - rh1, rx2 + rw2, y2 - rh2, rx2 - rw2, y2 - rh2, parity ? railPal(railStyleAt(seg)).hi : railPal(railStyleAt(seg)).hi2);
          poly(ctx, rx1 - rw1, y1 - rh1 * 0.62, rx1 + rw1, y1 - rh1 * 0.62, rx2 + rw2, y2 - rh2 * 0.62, rx2 - rw2, y2 - rh2 * 0.62, parity ? railPal(railStyleAt(seg)).mid : railPal(railStyleAt(seg)).mid2);
          if ((seg.index & 1) === 0) {
            const pw2 = Math.max(0.6, rw1 * 0.9);
            ctx.fillStyle = railPal(railStyleAt(seg)).post;
            ctx.fillRect(Math.round(rx1 - pw2), Math.round(y1 - rh1 * 1.05), Math.max(1, Math.round(pw2 * 2)), Math.ceil(rh1 * 1.05));
          }
        }
      }
    };
    if (seg.srS) paintRamp(seg.srS, seg.srE1, seg.srE2, seg.srW1, seg.srW2, seg.srG1, seg.srG2);
    if (seg.sr2S) paintRamp(seg.sr2S, seg.sr2E1, seg.sr2E2, seg.sr2W1, seg.sr2W2, seg.sr2G1, seg.sr2G2);
    const centreBusy = seg.median || seg.gore1 > 0 || seg.gorePaint > 0 || seg.g2a > 0 || seg.tolm > 0;
    if (drawLanes && oncomingNow() && !seg.median && seg.mbar == null) {
      // double yellow divider between oncoming and same-direction lanes
      const cw1 = Math.max(1, w1 / 95), cw2 = Math.max(1, w2 / 95);
      const off1 = cw1 * 2.2, off2 = cw2 * 2.2;
      const ccol = parity ? C.centerLight : C.centerDark;
      const mx1 = x1 + w1 * spec.divFrac, mx2 = x2 + w2 * spec.divFrac;
      for (const s of [-1, 1]) {
        poly(ctx, mx1 + s * off1 - cw1, y1, mx1 + s * off1 + cw1, y1, mx2 + s * off2 + cw2, y2, mx2 + s * off2 - cw2, y2, ccol);
      }
    }
    if (drawLanes && dash) {
      const lw1 = Math.max(1, w1 / 72), lw2 = Math.max(1, w2 / 72);
      for (let lane = 1; lane < spec.total; lane++) {
        if (oncomingNow() && lane === divLaneNo(spec)) continue;         // oncoming / player divider
        if (centreBusy && lane * 2 === spec.total) continue;             // centre line under the gore nose
        const frac = -1 + (2 * lane) / spec.total;
        const lx1 = x1 + w1 * frac, lx2 = x2 + w2 * frac;
        poly(ctx, lx1 - lw1, y1, lx1 + lw1, y1, lx2 + lw2, y2, lx2 - lw2, y2, laneCol);
      }
    }

    // Entry ramps at the stage start: lane strips that taper into the road.
    if (seg.merge > 0) {
      const m1 = seg.merge, m2 = seg.merge2 || 0;
      const sides = G.stage.oncoming ? [G.stage.leftHand ? -1 : 1] : [seg.mergeSide, -seg.mergeSide];
      const rampCol = parity ? '#454e5a' : '#3a434f';
      for (const s of sides) {
        const o1 = 1 + 0.5 * m1, o2 = 1 + 0.5 * m2;
        poly(ctx, x1 + s * w1, y1, x1 + s * w1 * o1, y1, x2 + s * w2 * o2, y2, x2 + s * w2, y2, rampCol);
        // dashed white lane line down the middle of the entry ramp
        if (dash && m1 > 0.2) {
          const lw1 = Math.max(1, w1 / 48), lw2 = Math.max(1, w2 / 48);
          const rx1 = x1 + s * w1 * (1 + 0.25 * m1), rx2 = x2 + s * w2 * (1 + 0.25 * m2);
          poly(ctx, rx1 - lw1, y1, rx1 + lw1, y1, rx2 + lw2, y2, rx2 - lw2, y2, '#f2ecd8');
        }
        // solid amber edge line of the main road at the ramp foot
        const lw1 = Math.max(1, w1 / 34), lw2 = Math.max(1, w2 / 34);
        poly(ctx, x1 + s * w1 * 1.02 - lw1, y1, x1 + s * w1 * 1.02 + lw1, y1, x2 + s * w2 * 1.02 + lw2, y2, x2 + s * w2 * 1.02 - lw2, y2, '#f2c14e');
        // low steel guard rail on the entry ramp's outer side
        const bw1 = Math.max(1, w1 * 0.016), bw2 = Math.max(1, w2 * 0.016), bh1 = w1 * 0.062, bh2 = w2 * 0.062;
        const bx1 = x1 + s * w1 * o1, bx2 = x2 + s * w2 * o2;
        poly(ctx, bx1 - bw1, y1 - bh1, bx1 + bw1, y1 - bh1, bx2 + bw2, y2 - bh2, bx2 - bw2, y2 - bh2, parity ? railPal(railStyleAt(seg)).hi : railPal(railStyleAt(seg)).hi2);
        poly(ctx, bx1 - bw1, y1 - bh1 * 0.62, bx1 + bw1, y1 - bh1 * 0.62, bx2 + bw2, y2 - bh2 * 0.62, bx2 - bw2, y2 - bh2 * 0.62, parity ? railPal(railStyleAt(seg)).mid : railPal(railStyleAt(seg)).mid2);
        if ((seg.index & 1) === 0) {
          ctx.fillStyle = railPal(railStyleAt(seg)).post;
          ctx.fillRect(Math.round(bx1 - bw1), Math.round(y1 - bh1 * 0.95), Math.max(1, Math.round(bw1 * 2)), Math.ceil(bh1 * 0.95));
        }
      }
    }

    // Fork gores: a paved wedge with slanted white chevron bars on the tarmac,
    // then a low planted island nose (kerbs, grass, clipped hedge, guard rails)
    // that widens until the road is split. 3-way forks have a second nose, so
    // the road divides into 1 / 2 / 1 lanes. The nose x and width come from the
    // segment (gorX/gore1, g2x/g2a), so a two-way highway's island rises where
    // the median ends and the player's lanes keep a clear run to the right.
    const gore = (frac, gpaint, ga, gb) => {
      if (gpaint > 0) {
        const fx1 = x1 + w1 * frac, fx2 = x2 + w2 * frac;
        const gp = 0.006 + 0.030 * gpaint;
        const lx1 = fx1 - w1 * gp, rx1 = fx1 + w1 * gp, lx2 = fx2 - w2 * gp, rx2 = fx2 + w2 * gp;
        poly(ctx, lx1, y1, rx1, y1, rx2, y2, lx2, y2, parity ? '#2a3038' : '#252b33');
        const lw1 = Math.max(1, w1 / 68), lw2 = Math.max(1, w2 / 68);
        for (const s of [-1, 1]) {
          poly(ctx, fx1 + s * w1 * gp - lw1, y1, fx1 + s * w1 * gp + lw1, y1, fx2 + s * w2 * gp + lw2, y2, fx2 + s * w2 * gp - lw2, y2, parity ? '#f2ecd8' : '#e0dac6');
        }
        if ((seg.index & 1) === 0 && gp * w1 > 1.1) {
          const P = (t, u) => [lerp(lerp(lx1, lx2, t), lerp(rx1, rx2, t), u), lerp(y1, y2, t)];
          for (const u0 of [0.10, 0.56]) {
            const a = P(0.10, u0), b = P(0.48, u0), c = P(0.76, u0 + 0.32), d = P(0.38, u0 + 0.32);
            poly(ctx, a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1], parity ? '#f4eedc' : '#e4deca');
          }
        }
      }
      if (ga > 0) {
        const fx1 = x1 + w1 * frac, fx2 = x2 + w2 * frac;
        const pad = 0.013 / spec.half + 0.008;
        const g1 = (ga + pad) * w1, g2 = (gb + pad) * w2;
        const lw1 = Math.max(1, w1 / 66), lw2 = Math.max(1, w2 / 66);
        const L1 = fx1 - g1, R1 = fx1 + g1, L2 = fx2 - g2, R2 = fx2 + g2;
        // dark shadow foot, then the planted island surface laid on the road
        // plane: grass dither, a clipped hedge band and a sunlit leaf crest
        poly(ctx, L1 - lw1, y1, R1 + lw1 * 1.3, y1, R2 + lw2 * 1.3, y2, L2 - lw2, y2, '#222930');
        poly(ctx, L1, y1, R1, y1, R2, y2, L2, y2, dither(parity ? '#63a54c' : '#579646', parity ? '#579646' : '#63a54c'));
        const band = (f, col) => poly(ctx, lerp(L1, R1, 0.5 - 0.5 * f), y1, lerp(L1, R1, 0.5 + 0.5 * f), y1, lerp(L2, R2, 0.5 + 0.5 * f), y2, lerp(L2, R2, 0.5 - 0.5 * f), y2, col);
        band(0.78, parity ? '#3f7f38' : '#37722f');
        band(0.5, parity ? '#4c8c40' : '#438138');
        if (parity) band(0.2, '#6aac52');
        // white kerb lines on both edges
        for (const s of [-1, 1]) {
          poly(ctx, fx1 + s * g1 - lw1, y1, fx1 + s * g1 + lw1, y1, fx2 + s * g2 + lw2, y2, fx2 + s * g2 - lw2, y2, '#f4eedc');
        }
        // flowers along the hedge every fourth segment
        if ((seg.index & 3) === 0) {
          const fw = Math.max(1, Math.round(w1 * 0.02));
          ctx.fillStyle = ['#f4d24e', '#f08a5a', '#f6f2e6'][(seg.index >> 2) % 3];
          ctx.fillRect(Math.round(fx1 - fw * 0.5), Math.round(y1 - lw1 * 1.7), fw, Math.max(1, Math.round(lw1)));
        }
        // hazard crash cushion standing at the leading tip of the island
        if (ga < 0.03) {
          const bh = Math.max(2, Math.round(w1 * 0.042)), topY = y1 - bh, n = 5;
          for (let k = 0; k < n; k++) {
            const ax = L1 + (R1 - L1) * k / n, bx = L1 + (R1 - L1) * (k + 1) / n;
            poly(ctx, ax, topY, bx, topY, bx, y1, ax, y1, k % 2 === 0 ? '#f2c14e' : '#22282e');
          }
          poly(ctx, L1 + lw1, topY - lw1, R1 - lw1, topY - lw1, R1, topY, L1, topY, '#fbf6e6');
        }
      }
    };
    if (seg.gorePaint > 0 || seg.gore1 > 0) gore(seg.gorX, seg.gorePaint, seg.gore1, seg.gore2);
    if (seg.g2x !== 0 || seg.g2a > 0) gore(seg.g2x, seg.gorePaint, seg.g2a, seg.g2b);
  }

  // A ghost branch of a two-way Y interchange: a full two-way road at the
  // segment's stamped offset from the main road (g.r1 near end, g.r2 far end),
  // in the stage's own asphalt, rumble strips, edge lines, dashed lanes and
  // double-yellow median. Offsets are curve-x units, so they convert with the
  // road's own world width (roadW = ROAD_W * spec.scale). drawSegment calls
  // this before it paints the main road, so the main carriageway stays on top.
  function drawGhostBranch(seg, g) {
    const C = G.stage.palette, spec = laneSpec(G.stage);
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const w1 = p1.w, w2 = p2.w, y1 = p1.y, y2 = p2.y;
    const roadW = ROAD_W * spec.scale;
    const x1 = p1.x + g.r1 * w1 / roadW, x2 = p2.x + g.r2 * w2 / roadW;
    if ((x1 + w1 * 1.3 < 0 && x2 + w2 * 1.3 < 0) || (x1 - w1 * 1.3 > W && x2 - w2 * 1.3 > W)) return;
    const parity = seg.index % 2 === 0;
    const style = roadStyle(seg, parity);
    const r1 = Math.max(1, w1 / 8), r2 = Math.max(1, w2 / 8);
    // rumble strips, then the asphalt
    poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, style.rumCol);
    poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, style.rumCol);
    poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, style.roadDither ? dither(style.roadA, style.roadB) : style.roadA);
    // hard shoulders: solid edge lines inside the rumble strip
    const slw1 = Math.max(1, w1 / 76), slw2 = Math.max(1, w2 / 76), sf = 0.06;
    for (const sd of [-1, 1]) {
      const f = 1 - sf;
      poly(ctx, x1 + sd * w1 * f - slw1, y1, x1 + sd * w1 * f + slw1, y1, x2 + sd * w2 * f + slw2, y2, x2 + sd * w2 * f - slw2, y2, parity ? '#f4eedc' : '#e2dcc8');
    }
    // double yellow divider between the oncoming and the player's lanes
    const cw1 = Math.max(1, w1 / 95), cw2 = Math.max(1, w2 / 95), off1 = cw1 * 2.2, off2 = cw2 * 2.2;
    const ccol = parity ? C.centerLight : C.centerDark;
    const mx1 = x1 + w1 * spec.divFrac, mx2 = x2 + w2 * spec.divFrac;
    for (const sd of [-1, 1]) {
      poly(ctx, mx1 + sd * off1 - cw1, y1, mx1 + sd * off1 + cw1, y1, mx2 + sd * off2 + cw2, y2, mx2 + sd * off2 - cw2, y2, ccol);
    }
    // dashed lane lines in both directions
    if ((seg.index % 4) < 2) {
      const lw1 = Math.max(1, w1 / 72), lw2 = Math.max(1, w2 / 72);
      for (let lane = 1; lane < spec.total; lane++) {
        if (lane === divLaneNo(spec)) continue;
        const frac = -1 + (2 * lane) / spec.total;
        poly(ctx, x1 + w1 * frac - lw1, y1, x1 + w1 * frac + lw1, y1, x2 + w2 * frac + lw2, y2, x2 + w2 * frac - lw2, y2, style.laneCol);
      }
    }
  }

  // Camera sway in world units: the view swings a little into the wheel only
  // while the player steers, so the tarmac slides under the car like a Lotus
  // racer with no motion from the track itself. At the car's depth one sway
  // unit moves the lane -SWAY_PX pixels on screen, so the car, its shadow and
  // the headlights add the same shift to stay in the real lane.
  const SWAY_PX = (W / 2) * CAM_XSCALE / CAM_HEIGHT;
  function camSwayWorld() {
    return G.steerVis * 170;
  }
  function camSwayPx() { return camSwayWorld() * SWAY_PX; }

  // A hill crest can hide the dip of the road, so the drawn road stops below
  // the skyline and the backdrop shows through. Continue the road body as a
  // ribbon up to the horizon, following the drawn far segments: their top
  // points give the ribbon its stations (the centre drifts on a bend and the
  // half-width shrinks with distance). Only the ribbon is drawn, so the
  // backdrop beside it stays visible.
  // The base is the last wide drawn segment at or below SEAL_ROW px under the
  // skyline. That row is fixed on screen, so the base does not flip between
  // the crest edge and the far slivers when the road steps change, and a thin
  // sliver (narrower than SEAL_W) never replaces the road body as the base. On
  // a steep drop the lip sits far below the skyline and the far road peeking
  // over it is narrow: as the gap passes SEAL_TAPER0 the base narrows toward a
  // slim far-road strip by SEAL_TAPER1, so no giant wedge pops in.
  // The anchor is a drawn segment at or below SEAL_ROW px under the skyline,
  // so the gap is at least SEAL_ROW px and the base top is on screen.
  const SEAL_ROW = 10, SEAL_W = 14, SEAL_ST_MAX = 40, SEAL_TAPER0 = 15, SEAL_TAPER1 = 26;
  function sealHorizonRoad(anchor, samples, hz) {
    if (anchor.tunnel) return;
    const p2 = anchor.p2.screen;
    const top = p2.y, gap = top - hz;
    const C = G.stage.palette, spec = laneSpec(G.stage), parity = anchor.index % 2 === 0;
    const style = roadStyle(anchor, parity);
    const roadA = style.roadA, roadB = style.roadB, rumCol = style.rumCol;
    const hwRaw = Math.max(0.75, p2.w);
    const taper = clamp((gap - SEAL_TAPER0) / (SEAL_TAPER1 - SEAL_TAPER0), 0, 1);
    const hw0 = hwRaw > 5 ? hwRaw * (1 - taper) + 5 * taper : hwRaw;
    // Stations: base, top points of the drawn segments above it, horizon tip.
    const stations = [{ x: clamp(p2.x, -W, W * 2), y: top, hw: hw0, rw: Math.max(0.7, hw0 / 8) }];
    let prevHw = hw0, prevY = top;
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i];
      const hw = Math.min(prevHw, Math.max(0.55, sp.w));
      if (sp.y >= prevY - 0.05) continue;
      stations.push({ x: clamp(sp.x, -W, W * 2), y: sp.y, hw: hw, rw: Math.max(0.6, hw / 8) });
      prevHw = hw; prevY = sp.y;
    }
    const prev = stations[stations.length - 1], prev2 = stations[Math.max(0, stations.length - 2)];
    const tipX = clamp(prev.x + (stations.length > 2 ? (prev.x - prev2.x) * 0.5 : 0), -W, W * 2);
    stations.push({ x: tipX, y: hz, hw: 0.55, rw: 0.7 });
    const strip = (fnA, fnB, col) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < stations.length; i++) { const q = fnA(stations[i]); if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); }
      for (let i = stations.length - 1; i >= 0; i--) { const q = fnB(stations[i]); ctx.lineTo(q[0], q[1]); }
      ctx.closePath(); ctx.fill();
    };
    const leftR = s => [s.x - s.hw - s.rw, s.y], leftI = s => [s.x - s.hw, s.y];
    const rightI = s => [s.x + s.hw, s.y], rightR = s => [s.x + s.hw + s.rw, s.y];
    strip(leftR, leftI, rumCol);
    strip(rightR, rightI, rumCol);
    strip(leftI, rightI, style.roadDither ? dither(roadA, roadB) : roadA);
    // Double yellow divider on two-way roads while the oncoming lanes are open.
    if (oncomingNow() && !anchor.median && !anchor.sky && !anchor.ramp && !anchor.finish && hw0 > 2.5) {
      const col = parity ? C.centerLight : C.centerDark;
      for (const sg of [-1, 1]) {
        const line = edge => s => {
          const c = s.x + s.hw * spec.divFrac, g = Math.max(0.35, s.hw / 50) + (edge ? Math.max(0.3, s.hw / 85) : 0);
          return [c + sg * g, s.y];
        };
        strip(line(false), line(true), col);
      }
    }
  }

  function renderRoad() {
    const roadW = ROAD_W * laneSpec(G.stage).scale;
    const baseSegment = findSegment(G.position);
    const basePercent = (G.position % SEG_LEN) / SEG_LEN;
    const playerSegment = findSegment(G.position + PLAYER_Z);
    const playerPercent = ((G.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
    const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
    const camY = playerY + CAM_HEIGHT;
    const camHy = G.camHy || 0;
    const camSway = camSwayWorld();
    const camX = G.playerX * ROAD_UNIT + camSway;
    const baseIdx = baseSegment.index;
    let maxy = VIEW_H;
    let x = 0;
    let dx = -(stageCurve(baseSegment) * basePercent);
    // sealAnchor is the last wide drawn segment at or below the row SEAL_ROW
    // px under the skyline; sealStations holds the drawn segments after it
    // (their top points shape the horizon ribbon).
    const hz = clamp(HORIZON_Y + camHy, 2, VIEW_H - 2);
    const sealRow = hz + SEAL_ROW;
    let sealAnchor = null, sealStations = [];

    for (let n = 0; n < DRAW_DIST; n++) {
      const idx = baseIdx + n;
      if (idx >= G.segments.length) break;
      const seg = G.segments[idx];
      seg.clip = maxy;
      project(seg.p1, camX - x, camY, G.position, roadW, camHy);
      project(seg.p2, camX - x - dx, camY, G.position, roadW, camHy);
      x += dx;
      dx += stageCurve(seg);
      if (seg.p1.camera.z <= CAM_DEPTH) continue;
      if (seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) {
        // Tunnel segments right under the camera are skipped for the road, but
        // their ceiling is still drawn so the tube closes over the top of the view.
        if (seg.tunnel && seg.p2.screen.y < seg.p1.screen.y && seg.p2.camera.z > CAM_DEPTH) drawTunnelCeiling(seg, seg.index % 2 === 0);
        continue;
      }
      const sy = seg.p2.screen.y, sw = seg.p2.screen.w;
      if (sy >= sealRow && (sw >= SEAL_W || !sealAnchor)) {
        sealAnchor = seg; sealStations = [];
      } else if (sealAnchor && sy > hz + 0.6) {
        sealStations.push(seg.p2.screen);
      }
      drawSegment(seg);
      maxy = sy;
    }
    if (sealStations.length > SEAL_ST_MAX) {
      const src = sealStations, cnt = SEAL_ST_MAX;
      sealStations = [];
      for (let i = 0; i < cnt; i++) sealStations.push(src[Math.min(src.length - 1, Math.floor((i + 0.5) * src.length / cnt))]);
    }
    if (sealAnchor) sealHorizonRoad(sealAnchor, sealStations, hz);
  }

  function drawClipped(c, spr, x, y, w, h, clipY) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (w < 1 || h < 1 || y >= clipY || x >= W || x + w <= 0) return;
    if (y + h <= clipY) {
      c.drawImage(spr.canvas, x, y, w, h);
    } else {
      const dh = clipY - y;
      if (dh < 1) return;
      const sh = Math.max(1, Math.min(spr.h, Math.floor(spr.h * dh / h)));
      c.drawImage(spr.canvas, 0, 0, spr.w, sh, x, y, w, dh);
    }
  }

  function buildCarBuckets() {
    const map = new Map();
    for (const car of G.cars) {
      const idx = clamp(Math.floor(car.z / SEG_LEN), 0, G.segments.length - 1);
      let arr = map.get(idx);
      if (!arr) { arr = []; map.set(idx, arr); }
      arr.push(car);
    }
    for (const rv of G.rivals) {
      const idx = clamp(Math.floor(rv.rz / SEG_LEN), 0, G.segments.length - 1);
      let arr = map.get(idx);
      if (!arr) { arr = []; map.set(idx, arr); }
      arr.push({ rival: rv });
    }
    return map;
  }

  // keepIn holds a wide sign gantry fully on screen when the car hugs a
  // shoulder and the view shifts sideways: it is centred, trimmed to the
  // screen width and clamped to the screen edges instead of being cut off.
  // st is the sprite's own little state object (up = shown). A prop clipped by
  // a crest or hill edge is only shown once 4 rows clear the edge, and stays
  // shown until the edge covers it completely. Without that dead band a far
  // prop peeking over a crest blinks on and off as the rounded road edge and
  // the sprite top step across each other by a pixel.
  function drawRoadSprite(spr, p1, seg, offset, worldW, keepIn, st, lift) {
    let destW = worldW * p1.w, destH = destW * spr.h / spr.w;
    // Far specks under 3 px tall would only blink on the crest edge, so they
    // stay out until they are big enough to read; size grows with approach.
    if (destW > 760 || destW < 1 || destH < 2.5) { if (st) st.up = false; return; }
    // lift floats a sprite above the road (flying cards and beacons).
    const up = lift ? lift * p1.w : 0;
    let destX = p1.x + p1.w * offset - destW / 2;
    if (keepIn) {
      const maxW = W - 8;
      if (destW > maxW) { destH *= maxW / destW; destW = maxW; destX = 4; }
      else destX = clamp(destX, 4, W - 4 - destW);
    }
    if (destX > W || destX + destW < 0) { if (st) st.up = false; return; }
    if (st) {
      const x = Math.round(destX), y = Math.round(p1.y - destH - up), w = Math.round(destW), h = Math.round(destH);
      const rows = seg.clip - y;
      const onScreen = w >= 1 && h >= 1 && x < W && x + w > 0;
      st.up = onScreen && (st.up ? rows > 0 : rows >= (h < 4 ? h : 4));
      if (!st.up) return;
    }
    drawClipped(ctx, spr, destX, p1.y - destH - up, destW, destH, seg.clip);
  }

  // Queue lamp boxes (in screen pixels) for the glow pass after the weather.
  function queueLamps(specBoxes, spr, dx, dy, destW, type, phase) {
    const k = destW / spr.w, boxes = [];
    for (let i = 0; i < specBoxes.length; i++) {
      const b = specBoxes[i];
      boxes.push([dx + b[0] * k, dy + b[1] * k, Math.max(1, b[2] * k), Math.max(1, b[3] * k)]);
    }
    lampQueue.push({ t: type, boxes: boxes, phase: phase || 0 });
  }

  function drawSceneSprites(withCars) {
    if (withCars) lampQueue.length = 0;
    const CL = withCars ? carLightState() : null;
    const wantLight = !!CL && CL.light > 0.02, wantHaz = !!CL && CL.hazard;
    const baseIdx = findSegment(G.position).index;
    const spec = stageSpec();
    const carMap = withCars ? buildCarBuckets() : null;
    for (let n = DRAW_DIST - 1; n >= 0; n--) {
      const idx = baseIdx + n;
      if (idx >= G.segments.length) continue;
      const seg = G.segments[idx];
      if (seg.p1.camera.z <= CAM_DEPTH) continue;
      const p1 = seg.p1.screen, p2 = seg.p2.screen;
      if (withCars) {
        const list = carMap.get(idx);
        if (list) {
          for (const car of list) {
            const t = clamp((car.rival ? car.rival.rz - seg.p1.world.z : car.z - seg.p1.world.z) / SEG_LEN, 0, 1);
            const sx = lerp(p1.x, p2.x, t), sy = lerp(p1.y, p2.y, t), sw = lerp(p1.w, p2.w, t);
            if (car.rival) {
              const rv = car.rival;
              const spr = Art.carSprite(rv.car, rv.paint);
              const destW = rv.worldW * sw, destH = destW * spr.h / spr.w;
              if (destW > 560 || destW < 1.0) continue;
              const dx = sx + sw * rv.offset / spec.half - destW / 2, dy = sy - destH;
              drawClipped(ctx, spr, dx, dy, destW, destH, seg.clip);
              // Rival tail lamps glow when the lights are on.
              if (wantLight && destW > 6 && seg.clip > dy + destH * 0.62) {
                const rfam = Art.CARS[rv.car] ? Art.CARS[rv.car].family : 0;
                queueLamps(Art.heroTailRects(rfam), spr, dx, dy, destW, 'tail', 0);
              }
              if (destW > 13) {
                const tw = rv.name.length * 6 - 1;
                const tx = Math.round(clamp(dx + destW / 2, tw / 2 + 2, W - tw / 2 - 2));
                const ty = Math.max(1, Math.round(dy - 9));
                Art.drawText(ctx, rv.name, tx, ty, 1, rv.tag, 'center', { shadow: '#0d161f' });
              }
              continue;
            }
            let key = car.spriteKey + (car.dir < 0 ? 'f' : '');
            if (car.spriteKey === 'police') key = 'police' + ((G.frame >> 3) & 1) + (car.dir < 0 ? 'f' : '');
            const spr = Art.SPR[key];
            if (!spr) continue;
            const destW = car.worldW * sw, destH = destW * spr.h / spr.w;
            if (destW > 560 || destW < 1.0) continue;
            const cdx = sx + sw * car.offset / spec.half - destW / 2;
            drawClipped(ctx, spr, cdx, sy - destH, destW, destH, seg.clip);
            // Weather lights: tail lamps and oncoming headlamps come on when
            // visibility drops; slow vehicles (vans, pickups, buses, trucks)
            // also blink their hazard flashers in fog and bad weather.
            if (destW > 6 && seg.clip > sy - destH * 0.36) {
              const lamps = Art.carLampSpec(car.spriteKey);
              if (lamps) {
                const front = car.dir < 0, view = front ? lamps.front : lamps.rear;
                if (wantLight) queueLamps(front ? view.head : view.tail, spr, cdx, sy - destH, destW, front ? 'head' : 'tail', 0);
                if (wantHaz && lamps.slow) queueLamps(view.haz, spr, cdx, sy - destH, destW, 'haz', car.phase);
              }
            }
            // Amber blinker on the right rear corner while this car signals
            // and eases over to the right-hand lane.
            if (car.chg && destW > 7 && ((G.frame >> 2) & 1) === 0) {
              const bw = Math.max(1, Math.round(destW * 0.1)), bh = Math.max(1, Math.round(destH * 0.09));
              ctx.fillStyle = '#ffd23a';
              ctx.fillRect(Math.round(cdx + destW * 0.82), Math.round(sy - destH * 0.6), bw, bh);
              ctx.fillStyle = '#fff4b8';
              ctx.fillRect(Math.round(cdx + destW * 0.82), Math.round(sy - destH * 0.6), Math.max(1, bw - 1), 1);
            }
          }
        }
      }
      // Widened stretches clear the roadside on the new-lane side and hide
      // full-width gantries; an overpass segment clears its roadside so the
      // piers stand on open ground. The tunnel clearance gantry spans the
      // road, so on a widened stretch it widens with the road instead.
      const wL = seg.xl || 0, wR = seg.xr || 0, widened = wL > 0.01 || wR > 0.01;
      const overHere = !!(G.dyn && G.dyn.over && G.dyn.over.length && G.dyn.over.some(o => o.idx === idx));
      const sprites = seg.sprites;
      for (let i = 0; i < sprites.length; i++) {
        const s = sprites[i];
        if (s.knocked || overHere) continue;
        let spr = Art.SPR[s.key];
        // Right-shoulder lamps use the mirrored sprite so the arm reaches
        // over the road on both sides.
        if (spr && s.offset > 0 && s.key.indexOf('lamp') === 0) spr = Art.SPR[s.key + 'R'] || spr;
        if (widened) {
          if (Math.abs(s.offset) < 0.99) {
            if (spr && s.key === 'tunnelGantry') {
              const fL = wL / spec.half, fR = wR / spec.half;
              drawRoadSprite(spr, p1, seg, (fR - fL) / 2, s.worldW * (1 + (fL + fR) / 2), true, s);
            }
            continue;
          }
          if (s.offset > 0 ? wR > 0.01 : wL > 0.01) continue;
        }
        if (spr) drawRoadSprite(spr, p1, seg, s.offset, s.worldW, s.key.indexOf('fork_') === 0, s);
      }
      if (G.zoneMap) {
        const zl = G.zoneMap.get(idx);
        if (zl) for (let i = 0; i < zl.length; i++) {
          const s = zl[i];
          if (s.knocked) continue;
          const spr = Art.SPR[s.key];
          // Zone boards use the same clip as the road, so a lane-closed board
          // on a crest segment peeks over the crest with the road.
          if (spr) drawRoadSprite(spr, p1, seg, s.offset, s.worldW, false, s);
        }
      }
      // Pickups (storm stages).
      if (G.pickupMap) {
        const pl = G.pickupMap.get(idx);
        if (pl) for (let i = 0; i < pl.length; i++) {
          const p = pl[i];
          if (p.taken) continue;
          const spr = Art.SPR[p.kind === 'time' ? 'pickTime' : 'pickTurbo'];
          if (spr) drawRoadSprite(spr, p1, seg, p.x / spec.half, 0.12, false, p);
        }
      }
      // Time-toll lanes: the floating pass card with its glow and beam in the
      // lane, and the toll reader gantry that names the era it jumps to.
      if (G.timeMap) {
        const tl = G.timeMap.get(idx);
        if (tl) for (let i = 0; i < tl.length; i++) {
          const it = tl[i], g = it.gate;
          if (it.type === 'gate') {
            if (g.done) continue;
            const key = g.kind === 'past' ? 'gatePast' : g.kind === 'present' ? 'gateNow' : (g.destKind === 'bad' ? 'gateBad' : 'gateGood');
            const spr = Art.SPR[key];
            // Full-width bridge (same span as the guide gantries): zone
            // sprites take worldW in playerX-like units (destW = worldW *
            // ROAD_KEEP * p1.w), so 3.24 matches pushTo(..., 3.24) exactly:
            // posts on both verges, board over the median lane at road centre.
            if (spr) drawRoadSprite(spr, p1, seg, 0, 3.24, false, it.st);
          } else {
            const c = g.card;
            if (g.done || c.taken) continue;
            const cx = g.laneX / spec.half;
            const spr = Art.SPR[g.kind === 'past' ? 'timeCardPast' : g.kind === 'present' ? 'timeCardNow' : 'timeCardFuture'];
            const gl = Art.SPR.timeGlow, bm = Art.SPR.timeBeam;
            if (gl) drawRoadSprite(gl, p1, seg, cx, 0.62 / spec.half, false, it.glowSt);
            if (bm) drawRoadSprite(bm, p1, seg, cx, 0.13 / spec.half, false, it.beamSt);
            if (spr) drawRoadSprite(spr, p1, seg, cx, 0.44 / spec.half, false, it.st, 0.44);
          }
        }
      }
      // Dynamic-road features: overpass spans, cross-street signals and the
      // cars that cross the road on the red phase.
      if (G.featMap) {
        const fl = G.featMap.get(idx);
        if (fl) for (let i = 0; i < fl.length; i++) {
          const it = fl[i];
          const off = it.offFn ? it.offFn() : it.offset;
          if (off == null) continue;
          const spr = Art.SPR[it.keyFn ? it.keyFn() : it.key];
          if (!spr) continue;
          drawRoadSprite(spr, p1, seg, off, it.worldWFn ? it.worldWFn() : it.worldW, false, it.st);
        }
      }
    }
  }

  // Ice, water and oil sheen drawn straight onto the road surface for each lane patch.
  function drawZoneSurface() {
    if (!G.zones.length) return;
    const spec = stageSpec();
    const baseIdx = findSegment(G.position).index;
    for (let n = DRAW_DIST - 1; n >= 0; n--) {
      const idx = baseIdx + n;
      if (idx >= G.segments.length) continue;
      const seg = G.segments[idx];
      if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= seg.clip) continue;
      const z1 = idx * SEG_LEN, z2 = z1 + SEG_LEN;
      for (const zn of G.zones) {
        if (zn.type === 'cones') continue;
        if (z2 < zn.z0 || z1 > zn.z1) continue;
        const p1 = seg.p1.screen, p2 = seg.p2.screen, parity = idx % 2 === 0;
        for (const l of zn.lanes) {
          const f0 = -1 + (2 * l) / spec.total, f1 = -1 + (2 * (l + 1)) / spec.total;
          const ax = p1.x + p1.w * f0, bx = p1.x + p1.w * f1, cx = p2.x + p2.w * f1, dx2 = p2.x + p2.w * f0;
          if (zn.type === 'oil') {
            poly(ctx, ax, p1.y, bx, p1.y, cx, p2.y, dx2, p2.y, parity ? 'rgba(28,16,48,0.92)' : 'rgba(40,24,64,0.92)');
            for (let s = 0; s < 3; s++) {
              const o = 0.16 + s * 0.28 + (Math.sin(G.timeElapsed * 2.4 + idx * 0.5 + s) + 1) * 0.05;
              const ox1 = p1.x + p1.w * (f0 + (f1 - f0) * o), ox2 = p2.x + p2.w * (f0 + (f1 - f0) * (o + 0.06));
              const ow = Math.max(1, p1.w / 80);
              poly(ctx, ox1 - ow, p1.y, ox1 + ow, p1.y, ox2 + ow, p2.y, ox2 - ow, p2.y, s === 1 ? 'rgba(90,230,255,0.62)' : 'rgba(190,120,255,0.72)');
            }
            poly(ctx, ax, p1.y, bx, p1.y, bx, p1.y - Math.max(1, p1.w * 0.004), ax, p1.y - Math.max(1, p1.w * 0.004), 'rgba(230,210,255,0.55)');
          } else {
            poly(ctx, ax, p1.y, bx, p1.y, cx, p2.y, dx2, p2.y, parity ? 'rgba(56,122,184,0.80)' : 'rgba(42,100,160,0.80)');
            for (let s = 0; s < 2; s++) {
              const off = 0.22 + s * 0.3 + (Math.sin(G.timeElapsed * 3 + idx * 0.7 + s * 1.9) + 1) * 0.12;
              const sx1 = p1.x + p1.w * (f0 + (f1 - f0) * off), sx2 = p2.x + p2.w * (f0 + (f1 - f0) * off);
              const sw = Math.max(1, p1.w / 55);
              poly(ctx, sx1 - sw, p1.y, sx1 + sw, p1.y, sx2 + sw, p2.y, sx2 - sw, p2.y, 'rgba(224,244,255,0.75)');
            }
          }
        }
      }
    }
  }

  // Freeway median: a landscaped island on two-way stages.
  // Drawn as its own far-to-near pass after the road so that the planted
  // island and its guard rails stand up over the tarmac.
  function drawMedianRails() {
    const baseIdx = findSegment(G.position).index;
    const spec = stageSpec(), df = spec.forkFrac, ts = spec.leftHand ? -1 : 1;
    for (let n = DRAW_DIST - 1; n >= 0; n--) {
      const idx = baseIdx + n;
      if (idx >= G.segments.length) continue;
      const seg = G.segments[idx];
      if (!seg.median && seg.mbar == null) continue;
      if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= seg.clip) continue;
      const p1 = seg.p1.screen, p2 = seg.p2.screen;
      if (seg.mbar != null) {
        const nx = G.segments[idx + 1];
        const f2 = nx && nx.mbar != null ? nx.mbar : seg.mbar;
        drawZipperRail(p1.x + p1.w * seg.mbar, p1.y, p1.w, p2.x + p2.w * f2, p2.y, p2.w, idx, seg.mzip);
      } else {
        // The planted median stops before the Y gore and starts again on the
        // chosen branch, so both branches stay symmetric during the split.
        const nx = G.segments[idx + 1];
        const endCap = !!(nx && !nx.median);
        drawRail(p1.x + p1.w * df, p1.y, p1.w, p2.x + p2.w * df, p2.y, p2.w, seg.median, idx, seg.mstart, ts, endCap);
      }
    }
  }

  // Motorway edge guardrail: low steel W-beam along the outer rumble on both
  // sides of every open road stretch. Skipped where a ramp, merge wedge, gore,
  // crossing, bridge, tunnel, sky deck, finish zebra or shortcut ramp takes
  // over the road edge.
  function edgeRailOk(seg) {
    return !seg.sky && !seg.tunnel && !seg.bridge && !seg.finish && !seg.ramp && !seg.forkSplit &&
      !(seg.merge > 0) && !(seg.split > 0) && !(seg.conv > 0) && !seg.srS && !seg.sr2S && !(seg.xg > 0) && !seg.work;
  }
  function drawEdgeRails() {
    const baseIdx = findSegment(G.position).index;
    const spec = stageSpec();
    for (let n = DRAW_DIST - 1; n >= 0; n--) {
      const idx = baseIdx + n;
      if (idx >= G.segments.length) continue;
      const seg = G.segments[idx];
      if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= seg.clip) continue;
      if (!edgeRailOk(seg) || p2w(seg) < 1.6) continue;
      const p1 = seg.p1.screen, p2 = seg.p2.screen, parity = idx % 2 === 0;
      const rs = railStyleAt(seg), pal = railPal(rs);
      const exL1 = (seg.xl || 0) / spec.half * p1.w, exL2 = (seg.xl || 0) / spec.half * p2.w;
      const exR1 = (seg.xr || 0) / spec.half * p1.w, exR2 = (seg.xr || 0) / spec.half * p2.w;
      for (const s of [-1, 1]) {
        const e1 = s > 0 ? exR1 : exL1, e2 = s > 0 ? exR2 : exL2;
        const y1 = p1.y, y2 = p2.y;
        const x1 = p1.x + s * (p1.w + e1 + Math.max(1, p1.w / 8)), x2 = p2.x + s * (p2.w + e2 + Math.max(1, p2.w / 8));
        const h1 = Math.max(1, p1.w * 0.062), h2 = Math.max(1, p2.w * 0.062);
        const b1 = Math.max(0.6, p1.w * 0.015), b2 = Math.max(0.6, p2.w * 0.015);
        if (p2.w > 6) poly(ctx, x1 - b1, y1 + 1, x1 + b1, y1 + 1, x2 + b2, y2 + 1, x2 - b2, y2 + 1, 'rgba(20,26,32,0.55)');
        if (rs === 4) {
          // poured concrete Jersey barrier: pale sloped cap, shaded face, damp base, expansion joints
          const cw1 = b1 * 2.7, cw2 = b2 * 2.7, ch1 = h1 * 1.55, ch2 = h2 * 1.55;
          poly(ctx, x1 - cw1, y1 - ch1, x1 + cw1, y1 - ch1, x2 + cw2, y2 - ch2, x2 - cw2, y2 - ch2, parity ? pal.mid : pal.mid2);
          poly(ctx, x1 - cw1 * 0.8, y1 - ch1 * 1.2, x1 + cw1 * 0.8, y1 - ch1 * 1.2, x2 + cw2 * 0.8, y2 - ch2 * 1.2, x2 - cw2 * 0.8, y2 - ch2 * 1.2, parity ? pal.hi : pal.hi2);
          poly(ctx, x1 - cw1, y1 - ch1 * 0.24, x1 + cw1, y1 - ch1 * 0.24, x2 + cw2, y2 - ch2 * 0.24, x2 - cw2, y2 - ch2 * 0.24, pal.lo);
          if (parity) poly(ctx, x1 + cw1 * 0.55, y1 - ch1, x1 + cw1, y1 - ch1, x2 + cw2, y2 - ch2, x2 + cw2 * 0.55, y2 - ch2, pal.post);
        } else {
          // W-beam band in grey, blue or green coated steel: bright top flange, shaded web, dark lower lip
          poly(ctx, x1 - b1, y1 - h1, x1 + b1, y1 - h1, x2 + b2, y2 - h2, x2 - b2, y2 - h2, parity ? pal.hi : pal.hi2);
          poly(ctx, x1 - b1, y1 - h1 * 0.66, x1 + b1, y1 - h1 * 0.66, x2 + b2, y2 - h2 * 0.66, x2 - b2, y2 - h2 * 0.66, parity ? pal.mid : pal.mid2);
          poly(ctx, x1 - b1, y1 - h1 * 0.36, x1 + b1, y1 - h1 * 0.36, x2 + b2, y2 - h2 * 0.36, x2 - b2, y2 - h2 * 0.36, pal.lo);
          if (parity) {
            const pw = Math.max(1, p1.w * 0.016);
            poly(ctx, x1 - pw, y1, x1 + pw, y1, x1 + pw, y1 - h1 * 0.92, x1 - pw, y1 - h1 * 0.92, pal.post);
          }
        }
      }
    }
  }
  function p2w(seg) { return seg.p2.screen.w; }

  // Slight fog right on the horizon line: a soft band tinted from the stage
  // base colour, plus two thin slow smudges. Drawn after the far road and its
  // sprites so the road tip and the skyline melt into the horizon.
  function drawHorizonFog() {
    const hz = Math.round(clamp(HORIZON_Y + (G.camHy || 0), 2, VIEW_H - 2));
    const base = (G.stage && G.stage.palette && G.stage.palette.base) || '#5b98d6';
    const r = parseInt(base.slice(1, 3), 16), g = parseInt(base.slice(3, 5), 16), b = parseInt(base.slice(5, 7), 16);
    const fr = Math.round(r * 0.28 + 255 * 0.72), fg = Math.round(g * 0.28 + 255 * 0.72), fb = Math.round(b * 0.28 + 255 * 0.72);
    const y0 = Math.max(0, hz - 7), y1 = Math.min(VIEW_H, hz + 7);
    if (y1 <= y0) return;
    const fog = a => 'rgba(' + fr + ',' + fg + ',' + fb + ',' + a + ')';
    const grad = ctx.createLinearGradient(0, y0, 0, y1);
    grad.addColorStop(0, fog(0));
    grad.addColorStop(0.42, fog(0.17));
    grad.addColorStop(0.58, fog(0.15));
    grad.addColorStop(1, fog(0));
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, W, y1 - y0);
    const t = G.timeElapsed || 0, sp = 0.4 + (G.speed / MAX_SPEED) * 0.9;
    for (let i = 0; i < 2; i++) {
      const wd = 120 + i * 70;
      const x = Math.round(mod(i * 157 + t * (14 + i * 7) * sp, W + wd) - wd);
      ctx.fillStyle = fog(i === 0 ? 0.07 : 0.05);
      ctx.fillRect(x, hz - 3 + i * 4, wd, 2);
    }
  }

  // Per-stage era air: haze, tint and motes keyed by stage art, so the air of
  // each stage's PAST, GOOD FUTURE and BAD FUTURE matches its own sky.
  // past: [wash, bottom shade, mote colour]. good: [top wash, bottom wash, mote colour].
  // bad: [top smog, bottom shade, ember1 rgb, ember2 rgb, ash colour].
  const ERA_AIR = {
    coralbay:      { past: ['rgba(255,214,150,0.08)', 'rgba(40,30,20,0.14)', 'rgba(255,240,200,0.55)'], good: ['rgba(255,250,210,0.10)', 'rgba(150,160,90,0.08)', 'rgba(255,252,226,0.80)'], bad: ['rgba(110,16,26,0.22)', 'rgba(18,6,10,0.34)', [255, 150, 84], [255, 88, 62], 'rgba(206,156,140,0.16)'] },
    coast:      { past: ['rgba(255,150,80,0.10)', 'rgba(70,32,8,0.18)', 'rgba(255,226,170,0.55)'], good: ['rgba(255,204,120,0.16)', 'rgba(190,110,50,0.12)', 'rgba(255,244,212,0.80)'], bad: ['rgba(92,16,84,0.26)', 'rgba(20,6,30,0.34)', [255, 120, 170], [255, 90, 110], 'rgba(220,150,200,0.14)'] },
    skyway:     { past: ['rgba(120,120,210,0.12)', 'rgba(10,12,36,0.22)', 'rgba(255,226,160,0.55)'], good: ['rgba(140,220,255,0.10)', 'rgba(40,80,110,0.10)', 'rgba(200,255,240,0.80)'], bad: ['rgba(70,14,40,0.26)', 'rgba(12,6,18,0.36)', [255, 130, 80], [255, 80, 60], 'rgba(190,150,180,0.14)'] },
    paradox:    { past: ['rgba(255,160,150,0.09)', 'rgba(50,24,34,0.16)', 'rgba(255,230,200,0.55)'], good: ['rgba(255,236,170,0.12)', 'rgba(110,130,70,0.08)', 'rgba(255,246,206,0.80)'], bad: ['rgba(64,16,110,0.26)', 'rgba(12,6,26,0.36)', [95, 230, 214], [200, 90, 230], 'rgba(170,170,220,0.14)'] },
    mesa:       { past: ['rgba(255,160,60,0.12)', 'rgba(70,28,10,0.18)', 'rgba(255,230,180,0.55)'], good: ['rgba(255,220,140,0.14)', 'rgba(160,120,60,0.10)', 'rgba(255,248,216,0.80)'], bad: ['rgba(110,44,14,0.26)', 'rgba(24,10,8,0.36)', [255, 150, 70], [255, 104, 54], 'rgba(206,160,130,0.16)'] },
    harbor:     { past: ['rgba(255,170,140,0.09)', 'rgba(40,26,44,0.16)', 'rgba(255,230,190,0.55)'], good: ['rgba(255,170,150,0.14)', 'rgba(110,60,120,0.12)', 'rgba(255,232,212,0.80)'], bad: ['rgba(70,64,12,0.26)', 'rgba(10,12,8,0.38)', [255, 170, 70], [230, 200, 70], 'rgba(190,180,130,0.16)'] },
    ridge:      { past: ['rgba(255,196,150,0.07)', 'rgba(30,26,30,0.16)', 'rgba(255,236,206,0.55)'], good: ['rgba(220,240,255,0.10)', 'rgba(70,110,150,0.10)', 'rgba(240,250,255,0.80)'], bad: ['rgba(70,26,80,0.24)', 'rgba(12,8,22,0.34)', [255, 150, 200], [190, 170, 255], 'rgba(220,196,230,0.16)'] },
    stormcoast: { past: ['rgba(150,170,210,0.10)', 'rgba(14,24,34,0.20)', 'rgba(220,230,240,0.50)'], good: ['rgba(200,255,220,0.10)', 'rgba(60,130,120,0.08)', 'rgba(236,255,240,0.80)'], bad: ['rgba(10,44,56,0.26)', 'rgba(4,10,16,0.38)', [190, 240, 255], [255, 232, 130], 'rgba(160,200,215,0.16)'] }
  };

  // Era air: a colour grade and drifting motes that make the warm PAST, the
  // clean bright GOOD future and the scorched BAD future read apart at a
  // glance, in a race and in every stage preview. Each stage uses its own
  // colours (ERA_AIR), so the air does not flatten the eight stage worlds.
  function drawEraAir() {
    const era = G.era.cur;
    if (era === 'present') return;
    const key = (G.stage && G.stage.world && G.stage.world.art) || 'coralbay';
    const A = ERA_AIR[key] || ERA_AIR.coralbay;
    const tm = G.timeElapsed || 0, hy = clamp(HORIZON_Y + (G.camHy || 0), 0, VIEW_H);
    const span = Math.max(20, VIEW_H - hy);
    if (era === 'past') {
      ctx.fillStyle = A.past[0]; ctx.fillRect(0, 0, W, VIEW_H);
      ctx.fillStyle = A.past[1]; ctx.fillRect(0, VIEW_H - 22, W, 22);
      ctx.fillStyle = A.past[2];
      for (let i = 0; i < 26; i++) {
        const sx = (i * 53.7 + tm * (7 + (i % 5) * 2.3)) % W, sy = hy + 8 + ((i * 37.1 + Math.sin(tm * 0.6 + i) * 9 + span * 4) % span);
        if (i % 2 === 0) ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
      }
    } else if (era === 'good') {
      // Good Future air: clean light haze and rising motes in the stage colours.
      const gr = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      gr.addColorStop(0, A.good[0]); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, A.good[1]);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, VIEW_H);
      ctx.fillStyle = A.good[2];
      for (let i = 0; i < 24; i++) {
        const sx = (i * 61.3 + Math.sin(tm * 0.5 + i * 1.7) * 14 + W * 4) % W;
        const sy = VIEW_H - ((i * 41.7 + tm * (11 + (i % 4) * 3)) % (VIEW_H + 20)) + 4;
        const tw = (Math.sin(tm * 3 + i * 2.1) + 1) * 0.5;
        if (tw > 0.35) { ctx.globalAlpha = 0.35 + tw * 0.5; const q = tw > 0.8 ? 2 : 1; ctx.fillRect(Math.round(sx), Math.round(sy), q, q); ctx.globalAlpha = 1; }
      }
    } else {
      // Bad future air: smog gradient, dark corners, embers and ash in the
      // stage colours (red for the capital, yellow-green for the refinery,
      // cyan for the storm barrage and so on).
      const gr = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      gr.addColorStop(0, A.bad[0]); gr.addColorStop(0.4, 'rgba(0,0,0,0)'); gr.addColorStop(1, A.bad[1]);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, VIEW_H);
      for (let e = 0; e < 2; e++) {
        const col = A.bad[2 + e];
        for (let k = 0; k < 15; k++) {
          const id = k * 2 + e;
          const sx = (id * 47.9 + Math.sin(tm * 0.9 + id * 1.3) * 16 + tm * (9 + (id % 6) * 2) + W * 8) % W;
          const sy = VIEW_H - ((id * 33.3 + tm * (16 + (id % 5) * 4)) % (VIEW_H + 20)) + 6;
          const fl = 0.45 + 0.55 * Math.abs(Math.sin(tm * 5 + id * 1.9)), q = k % 4 === 0 ? 2 : 1;
          ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (fl * 0.8).toFixed(2) + ')';
          ctx.fillRect(Math.round(sx), Math.round(sy), q, q);
        }
      }
      ctx.fillStyle = A.bad[4];
      for (let i = 0; i < 10; i++) {
        const sx = (i * 97.3 + tm * 26) % (W + 80) - 40, sy = hy + 10 + ((i * 23.7) % Math.max(1, VIEW_H - hy - 20));
        ctx.fillRect(Math.round(sx), Math.round(sy), 14, 1);
      }
    }
  }

  let eraMixCv = null, eraMixCtx = null;
  function drawWorld(withCars) {
    // The skyline follows the stage sections: G.sky.cur is the view of the
    // section the car is in, cross-faded in from G.sky.prev over G.sky.t.
    // A time jump cross-fades the whole world (sky, skyline and blimps) from
    // the old era to the new one over SKY_FADE seconds.
    const sk = G.sky, era = G.era;
    const hy = G.camHy || 0, roll = G.camRoll || 0, tm = G.timeElapsed || 0;
    // bgOffset is the road-curve pan; skyPan adds the exit/merge pan stamped
    // on the road segments (planRoute).
    const bg = G.bgOffset + (G.skyPan || 0);
    G.stage.palette = eraPalette(G.stage, era.cur);
    if (era.cur === era.prev || era.t >= 1) {
      Art.drawBackdrop(ctx, eraAssets(era.cur), bg, hy, roll, sk.cur, sk.prev, sk.t, tm, blimpInfo(era.cur));
    } else {
      if (!eraMixCv) { eraMixCv = document.createElement('canvas'); eraMixCv.width = W; eraMixCv.height = VIEW_H; eraMixCtx = eraMixCv.getContext('2d'); eraMixCtx.imageSmoothingEnabled = false; }
      Art.drawBackdrop(eraMixCtx, eraAssets(era.prev), bg, hy, roll, sk.cur, sk.prev, sk.t, tm, blimpInfo(era.prev));
      ctx.drawImage(eraMixCv, 0, 0);
      ctx.save(); ctx.globalAlpha = clamp(era.t, 0, 1);
      Art.drawBackdrop(ctx, eraAssets(era.cur), bg, hy, roll, sk.cur, sk.prev, sk.t, tm, blimpInfo(era.cur));
      ctx.restore();
    }
    // Inside a tunnel the open sky above the horizon is covered by dark rock
    // and roof. Near the exit the cover fades out, so daylight outside shows
    // through the transparent exit portal ahead.
    const camSegT = findSegment(G.position + PLAYER_Z);
    if (camSegT && camSegT.tunnel) {
      let te = camSegT.index;
      while (te < G.segments.length && te - camSegT.index < 80 && G.segments[te] && G.segments[te].tunnel) te++;
      const cover = clamp((te - camSegT.index - 16) / 26, 0, 1);
      if (cover > 0.01) {
        ctx.save(); ctx.globalAlpha = cover;
        const tg = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 6);
        tg.addColorStop(0, '#070a11'); tg.addColorStop(0.55, '#0c111b'); tg.addColorStop(1, '#18202f');
        ctx.fillStyle = tg; ctx.fillRect(0, 0, W, HORIZON_Y + 6);
        ctx.restore();
      }
      // Daylight bloom around the exit portal as the car nears the exit.
      const left = te - camSegT.index;
      const glow = clamp(1 - left / 30, 0, 1);
      if (glow > 0.01) {
        ctx.save();
        const rg = ctx.createRadialGradient(W / 2, HORIZON_Y + 16, 6, W / 2, HORIZON_Y + 16, 100);
        rg.addColorStop(0, 'rgba(255,246,220,' + (0.40 * glow).toFixed(3) + ')');
        rg.addColorStop(0.45, 'rgba(190,230,255,' + (0.18 * glow).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(190,230,255,0)');
        ctx.fillStyle = rg; ctx.fillRect(W / 2 - 110, 0, 220, VIEW_H);
        ctx.restore();
      }
    }
    renderRoad();
    if (withCars) drawZoneSurface();
    drawMedianRails();
    drawEdgeRails();
    drawSceneSprites(withCars);
    drawHorizonFog();
  }

  // ---------------- player + effects ----------------
  function drawShadow(cx, cy, rx, ry, alpha) {
    ctx.fillStyle = 'rgba(0,0,0,' + alpha.toFixed(2) + ')';
    for (let dy = -ry; dy <= ry; dy++) {
      const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.001))));
      if (hw > 0) ctx.fillRect(Math.round(cx - hw), cy + dy, hw * 2 + 1, 1);
    }
  }

  function drawFlames(carX, carY, big) {
    const speedPct = clamp(G.speed / MAX_SPEED, 0, 1.2);
    let len = G.speed > 200 ? 2 + Math.floor(speedPct * 4) : 0;
    if (G.turboActive) len += 5 + (G.frame % 4 < 2 ? 2 : 0);
    if (len <= 0) return;
    const sy = big ? carY + 72 : carY + 36;
    const dxs = big ? [-28, 28] : [-14, 14];
    for (let k = 0; k < 2; k++) {
      const fx = Math.round(carX + dxs[k]);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        let w = big ? (i < 3 ? 6 : i < len * 0.55 ? 5 : 3) : (i < 2 ? 3 : i < len * 0.55 ? 2 : 1);
        let col = t < 0.3 ? '#fff6d8' : t < 0.62 ? '#ffc44e' : '#e86a32';
        if (G.turboActive && t > 0.6 && ((G.frame + i + k) % 5 === 0)) col = '#fffbe8';
        const wx = fx - Math.floor(w / 2) + (k === 0 ? 0 : (G.frame % 2));
        ctx.fillStyle = col;
        ctx.fillRect(wx, Math.round(sy + i), w, big ? 2 : 1);
      }
    }
  }

  // The player car is drawn 1.22x its sprite size in gameplay (about 88 px
  // wide of 320) and sits low in the frame, so the higher camera shows a band
  // of road above its roof; it still fits inside a lane at the car's depth.
  // The tail is the pivot of every driving view, so the car swings into a rear
  // three-quarter view as the steering eases through each turn level: the side
  // of the car rolls in frame by frame in a left or right turn, then settles
  // back to the straight rear view.
  // Per-frame lamp data: traffic lamps are queued while the scene sprites are
  // drawn and lit in drawCarLamps() after the weather layer; playerLamp holds
  // the player car's frame so the headlight beam and lamps follow the sprite.
  let playerLamp = null;
  const lampQueue = [];
  const PLAYER_SCALE = 1.22;
  // Headlight beam layer: the cones go to this scratch canvas, the player's
  // car shape is cut out of it, and the result is added over the weather.
  const beamCv = document.createElement('canvas'); beamCv.width = W; beamCv.height = VIEW_H;
  const beamCtx = beamCv.getContext('2d');
  beamCtx.imageSmoothingEnabled = false;

  function drawPlayer() {
    playerLamp = null;
    const sc = PLAYER_SCALE;
    const carH = Art.CAR_H * sc;
    const baseTop = VIEW_H - carH - 2;
    const fam = (CARS[G.carIndex] && CARS[G.carIndex].family) | 0;
    // Follow the camera sway so the car stays on the lane center at its depth.
    const carX = W / 2 + G.steerVis * 3 - camSwayPx();
    const jumping = G.jumpH > 0.5;
    const groundY = baseTop + carH - 2;
    // Shadow stays flat on the road under the car; it shrinks and fades in a jump.
    drawShadow(carX, groundY + 1, jumping ? 44 - G.jumpH * 0.2 : 43, 4, jumping ? Math.max(0.1, 0.34 - G.jumpH * 0.004) : 0.32);

    // Planted on the road: the body rattles with the engine at speed, but the
    // tires never leave the tarmac except on a ramp jump.
    const rattle = (!jumping && G.crash <= 0 && G.speed > 150 && Math.floor(G.timeElapsed * 48) % 2 === 0) ? 1 : 0;
    const tire = (G.speed > 150 && Math.floor(G.timeElapsed * 18) % 2 === 1) ? 1 : 0;
    const anchorX = spr => (spr.ax != null ? spr.ax : Art.CAR_W / 2);
    // The car shows a three-quarter view only while the player steers: the
    // road curve never turns the car by itself. Like the reference sheet,
    // each car has only THREE 3/4 turn frames per side: lean 1 (light), lean
    // 2 (medium) and lean 3 (deep); a full side view never shows.
    const vis = clamp(G.steerVis, -1, 1);

    if (G.crash > 0) {
      // Crash: the car skids on a light turn view, hops, then settles on the
      // rear view. No full sideways sprite.
      const prog = clamp(1 - G.crash / G.crashMax, 0, 1);
      const lean = prog < 0.55 ? 3 : prog < 0.85 ? 2 : 0;
      const dir = lean === 0 ? 'C' : (G.spinDir < 0 ? 'L' : 'R');
      const spr = Art.carSprite(G.carIndex, G.colorIndex, '_' + dir + lean + '_0');
      const hop = Math.sin(prog * Math.PI) * 10;
      const cdx = Math.round(carX - anchorX(spr) * sc), cdy = Math.round(baseTop + 1 - hop);
      const cw = Math.round(spr.canvas.width * sc), ch = Math.round(spr.canvas.height * sc);
      ctx.drawImage(spr.canvas, cdx, cdy, cw, ch);
      playerLamp = { dx: cdx, dy: cdy, dw: cw, dh: ch, sc: sc, lean: lean, dir: dir, fam: fam, spr: spr };
      return;
    }

    // Chosen car: a light rear three-quarter view that follows the wheel only,
    // with two tire positions. It returns to straight when centred.
    const a = Math.abs(vis);
    const lean = a > 0.58 ? 3 : a > 0.30 ? 2 : a > 0.10 ? 1 : 0;
    const dir = lean === 0 ? 'C' : (vis < 0 ? 'L' : 'R');
    const spr = Art.carSprite(G.carIndex, G.colorIndex, '_' + dir + lean + '_' + tire);
    const swing = lean === 0 ? 0 : (vis < 0 ? -1 : 1) * lean;
    const dx = Math.round(carX - anchorX(spr) * sc + swing), dy = Math.round(baseTop - rattle - G.jumpH);
    const dw = Math.round(spr.canvas.width * sc), dh = Math.round(spr.canvas.height * sc);
    ctx.drawImage(spr.canvas, dx, dy, dw, dh);
    playerLamp = { dx: dx, dy: dy, dw: dw, dh: dh, sc: sc, lean: lean, dir: dir, fam: fam, spr: spr };

    // Turn signals. NVintage Class cars sweep the three blocks of their tail
    // light bar from the inner block to the outer block as sequential
    // indicators (inner, inner+middle, all three, dark gap). Classic Class cars
    // keep the corner-lamp blink. They stand down while the weather hazard
    // flashers are on (both corners flash together instead).
    const hazWx = carLightState().hazard;
    if (G.state === 'playing' && !hazWx && Math.abs(vis) > 0.06 && fam === 1) {
      Art.drawNvSignal(ctx, dx, dy, sc, lean, vis < 0 ? -1 : 1, G.timeElapsed);
    } else if (G.state === 'playing' && !hazWx && Math.abs(vis) > 0.06 && (G.timeElapsed % 0.56) < 0.30) {
      const rwL = lean === 0 ? 72 : [0, 67, 64, 60][lean], kk = rwL / 72;
      const lr = lean === 0 ? (vis < 0 ? -31 : 28) : (vis < 0 ? (-rwL / 2 + 5 * kk) : (rwL / 2 - 8 * kk));
      const lx = Math.round(dx + (anchorX(spr) + lr) * sc), lyy = Math.round(dy + 21.6 * sc);
      const lw = Math.max(3, Math.round(3 * kk * sc)), lh = Math.max(2, Math.round(2.8 * sc));
      ctx.fillStyle = 'rgba(255,170,56,0.50)';
      ctx.fillRect(lx - 2, lyy - 1, lw + 4, lh + 2);
      ctx.fillStyle = 'rgba(255,206,104,0.94)';
      ctx.fillRect(lx, lyy, lw, lh);
      ctx.fillStyle = 'rgba(255,246,208,0.96)';
      ctx.fillRect(lx + 1, lyy, Math.max(1, lw - 2), 1);
    }

    // Start-line light flash: the tail lamps pulse when the GO! shows.
    if (G.state === 'playing' && G.goT < 0.7 && G.goT >= 0 && fam !== 1) {
      const al = 0.5 + 0.5 * Math.sin(G.goT * 42);
      ctx.fillStyle = 'rgba(255,236,170,' + (0.3 + al * 0.55).toFixed(2) + ')';
      const ly = Math.round(dy + 22 * sc), cx0 = Math.round(carX + swing);
      ctx.fillRect(Math.round(cx0 - 31 * sc), ly, Math.round(16 * sc), Math.round(2.6 * sc));
      ctx.fillRect(Math.round(cx0 + 15 * sc), ly, Math.round(16 * sc), Math.round(2.6 * sc));
    }
  }

  function drawParticles() {
    for (const p of G.particles) {
      ctx.globalAlpha = clamp((p.life / p.maxLife) * 1.5, 0, 1);
      ctx.fillStyle = p.col;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedLines() {
    if (G.state !== 'playing') return;
    const boost = G.turboActive;
    const sp = G.speed / MAX_SPEED;
    if (!boost && sp < 0.9) return;
    // Radial wind streaks that rush past the edges of the view: a light
    // shimmer at full speed, a full tunnel of streaks while the rocket burns.
    const n = boost ? 30 : 10;
    const t = G.timeElapsed;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.37 + (i % 3) * 0.05;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ph = mod(t * (1.5 + (i % 5) * 0.3) + i * 0.271, 1);
      const r0 = 84 + ph * 150, len = (boost ? 20 : 10) + ((i * 7) % 13) + ph * 16;
      const x0 = 160 + ca * r0, y0 = 104 + sa * r0 * 0.62;
      const x1 = 160 + ca * (r0 + len), y1 = 104 + sa * (r0 + len) * 0.62;
      if ((x0 < -20 && x1 < -20) || (x0 > W + 20 && x1 > W + 20) || (y0 < -10 && y1 < -10) || (y0 > 174 && y1 > 174)) continue;
      ctx.globalAlpha = (0.12 + 0.34 * (1 - ph)) * (boost ? 1 : 0.6);
      ctx.strokeStyle = boost ? ((i % 3 === 0) ? '#bfeaff' : '#fff0c8') : '#fff6e0';
      ctx.lineWidth = (i % 4 === 0) ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(Math.round(x0) + 0.5, Math.round(y0) + 0.5); ctx.lineTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------- HUD + messages ----------------
  function drawMessage() {
    if (G.state === 'playing' && G.goT < 0.85 && !G.introClear) {
      const rows = ['#fff6d8', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c', '#e85840', '#c9583c'];
      Art.drawBigText(ctx, 'GO!', 160, 72, 3, rows, 'center', 4, '#3c2414');
    }
    if (!G.msg) return;
    Art.drawText(ctx, G.msg.text, 160, G.msg.y, G.msg.scale, G.msg.color, 'center', { shadow: '#0d1820', shadowX: 2, shadowY: 2 });
  }

  // Stage intro card: slides in at the top for the first 1.9 seconds of a stage.
  // On a fork hand-over a slim strip shows the cleared stage, the time extend,
  // the round points and the new stage name for 2.8 seconds, so the road stays
  // in view while the next stage starts at speed.
  function introDur() { return G.introClear ? 2.8 : 1.9; }
  function drawStageIntro() {
    const dur = introDur();
    if (G.state !== 'playing' || G.goT >= dur || G.route) return;
    const t = G.goT;
    let a = 1;
    if (t < 0.12) a = clamp(t / 0.12, 0.25, 1);
    if (t > dur - 0.35) a = clamp((dur - t) / 0.35, 0, 1);
    const def = G.stage;
    // lands at y 28, below the FULL and pause keys of the phone overlay
    const y0 = 28 + Math.round((1 - clamp(t / 0.16, 0, 1)) * -40);
    ctx.globalAlpha = a;
    if (G.introClear) {
      uiBox(6, y0, 308, 37, { cut: 4, line: UI.lineHi, fill: 'rgba(5,12,20,0.88)' });
      ctx.fillStyle = def.accent; ctx.fillRect(14, y0 + 2, 292, 1); ctx.fillRect(14, y0 + 34, 292, 1);
      Art.drawText(ctx, 'STAGE ' + G.introClear + ' CLEAR!  +' + G.introExtend + ' SEC', 14, y0 + 6, 1, def.accent, 'left', { shadow: '#0d1820' });
      const last = G.champ && G.champ.last;
      if (last) {
        const me = last.rows[0];
        const pos = 1 + last.rows.filter(r => r.pts > me.pts).length;
        Art.drawText(ctx, 'ROUND ' + last.stage + ': ' + ordinal(pos) + '  +' + me.pts + ' PTS', 306, y0 + 6, 1, '#ffe07a', 'right', { shadow: '#0d1820' });
      }
      Art.drawBigText(ctx, def.name, 14, y0 + 17, 2, ['#fff6d8', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c'], 'left', 1, '#2f1c14');
      Art.drawText(ctx, 'STAGE ' + legNo() + ' OF ' + MAIN_STAGE_COUNT, 306, y0 + 21, 1, '#9fb4c2', 'right', { shadow: '#0d1820' });
      ctx.globalAlpha = 1;
      return;
    }
    uiBox(6, y0, 308, 58, { cut: 4, line: UI.lineHi, fill: 'rgba(5,12,20,0.90)' });
    ctx.fillStyle = def.accent; ctx.fillRect(14, y0 + 2, 292, 1); ctx.fillRect(14, y0 + 55, 292, 1);
    // stage badge
    uiBox(12, y0 + 9, 40, 38, { cut: 3, line: def.accent, fill: 'rgba(10,24,36,0.92)' });
    Art.drawText(ctx, G.practice != null ? 'PRAC' : G.bonus ? 'BONUS' : 'STAGE', 32, y0 + 12, 1, '#9fb4c2', 'center');
    Art.drawBigText(ctx, G.practice != null ? 'P' : G.bonus ? 'B' : String(legNo()), 32, y0 + 22, 2, LED_GOLD, 'center', 1, '#1c1208');
    let head;
    if (G.practice != null) head = 'PRACTICE MODE  -  ' + DIFFS[G.difficulty].name + ' LEVEL';
    else if (G.bonus) head = 'BONUS STAGE  -  ' + DIFFS[G.difficulty].name + ' LEVEL';
    else head = 'STAGE ' + legNo() + ' OF ' + MAIN_STAGE_COUNT + '  -  ' + DIFFS[G.difficulty].name + ' LEVEL';
    Art.drawText(ctx, head, 58, y0 + 8, 1, def.accent, 'left', { shadow: '#0d1820' });
    Art.drawText(ctx, def.name, 58, y0 + 17, 2, '#fff6d8', 'left', { shadow: '#3a2414', shadowX: 1, shadowY: 2 });
    Art.drawText(ctx, def.sub + '  -  ' + weatherName(G.weather) + '  -  ' + (def.oncoming ? '2-WAY' : 'ONE-WAY'), 58, y0 + 36, 1, '#c8d8e0', 'left', { shadow: '#0d1820' });
    const extra = G.practice != null ? 'NO RIVALS - LEARN THE STAGE' : (G.rivals.length + ' RIVALS - FINISH IN THE TOP 3 FOR A BONUS');
    // Bonus races use the same rival grid as the main stages.
    Art.drawText(ctx, extra, 58, y0 + 45, 1, '#8fa8b4', 'left');
    ctx.globalAlpha = 1;
  }

  // Small race plate: position gap to the next rival, hazard state, and the chase timer.
  function drawRaceInfo() {
    if (G.state !== 'playing' || G.goT < introDur() || G.route) return;
    const hasRivals = G.rivals.length > 0;
    const hazard = G.inWater || G.onOil;
    if (G.practice == null && G.continues > 0 && !G.chase) {
      uiBox(206, 4, 74, 12, { cut: 2, line: UI.lineHi, fill: 'rgba(5,12,20,0.86)' });
      ctx.fillStyle = '#8fe08a'; ctx.fillRect(209, 7, 2, 6);
      Art.drawText(ctx, 'CONTINUE x' + G.continues, 246, 6, 1, '#8fe08a', 'center', { shadow: '#0d1820' });
    }
    if (hasRivals || hazard) {
      // starts at x 36 so the FULL key never covers the race plate
      const x = 36, y = 4, w = 98, h = 21;
      uiBox(x, y, w, h, { cut: 3, line: UI.lineHi, fill: 'rgba(5,12,20,0.86)' });
      ctx.fillStyle = G.stage.accent; ctx.fillRect(x + 3, y + 3, 2, h - 6);
      let l1, c1, l2, c2;
      if (G.onOil) { l1 = 'OIL SLICK'; c1 = '#d8c8f0'; l2 = 'LOW GRIP'; c2 = '#ffffff'; }
      else if (G.inWater) { l1 = 'WATER'; c1 = '#9fd8f0'; l2 = 'SPRAY DRAG'; c2 = '#ffffff'; }
      else if (G.leading) { l1 = 'LEAD ' + G.aheadName; c1 = '#8fe08a'; l2 = 'GAP ' + G.gapSec.toFixed(1) + 'S'; c2 = '#fff6dc'; }
      else { l1 = G.aheadName + ' AHEAD'; c1 = '#ffb07a'; l2 = 'GAP ' + G.gapSec.toFixed(1) + 'S'; c2 = '#fff6dc'; }
      Art.drawText(ctx, l1, x + 9, y + 4, 1, c1, 'left', { shadow: '#0d1820' });
      Art.drawText(ctx, l2, x + 9, y + 12, 1, c2, 'left', { shadow: '#0d1820' });
    }
    if (G.chase) {
      const left = Math.max(0, G.chase.dur - G.chase.t);
      const blink = Math.floor(G.timeElapsed * 5) % 2 === 0;
      // sits right of the race plate and left of the pause key
      const x = 140, y = 3, w = 148, h = 23;
      uiBox(x, y, w, h, { cut: 3, line: blink ? '#8fd4ff' : '#3a5a70', fill: 'rgba(5,12,20,0.88)' });
      Art.drawText(ctx, 'POLICE CHASE  ' + left.toFixed(1) + 'S', x + w / 2, 6, 1, blink ? '#8fd4ff' : '#ffffff', 'center', { shadow: '#0d1820' });
      ctx.fillStyle = '#16242e'; ctx.fillRect(x + 10, 16, w - 20, 3);
      ctx.fillStyle = blink ? '#ff7a5c' : '#8fd4ff'; ctx.fillRect(x + 10, 16, Math.round((w - 20) * (left / G.chase.dur)), 3);
    }
  }

  // ---------------- windscreen time-pass HUD ----------------
  // The top of the screen is the windscreen (OutRun 2019 treats the whole view
  // as the cockpit glass). As soon as the car takes a pass card this slip
  // slides down over the horizon: a lit ticket icon, TIME PASS, the metres
  // left to the reader gantry and the era in bold. It blinks when the gantry
  // is close. Inside an open toll lane WITHOUT the card the slip turns amber
  // (NO PASS: PAST and PRESENT stay shut) or red (BAD FUTURE: the FUTURE lane
  // still fires). See updateTimeGates for the rule.
  const PASS_COL = { past: '#ffb46a', present: '#ffd36a', future: '#7fe8d8' };
  function passHudState(absZ) {
    if (!G.timeGates || !G.timeGates.length) return null;
    let held = null, nopass = null;
    for (const g of G.timeGates) {
      if (g.done || g.z < absZ) continue;
      if (g.card.taken) { if (!held || g.z < held.z) held = g; }
      else if (!nopass && absZ > g.passZ + 300 && Math.abs(G.playerX - g.laneX) <= XLANE * 0.64) nopass = g;
    }
    return held || nopass;
  }
  function drawPassHud() {
    if (G.state !== 'playing' || G.route) return;
    const absZ = G.position + PLAYER_Z;
    const g = passHudState(absZ);
    if (!g) return;
    const held = g.card.taken;
    const age = held ? Math.max(0, G.timeElapsed - (g.card.at || 0)) : 1;
    const inA = clamp(age / 0.16, 0, 1);
    const cyc = Math.floor(G.timeElapsed * 6) % 2 === 0;
    const left = Math.max(0, g.z - absZ);
    const distM = Math.round(left * TOP_KMH / 3.6 / MAX_SPEED);
    const near = left < 5000;                                  // last 25 segs: blink
    let col, head, label;
    if (held) {
      col = PASS_COL[g.kind]; head = 'TIME PASS';
      label = g.kind === 'past' ? 'PAST' : g.kind === 'present' ? 'PRESENT' : 'GOOD FUTURE';
    } else if (g.kind === 'future') { col = '#ff6a6a'; head = 'NO PASS'; label = 'BAD FUTURE'; }
    else { col = '#ff9a62'; head = 'NO PASS'; label = g.kind === 'past' ? 'PAST' : 'PRESENT'; }
    const w = 128, h = 19, x = 160 - (w >> 1), y = 26 + Math.round((1 - inA) * -10);
    const lit = near ? cyc : true;
    ctx.save();
    ctx.globalAlpha = inA;
    uiBox(x, y, w, h, { cut: 4, line: lit ? col : UI.lineHi, fill: 'rgba(6,14,24,0.86)' });
    ctx.fillStyle = col; ctx.fillRect(x + 6, y + 1, w - 12, 1);
    ctx.fillRect(x + 1, y + 6, 1, 3); ctx.fillRect(x + w - 2, y + 6, 1, 3);
    // ticket icon: a small pass with a diamond cut (in hand) or a slash (none)
    const ix = x + 6, iy = y + 4;
    ctx.fillStyle = col; ctx.fillRect(ix, iy, 14, 11);
    ctx.fillStyle = '#0a1622'; ctx.fillRect(ix + 1, iy + 1, 12, 9);
    ctx.fillStyle = col;
    if (held) {
      ctx.fillRect(ix + 6, iy + 2, 2, 1); ctx.fillRect(ix + 5, iy + 3, 4, 1); ctx.fillRect(ix + 4, iy + 4, 6, 3); ctx.fillRect(ix + 5, iy + 7, 4, 1); ctx.fillRect(ix + 6, iy + 8, 2, 1);
    } else {
      ctx.fillRect(ix + 4, iy + 2, 2, 1); ctx.fillRect(ix + 5, iy + 3, 2, 2); ctx.fillRect(ix + 6, iy + 5, 2, 2); ctx.fillRect(ix + 7, iy + 7, 2, 1);
      ctx.fillStyle = '#ff6a6a'; ctx.fillRect(ix + 3, iy + 8, 8, 1);
    }
    Art.microText(ctx, head, x + 24, y + 3, 1, held ? col : '#ffd0c0', 'left');
    Art.microText(ctx, near ? 'TOLL NOW' : 'TOLL ' + distM + 'M', x + w - 5, y + 3, 1, held ? '#fff3d6' : col, 'right');
    Art.drawText(ctx, label, x + 24, y + 10, 1, lit ? col : '#fff6dc', 'left', { shadow: '#0d1820' });
    // shine sweep across the glass as the slip arrives
    if (held && age < 0.5) {
      const sx = x + 4 + Math.round((w - 8) * clamp((age - 0.16) / 0.34, 0, 1));
      ctx.globalAlpha = inA * 0.5; ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, y + 2, 1, h - 4);
    }
    ctx.restore();
  }

  // ---------------- HUD + shared cockpit UI ----------------
  // OutRun 2019's dark glass dash and Lotus's clock bars: cut-corner plates,
  // thin steel edges, LED digits, gold accents.
  const UI = {
    glass: 'rgba(6,14,22,0.90)', line: '#1f3648', lineHi: '#3d5a6e',
    gold: '#ffd36a', green: '#9fe08a', cream: '#fff3d6', dim: '#7f97a6', red: '#ff7a5c'
  };
  const LED_GOLD = ['#fff6d2', '#ffe9a2', '#ffdc78', '#ffd160', '#f7c350', '#e9b242', '#d8a036'];
  const LED_RED = ['#fff0dc', '#ffd0a8', '#ffb07c', '#ff8f62', '#f57452', '#e25c44', '#cc4a3a'];

  // ---------------- car-colour HUD theme ----------------
  // Every cockpit colour comes from the selected car paint: trim lines, dial
  // rims and needles, the POWER pips, the lit indicator box, the floor rail
  // and the digits. Grey, silver and black cars get a chrome ice-blue tint so
  // the dash stays visible.
  function hexRgb(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [205, 0, l];
    const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function hslCss(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    const f = n => {
      const k = (n + h / 30) % 12;
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return 'rgb(' + f(0) + ',' + f(8) + ',' + f(4) + ')';
  }
  // LED digit gradient rows: [saturation factor, lightness] for the car colour.
  const HUD_LED = [[0.65, 0.92], [0.8, 0.85], [0.92, 0.79], [1, 0.72], [1, 0.66], [1, 0.6], [0.95, 0.54]];
  function carTheme() {
    const paint = CARS[G.carIndex] && CARS[G.carIndex].paints[G.colorIndex];
    const rgb = hexRgb((paint && paint.swatch) || '#ffb24a');
    const hsl = rgbHsl(rgb[0], rgb[1], rgb[2]);
    const grey = hsl[1] < 0.22;
    const h = grey ? 205 : hsl[0];
    const s = grey ? 0.26 : clamp(hsl[1] * 1.2 + 0.16, 0.58, 0.95);
    return {
      glow: hslCss(h, s * 0.8, 0.86), hi: hslCss(h, s, 0.72), mid: hslCss(h, s, grey ? 0.68 : clamp(hsl[2] + 0.2, 0.5, 0.6)),
      lo: hslCss(h, s * 0.85, 0.4), deep: hslCss(h, s * 0.7, 0.16), dark: hslCss(h, s * 0.7, 0.09),
      face: hslCss(h, s * 0.6, 0.065), face2: hslCss(h, s * 0.62, 0.13), rail: hslCss(h, s * 0.58, 0.105),
      ink: hslCss(h, s * 0.3, 0.9), inkDim: hslCss(h, s * 0.42, 0.68),
      led: HUD_LED.map(p => hslCss(h, s * p[0], p[1]))
    };
  }

  function uiFill(x, y, w, h, cut, col) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    cut = Math.max(0, Math.min(cut == null ? 3 : cut, Math.floor(h / 2), Math.floor(w / 2)));
    ctx.fillStyle = col;
    for (let r = 0; r < h; r++) {
      const d = r < cut ? cut - r : (r >= h - cut ? r - (h - cut) + 1 : 0);
      if (w - d * 2 > 0) ctx.fillRect(x + d, y + r, w - d * 2, 1);
    }
  }
  function uiBox(x, y, w, h, opt) {
    opt = opt || {};
    const cut = opt.cut == null ? 3 : opt.cut;
    if (opt.line) uiFill(x, y, w, h, cut, opt.line);
    const i = opt.line ? 1 : 0;
    uiFill(x + i, y + i, w - i * 2, h - i * 2, Math.max(0, cut - i), opt.fill || UI.glass);
  }
  function uiKey(x, y, label, col) {
    const w = Art.textWidth(label, 1) + 8;
    uiBox(x, y - 1, w, 11, { cut: 2, line: col || UI.lineHi, fill: '#122430' });
    Art.drawText(ctx, label, x + 4, y + 1, 1, col || UI.cream, 'left');
    return w;
  }
  // Small inked stamp badge: cut-corner box with a micro text line. Used for
  // the digital freeway stamp on the route monitor.
  function uiStamp(x, y, label, ink) {
    const w = Art.microWidth(label, 1) + 8, h = 10;
    uiBox(x, y, w, h, { cut: 2, line: ink, fill: 'rgba(6,12,18,0.92)' });
    ctx.fillStyle = ink;
    ctx.fillRect(x + 3, y - 1, w - 6, 1);
    for (let tx = x + 3; tx < x + w - 4; tx += 4) ctx.fillRect(tx, y + h, 2, 1);
    Art.microText(ctx, label, x + 4, y + 3, 1, ink, 'left');
  }
  function uiHints(cx, y, items) {
    let total = 0;
    for (const it of items) total += (it[0] ? Art.textWidth(it[0], 1) + 8 + 4 : 0) + Art.textWidth(it[1], 1) + 10;
    total -= 10;
    let x = Math.round(cx - total / 2);
    for (const it of items) {
      if (it[0]) x += uiKey(x, y, it[0], UI.gold) + 4;
      Art.drawText(ctx, it[1], x, y + 1, 1, '#c9d8de', 'left');
      x += Art.textWidth(it[1], 1) + 10;
    }
  }
  // Dark glass dash band at the bottom of the screen (HUD, title, car select).
  function dashBase() {
    const top = HUD_Y;
    ctx.fillStyle = '#050a0f'; ctx.fillRect(0, top, W, HUD_H);
    ctx.fillStyle = '#8b9aa2'; ctx.fillRect(0, top, W, 1);
    ctx.fillStyle = '#2c3c46'; ctx.fillRect(0, top + 1, W, 1);
    ctx.fillStyle = '#0c1922'; ctx.fillRect(0, top + 2, W, 2);
    ctx.fillStyle = '#0a141c'; ctx.fillRect(0, top + 4, W, HUD_H - 6);
    ctx.fillStyle = '#07101a'; ctx.fillRect(0, top + HUD_H - 2, W, 2);
    ctx.fillStyle = 'rgba(120,170,200,0.045)';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, top + 4, 8, HUD_H - 6);
    // neon trim in the selected car paint, with a soft glow row under it
    const th = carTheme();
    ctx.fillStyle = th.hi; ctx.fillRect(0, top + 2, W, 1);
    ctx.globalAlpha = 0.3; ctx.fillStyle = th.hi; ctx.fillRect(0, top + 3, W, 2); ctx.globalAlpha = 1;
  }

  // ---------------- in-race dashboard ----------------
  // The housing is one continuous frame shaped like the layout sketch: a low
  // clock block on the left, a wedge pod whose top edge climbs to the right
  // with a row of oval POWER pips rising along it, a raised roof box over the
  // wedge end, a readout plate on the right with the round needle gauges
  // standing proud of it, and a floor rail under everything. All colours come
  // from the player car paint (carTheme).

  // Pixel-crisp disc and oval fills (no anti-aliasing blur on the 320 px canvas).
  function hudDisc(cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    ctx.fillStyle = col;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) + 0.35);
      ctx.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
    }
  }
  function hudOval(cx, cy, rx, ry, col) {
    ctx.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) {
      const hw = Math.max(1, Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.25)))));
      ctx.fillRect(cx - hw, cy + dy, hw * 2, 1);
    }
  }
  // Round gauge: rim ring, dark face, end-of-sweep colour band, tick dots,
  // needle with a tail, hub cap. frac 0..1 sweeps clockwise from lower-left
  // (135 deg) over the top to lower-right (405 deg).
  function hudGauge(cx, cy, r, frac, th, o) {
    o = o || {};
    const start = 135, sweep = 270, rad = Math.PI / 180;
    hudDisc(cx, cy, r, th.lo);
    hudDisc(cx, cy, r - 1, th.deep);
    hudDisc(cx, cy, r - 2, th.face);
    // rim sheen on the upper-left arc
    ctx.fillStyle = o.rim || th.hi;
    for (let a = 196; a <= 252; a += 5) ctx.fillRect(Math.round(cx + Math.cos(a * rad) * (r - 0.4)), Math.round(cy + Math.sin(a * rad) * (r - 0.4)), 1, 1);
    // colour band at the end of the sweep (the car-coloured "red line")
    if (o.zone) {
      ctx.fillStyle = th.hi;
      const rr = r - 3.1;
      for (let k = 0; k <= (o.zone[1] - o.zone[0]) * sweep; k += 2.5) {
        const a = (start + o.zone[0] * sweep + k) * rad;
        ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
      }
    }
    // tick dots: majors brighter
    const nT = o.ticks || 12, majorEvery = o.major || 4;
    for (let k = 0; k <= nT; k++) {
      const a = (start + (k / nT) * sweep) * rad, major = k % majorEvery === 0;
      const rr = major ? r - 3.2 : r - 2.2;
      ctx.fillStyle = major ? th.ink : th.mid;
      ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1);
    }
    // needle with a dark under-stroke so it reads on any face colour
    const f = clamp(frac, 0, 1), na = (start + f * sweep) * rad;
    const L = r - 2.4, nx = cx + Math.cos(na) * L, ny = cy + Math.sin(na) * L;
    const nw = o.needleW || 1.6;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#000000'; ctx.globalAlpha = 0.5; ctx.lineWidth = nw + 1;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = o.needle || th.glow; ctx.lineWidth = nw;
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(na) * 2.2, cy - Math.sin(na) * 2.2); ctx.lineTo(nx, ny); ctx.stroke();
    ctx.lineCap = 'butt';
    hudDisc(cx, cy, o.hubR || 1.8, th.hi);
    ctx.fillStyle = th.face; ctx.fillRect(cx, cy, 1, 1);
  }

  // Housing outline row of the dashboard frame for column x (see drawHUD).
  function hudFrameTop(x) {
    if (x <= 64) return 196;                                    // clock block
    if (x <= 134) return Math.round(196 - (x - 64) * 14 / 70);  // slope 196 -> 182
    if (x < 147) return 182;                                    // shoulder
    if (x <= 201) return 180;                                   // roof
    return 187;                                                 // right readout plate
  }

  function drawHUD() {
    const th = carTheme();
    dashBase();
    const boosting = G.turboActive, flash = (G.frame >> 2) % 2 === 0;
    const spd = Math.round(speedKmh());

    // ---- one-piece dashboard housing (silhouette of the layout sketch) ----
    for (let x = 2; x <= 318; x++) {
      const t = hudFrameTop(x);
      ctx.fillStyle = th.lo; ctx.fillRect(x, t, 1, 1);                    // top outline
      ctx.fillStyle = th.face; ctx.fillRect(x, t + 1, 1, 213 - t - 1);    // face down to the rail
      if (x > 2 && x < 318 && x !== 201) { ctx.fillStyle = th.deep; ctx.fillRect(x, t + 1, 1, 1); } // inner bevel
    }
    // roof right wall down to the readout plate, and the two inner seams
    ctx.fillStyle = th.lo; ctx.fillRect(201, 180, 1, 33);        // roof end / plate seam (rows 180..212)
    ctx.fillStyle = th.deep; ctx.fillRect(202, 189, 1, 24);
    ctx.fillStyle = th.lo; ctx.fillRect(64, 196, 1, 17);         // clock block right wall
    ctx.fillStyle = th.hi; ctx.fillRect(3, 197, 4, 1);           // bright tab on the block inner corner

    // ---- floor rail: base strip across the whole housing ----
    ctx.fillStyle = th.rail; ctx.fillRect(2, 213, 317, 11);
    ctx.fillStyle = th.lo;
    ctx.fillRect(2, 213, 317, 1); ctx.fillRect(2, 223, 317, 1);
    ctx.fillRect(2, 213, 1, 11); ctx.fillRect(318, 213, 1, 11);
    ctx.fillRect(66, 214, 1, 9);                                 // era cell | info strip seam

    // ---- clock block (low left block): countdown clock, TIME caption above ----
    const lowTime = G.time <= 10;
    Art.microText(ctx, 'TIME', 5, 190, 1, lowTime ? (flash ? '#ff8a6a' : '#ffc0a0') : th.inkDim, 'left');
    const timeCols = lowTime ? (flash ? LED_RED : LED_GOLD) : (G.time <= 15 ? LED_GOLD : th.led);
    // Clock as MM'SS: one race clock runs across all four stages.
    const tsec = Math.min(99 * 60 + 59, Math.max(0, Math.ceil(G.time)));
    const timeStr = pad(Math.floor(tsec / 60), 2) + "'" + pad(tsec % 60, 2);
    Art.drawBigText(ctx, timeStr, 4, 199, 2, timeCols, 'left', 1, lowTime ? '#2a0e0a' : th.dark);

    // ---- raised roof box: POWER state annunciator ----
    let pwr = 'CHARGE', pFill = th.face2, pLine = th.lo, pText = th.mid;
    if (boosting) { pwr = 'BOOST!'; pFill = flash ? '#fffbe8' : th.glow; pLine = th.ink; pText = th.deep; }
    else if (G.turboPrime > 0.001) { pwr = 'ROCKET'; pFill = flash ? th.glow : th.hi; pLine = th.ink; pText = th.deep; }
    else if (G.turboCharge >= 0.999) { pwr = 'READY'; pFill = flash ? th.hi : th.mid; pLine = th.glow; pText = th.dark; }
    else if (G.turboCharge > 0.05) { pwr = 'CHARGING'; pLine = th.hi; pText = th.glow; }
    uiBox(147, 181, 54, 13, { line: pLine, fill: pFill });
    Art.drawText(ctx, pwr, 174, 184, 1, pText, 'center');

    // ---- POWER wedge: caption above the slope, nine oval pips climbing it ----
    Art.microText(ctx, 'POWER', 67, 186, 1, boosting ? (flash ? th.ink : th.glow) : th.hi, 'left');
    for (let i = 0; i < 9; i++) {
      const px = 74 + Math.round(i * 7.5), py = 207 - Math.round(i * 1.5);
      hudOval(px, py, 3, 4, th.deep);
      const lit = boosting || G.turboCharge * 9 - i >= 0.5;
      if (lit) {
        hudOval(px, py, 2.4, 3.4, boosting ? (flash ? '#fffbe8' : th.glow) : (i < 3 ? th.mid : i < 6 ? th.hi : th.glow));
        ctx.fillStyle = boosting ? '#ffffff' : th.ink;
        ctx.fillRect(px - 1, py - 2, 2, 1);
      } else {
        hudOval(px, py, 2.2, 3.1, th.face);
      }
    }

    // ---- TURBO pips and gear window under the roof ----
    const turboOn = boosting || G.turboPrime > 0, turboFull = boosting || G.turboPrime >= 0.999;
    Art.microText(ctx, 'TURBO', 147, 196, 1, turboOn ? (flash ? th.ink : th.glow) : th.inkDim, 'left');
    for (let i = 0; i < 4; i++) {
      const x = 147 + i * 5, lit = boosting || G.turboPrime * 4 - i > 0.001;
      ctx.fillStyle = lit ? (turboFull ? (boosting && flash ? '#fffbe8' : th.glow) : th.mid) : th.deep;
      ctx.fillRect(x, 203, 4, 5);
      ctx.fillStyle = lit ? (turboFull ? th.ink : th.hi) : th.face;
      ctx.fillRect(x, 203, 4, 1);
    }
    uiBox(171, 195, 29, 16, { cut: 2, line: th.lo, fill: th.face2 });
    const manual = SETTINGS.gearbox === 1;
    Art.drawText(ctx, manual ? (G.gearLow ? 'LOW' : 'HIGH') : 'AUTO', 186, 200, 1, manual ? (G.gearLow ? th.glow : th.hi) : th.inkDim, 'center');

    // ---- readout plate: gauges stand proud of the top edge; speed and score ----
    const boostNeedle = flash ? th.ink : th.glow;
    hudGauge(221, 197, 13, spd / TOP_KMH, th, { zone: [0.8, 1], needle: boosting ? boostNeedle : th.glow, needleW: 1.8, hubR: 2.2 });
    hudGauge(236, 189, 7, boosting ? 1 : G.turboCharge, th, { ticks: 4, major: 1, needle: boosting ? boostNeedle : th.hi, needleW: 1.2, hubR: 1.2, rim: th.mid });
    // turbo tell-tale lamp: lights when the boost is armed or firing
    hudDisc(237, 205, 4, th.lo); hudDisc(237, 205, 3, th.face);
    if (turboOn) hudDisc(237, 205, boosting ? (flash ? 2 : 1.6) : 1.4, boosting ? boostNeedle : th.hi);
    const spdFlash = flash ? '#fffbe8' : th.glow;
    Art.drawBigText(ctx, pad(spd, 3), 245, 189, 2, boosting ? Array(7).fill(spdFlash) : th.led, 'left', 1, boosting ? th.deep : th.dark);
    Art.microText(ctx, 'KM/H', 246, 204, 1, boosting ? th.glow : th.inkDim, 'left');
    ctx.fillStyle = th.lo; ctx.fillRect(281, 189, 1, 19);
    Art.drawText(ctx, pad(Math.min(999999, G.score), 6), 283, 190, 1, boosting ? th.ink : th.glow, 'left', { shadow: th.dark });
    Art.microText(ctx, 'SCORE', 283, 200, 1, th.inkDim, 'left');

    // ---- floor rail: era stamp, mode, stage name, position badge, CP and bar ----
    const era = eraInfo(G.era.cur);
    uiStamp(4, 214, era.name, era.col);
    const modeStr = G.state === 'attract' ? 'DEMO' : G.bonus ? 'BONUS' : G.practice != null ? 'PRACTICE' : 'STG ' + legNo() + '/' + MAIN_STAGE_COUNT;
    Art.microText(ctx, modeStr, 70, 216, 1, th.hi, 'left');
    Art.drawText(ctx, G.stage.name, 70 + Art.microWidth(modeStr, 1) + 5, 214, 1, th.ink, 'left', { shadow: th.dark });
    if (G.rivals.length) {
      const p = G.place, ord = ordinal(p), bw = Art.textWidth(ord, 1) + 8, bx = 236 - bw;
      uiBox(bx, 214, bw, 9, { cut: 2, line: p <= 3 ? th.glow : th.lo, fill: p <= 3 ? th.hi : th.face2 });
      Art.drawText(ctx, ord, bx + 4, 215, 1, p <= 3 ? '#0c0f12' : th.inkDim, 'left');
    }
    const cps = G.checkpoints || [];
    const doneN = cps.filter(cp => cp.done).length, fin = doneN >= cps.length;
    Art.microText(ctx, fin ? 'FINISH' : 'CP ' + (doneN + 1) + '/' + cps.length, 241, 214, 1, fin ? th.glow : th.hi, 'left');
    // chequered finish mark at the right end of the CP row
    for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { ctx.fillStyle = (a + b) % 2 ? th.lo : th.ink; ctx.fillRect(310 + a * 2, 214 + b * 2, 2, 2); }
    const fz = Math.max(1, G.finishZ), prog = clamp((G.position + PLAYER_Z) / fz, 0, 1);
    const edges = [0];
    for (const cp of cps) edges.push(clamp(cp.z / fz, 0.02, 0.98));
    edges.push(1);
    for (let i = 1; i < edges.length; i++) if (edges[i] < edges[i - 1]) edges[i] = edges[i - 1];
    const nSeg = edges.length - 1, gap = 2, barY = 219, barW = 75;
    const segW = Math.max(2, Math.floor((barW - gap * (nSeg - 1)) / nSeg));
    const bx0 = 241 + Math.floor((barW - segW * nSeg - gap * (nSeg - 1)) / 2);
    for (let i = 0; i < nSeg; i++) {
      const sx = bx0 + i * (segW + gap), a = edges[i], b = edges[i + 1], f = clamp((prog - a) / Math.max(0.0001, b - a), 0, 1);
      ctx.fillStyle = th.dark; ctx.fillRect(sx, barY, segW, 4);
      ctx.fillStyle = th.lo; ctx.fillRect(sx, barY, segW, 1);
      if (f > 0) {
        const fw = Math.max(1, Math.round(segW * f));
        ctx.fillStyle = f >= 1 ? th.glow : th.hi; ctx.fillRect(sx, barY + 1, fw, 3);
        if (f < 1) { ctx.fillStyle = th.ink; ctx.fillRect(sx + fw - 1, barY + 1, 1, 3); }
      }
      if (i < nSeg - 1) { ctx.fillStyle = th.mid; ctx.fillRect(sx + segW, barY - 1, gap, 1); }
    }
  }

  // ---------------- minimal stage sheet (before start, after finish) ----------------
  // One calm dark card in two modes: before a stage (every branch open) and
  // after the finish (the picked branch is lit). The strip in the middle is
  // the stage's segment system: START, one node per fork with its branch
  // names, then the shared FINISH line.
  const SHEET_ROWS = ['#fffbe0', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c', '#d8553a', '#b84434'];
  function segStripData(stageIdx) {
    const def = STAGE_DEFS[stageIdx], bl = branchLen(def);
    const km = segs => Math.round(segs / 100);
    const nodes = [{ head: 'START', tag: 'LEG 1', km: km(bl.aLen), branches: [] }];
    for (let fi = 0; fi < def.forks.length; fi++) {
      nodes.push({ head: 'FORK ' + (fi + 1), tag: def.forks[fi] + '-WAY', km: km(bl.bLen), branches: def.forkNames[fi].slice() });
    }
    nodes.push({ head: 'FINISH', tag: 'SHARED', km: km(CONV_LEN + FINISH_LEN), branches: [] });
    return nodes;
  }
  // ---------------- GPS route visual ----------------
  // Sat-nav style strip of the current route: the real road shape (lateral
  // integration of the road curves, same maths as the STAGE MAP) lit in the
  // stage accent. At every fork the picked branch is marked with a diamond and
  // its name; the other branches of that fork peel off dim. START is a green
  // dot, FINISH a chequered flag. Used in STAGE SELECT with the preselected
  // choices (right/middle branch) and on the stage clear / run complete sheets
  // with the branches actually taken. opt: { stage, choices, taken, label, accent }.
  function drawGPSRoute(x, y, w, h, opt) {
    const segs = G.segments || [], N = segs.length;
    if (N < 2) return;
    const idx = clamp(opt.stage | 0, 0, STAGE_DEFS.length - 1), def = STAGE_DEFS[idx];
    const accent = opt.accent || def.accent || '#ffd36a';
    const choices = opt.choices || def.forks.map(() => 1);
    const fm = (G.routeMeta && G.routeMeta.forks) || [];
    const span = Math.max(1, N - 1), x0 = x + 10, xw = w - 20;
    // panel: dark glass, accent rule, faint sat-nav grid
    uiBox(x, y, w, h, { cut: 3, line: '#2c4a5e', fill: 'rgba(4,10,16,0.94)' });
    ctx.fillStyle = accent; ctx.fillRect(x + 4, y, w - 8, 1);
    ctx.fillStyle = 'rgba(110,150,170,0.10)';
    for (let gx = x0 + 12; gx < x + w - 6; gx += 16) ctx.fillRect(gx, y + 11, 1, h - 22);
    // ---- lateral integration of the real road ----
    const step = Math.max(1, Math.floor(N / 240));
    const lat = [], kc = [];
    let hd = 0, off = 0;
    for (let i = 0; i < N; i += step) { lat.push(off); kc.push(i); hd += (segs[i].curve || 0) * step; off += hd; }
    lat.push(off); kc.push(N - 1);
    const drift = lat[lat.length - 1] - lat[0];
    let lo = 1e9, hi = -1e9;
    for (let k = 0; k < lat.length; k++) { const v = lat[k] - lat[0] - drift * (kc[k] / span); lat[k] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
    const mid = (lo + hi) / 2, mag = Math.max(1e-6, Math.max(hi - mid, mid - lo));
    const yTop = y + 12, yBot = y + h - 14, yc = (yTop + yBot) / 2, amp = Math.max(2, (yBot - yTop) / 2);
    const px = i => x0 + clamp(i / span, 0, 1) * xw;
    const py = k => yc + ((lat[k] - mid) / mag) * amp * 0.86;
    const yAt = i => { const k = clamp(Math.round(i / step), 0, lat.length - 1); return py(k); };
    const yMid = Math.round(yc);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x0, yMid, xw, 1);

    // ---- other branches of each fork: dim slips peeling off and coming back ----
    for (let fi = 0; fi < fm.length; fi++) {
      const f = fm[fi], ar = f.arity || 2, c = clamp(choices[fi] < 0 ? 1 : choices[fi], 0, ar - 1);
      const gi = clamp(Math.round(f.goreZ / SEG_LEN), 0, N - 1), fx = px(gi), fy = yAt(gi);
      const len = Math.min(22, Math.max(9, xw / (fm.length + 1) * 0.36));
      for (let ci = 0; ci < ar; ci++) {
        if (ci === c) continue;
        const dir = ci < c ? -1 : 1, ex = Math.min(x + w - 6, fx + len), ey = clamp(fy + dir * 5.5, yTop, yBot);
        ctx.strokeStyle = '#071018'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + len * 0.55, fy + dir * 5, ex, ey); ctx.stroke();
        ctx.strokeStyle = ci === 0 ? '#3f8a74' : '#5a7a9a'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = ci === 0 ? '#4f9a82' : '#7a9ab8'; ctx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 3, 3);
      }
    }
    // ---- the route line ----
    ctx.save();
    ctx.beginPath();
    for (let k = 0; k < lat.length; k++) { const X = Math.round(px(kc[k])) + 0.5, Y = Math.round(py(k)) + 0.5; if (k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#061018'; ctx.lineWidth = 5.5; ctx.stroke();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.restore();
    // ---- fork markers + picked branch names ----
    const rowY = [y + h - 11, y + h - 5];
    for (let fi = 0; fi < fm.length; fi++) {
      const f = fm[fi], ar = f.arity || 2, c = clamp(choices[fi] < 0 ? 1 : choices[fi], 0, ar - 1);
      const gi = clamp(Math.round(f.goreZ / SEG_LEN), 0, N - 1), fx = Math.round(px(gi)), fy = Math.round(yAt(gi));
      ctx.fillStyle = '#061018'; ctx.fillRect(fx - 4, fy - 1, 9, 3); ctx.fillRect(fx - 1, fy - 4, 3, 9);
      ctx.fillStyle = accent; ctx.fillRect(fx - 2, fy - 1, 5, 3); ctx.fillRect(fx - 1, fy - 2, 3, 5);
      const name = (f.names && f.names[c]) || (def.forkNames[fi] || [])[c] || '';
      if (name) {
        const tw = Art.microWidth(name, 1), row = fi % 2, lx = clamp(fx, x + 5 + tw / 2, x + w - 5 - tw / 2), ly = rowY[row];
        ctx.fillStyle = 'rgba(255,210,120,0.5)'; ctx.fillRect(lx, ly - 2, 1, 2);
        Art.microText(ctx, name, Math.round(lx), ly, 1, '#fff2d0', 'center');
      }
    }
    // ---- START dot and FINISH chequered flag ----
    const sx = Math.round(px(0)), sy = Math.round(py(0));
    ctx.fillStyle = '#061018'; ctx.fillRect(sx - 3, sy - 3, 7, 7);
    ctx.fillStyle = '#8fe08a'; ctx.fillRect(sx - 2, sy - 2, 5, 5);
    const ex = Math.round(px(span)), ey = Math.round(py(lat.length - 1));
    ctx.fillStyle = '#061018'; ctx.fillRect(ex - 5, ey - 5, 11, 11);
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { ctx.fillStyle = (a + b) % 2 ? '#ffffff' : '#12181e'; ctx.fillRect(ex - 4 + a * 3, ey - 4 + b * 3, 3, 3); }
    // ---- header tags ----
    Art.microText(ctx, 'GPS', x + 6, y + 4, 1, accent, 'left');
    if (opt.label) Art.microText(ctx, opt.label, x + w - 6, y + 4, 1, '#9fb8c6', 'right');
  }
  // Segment strip: connected cards from START to FINISH. opt: stage, choices
  // (picked side per fork), taken (secret road per fork). Without choices
  // every branch is shown plain; with choices the picked branch is lit.
  function drawSegmentStrip(x, y, w, h, opt) {
    const nodes = segStripData(opt.stage), n = nodes.length, gap = 7;
    const nw = Math.floor((w - gap * (n - 1)) / n);
    const accent = (STAGE_DEFS[opt.stage] || G.stage).accent;
    const picked = opt.choices || null;
    const cy = y + Math.round(h / 2);
    let nx = x;
    for (let i = 0; i < n; i++) {
      const nd = nodes[i], fi = i - 1;
      const isFork = nd.branches.length > 0;
      const sel = isFork && picked ? picked[fi] : -1;
      const hot = isFork && sel >= 0;
      uiBox(nx, y, nw, h, { cut: 3, line: hot ? accent : UI.line, fill: hot ? 'rgba(13,30,44,0.95)' : 'rgba(9,20,30,0.95)' });
      ctx.fillStyle = hot || !isFork ? accent : '#2e4a5e';
      ctx.fillRect(nx + 5, y, nw - 10, 1);
      Art.drawText(ctx, nd.head, nx + 5, y + 5, 1, hot ? '#fff6dc' : accent, 'left');
      Art.microText(ctx, nd.tag, nx + 5, y + 15, 1, '#8fa6b4', 'left');
      Art.microText(ctx, nd.km + ' KM', nx + 5, y + 21, 1, '#ffd36a', 'left');
      for (let b = 0; b < nd.branches.length && b < 3; b++) {
        const on = sel === b, dim = hot && !on;
        const by = y + 29 + b * 6;
        ctx.fillStyle = on ? accent : (dim ? '#3d5a70' : '#c9a250');
        ctx.fillRect(nx + 4, by + 1, 3, 3);
        Art.microText(ctx, nd.branches[b], nx + 9, by, 1, on ? '#fff6dc' : (dim ? '#6b8494' : '#d8c690'), 'left');
      }
      nx += nw;
      if (i < n - 1) {
        ctx.fillStyle = '#5d7d92'; ctx.fillRect(nx, cy, gap, 1);
        ctx.fillStyle = hot ? accent : '#5d7d92';
        ctx.fillRect(nx + gap - 2, cy - 1, 1, 3); ctx.fillRect(nx + gap - 1, cy, 1, 1);
        nx += gap;
      }
    }
  }
  // Shared frame of the minimal sheet: dark card, accent rule, small caps
  // header row, big stage name, sub line, meta line, segment system, footer.
  function drawStageSheet(o) {
    const accent = o.accent || '#ffd36a';
    ctx.fillStyle = 'rgba(4,10,17,0.97)'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.fillStyle = accent; ctx.fillRect(16, 8, 288, 1);
    Art.drawText(ctx, o.head, 16, 13, 1, accent, 'left');
    Art.drawText(ctx, o.level, 304, 13, 1, '#8fa6b4', 'right');
    Art.drawBigText(ctx, o.name, 16, 21, 3, SHEET_ROWS, 'left', 2, '#2f1c14');
    if (o.block) o.block();
    Art.drawText(ctx, o.sub, 16, 47, 1, '#ffe07a', 'left');
    if (o.meta) {
      // Keep the left meta note clear of the right meta line: clip it with dots.
      const mRw = o.metaR ? Art.microWidth(o.metaR, 1) : 0, avail = 288 - mRw - (o.metaR ? 10 : 0);
      let mt = o.meta;
      if (Art.microWidth(mt, 1) > avail) { while (mt.length > 3 && Art.microWidth(mt + '..', 1) > avail) mt = mt.slice(0, -1); mt = mt.replace(/\s+$/, '') + '..'; }
      Art.microText(ctx, mt, 16, 59, 1, '#a8bcc8', 'left');
    }
    if (o.metaR) Art.microText(ctx, o.metaR, 304, 59, 1, '#8fa6b4', 'right');
    ctx.fillStyle = '#22394a'; ctx.fillRect(16, 68, 288, 1);
    if (o.gps) {
      // Post-stage sheets show the route as a GPS visual: the line lit in the
      // stage accent, the branch picked at each fork named and marked.
      Art.drawText(ctx, 'ROUTE GPS', 16, 73, 1, '#9fb8c6', 'left');
      Art.drawText(ctx, o.stripRight || '', 304, 73, 1, '#ffc85c', 'right');
      drawGPSRoute(16, 82, 288, 50, o.gps);
    } else {
      Art.drawText(ctx, 'SEGMENT SYSTEM', 16, 73, 1, '#9fb8c6', 'left');
      Art.drawText(ctx, o.stripRight || '', 304, 73, 1, '#ffc85c', 'right');
      drawSegmentStrip(16, 84, 288, 48, o.strip);
    }
    if (Math.floor(G.timeElapsed * 2.6) % 2 === 0) Art.drawText(ctx, o.prompt, 160, 148, 1, '#ffffff', 'center', { shadow: '#0d1820' });
    if (o.bar != null) {
      ctx.fillStyle = '#16242e'; ctx.fillRect(60, 160, 200, 3);
      const bw = Math.round(200 * clamp(o.bar, 0, 1));
      ctx.fillStyle = o.bar < 0.3 ? '#ff8a5c' : accent; ctx.fillRect(60, 160, bw, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(60, 160, bw, 1);
    }
    if (o.footL) Art.microText(ctx, o.footL, 16, 170, 1, '#6f8a9c', 'left');
    if (o.footR) Art.microText(ctx, o.footR, 304, 170, 1, '#6f8a9c', 'right');
  }
  // Post-stage sheet: stage clear with the result and the segment system,
  // the route taken lit on the strip.
  function drawStageClear() {
    const r = G.result || {}, accent = G.stage.accent;
    const rp = r.routePlan || { stage: G.stageIndex, choices: [], taken: [] };
    const sd = STAGE_DEFS[rp.stage] || G.stage;
    const routeTxt = (r.route || []).join(' > ');
    const scoreBlock = () => {
      Art.microText(ctx, 'SCORE', 304, 20, 1, '#7f97a6', 'right');
      Art.drawText(ctx, pad(r.score || 0, 6), 304, 26, 1, '#ffd36a', 'right', { shadow: '#0d1820' });
      Art.drawText(ctx, ordinal(r.place || 1) + ' / ' + (r.racers || 5), 304, 36, 1, '#ffe07a', 'right', { shadow: '#0d1820' });
    };
    drawStageSheet({
      accent: accent, head: 'STAGE ' + pad(r.stageNo || legNo(), 2) + '  CLEAR', level: DIFFS[G.difficulty].name + ' LEVEL',
      name: G.stage.name, block: scoreBlock,
      sub: 'TIME +' + (r.extend || 0) + ' SEC   CLEAR BONUS +' + (r.bonus || 0) + ' PTS',
      meta: 'NEXT: ' + (r.nextName || ''), metaR: routeTxt ? 'ROUTE: ' + routeTxt : '',
      strip: { stage: rp.stage, choices: rp.choices, taken: rp.taken },
      gps: { stage: rp.stage, choices: rp.choices, taken: rp.taken, label: 'ROUTE TAKEN', accent: accent },
      stripRight: sd.forks.length + ' FORKS  -  ' + routeCount(sd) + ' ROUTES',
      prompt: 'ENTER OR TAP: NEXT STAGE', bar: clamp(1 - G.stageClearT / 4.2, 0, 1),
      footL: 'ESC: TITLE', footR: r.champ ? 'POINTS  ' + r.champ : ''
    });
  }

  // Player headlight cones: on in the dark (NIGHT_STAGES) and whenever the
  // weather cuts visibility (rain, storm, fog, snow, dust). The light fades
  // out toward the horizon, is added over the weather layer so it reads
  // through rain and fog, and the car's own pixels are cut out of it so the
  // beam follows the body outline and never covers the car.
  function drawHeadlights() {
    if (!G.stage) return;
    if (G.state !== 'playing' && G.state !== 'attract' && G.state !== 'paused' && G.state !== 'standings' && G.state !== 'gameover' && G.state !== 'win') return;
    const a = clamp(carLightState().light, 0, 1);
    if (a <= 0.02) return;
    let fogA = 0, rainA = 0;
    for (const [k, w] of weatherLayers()) { if (k === 'fog') fogA = Math.max(fogA, w); else if (k === 'rain' || k === 'storm') rainA = Math.max(rainA, w); }
    const cx = W / 2 + G.steerVis * 4 - camSwayPx(), y0 = 152, y1 = HORIZON_Y - 2;
    const k = a * (1 + fogA * 0.45 + rainA * 0.18);
    const wide = 92 + fogA * 30, core = 46 + fogA * 18;
    const b = beamCtx, al = v => Math.min(0.5, v * k).toFixed(3);
    b.clearRect(0, 0, W, VIEW_H);
    // outer beam
    let g = b.createLinearGradient(0, y1, 0, y0);
    g.addColorStop(0, 'rgba(255,236,186,0)');
    g.addColorStop(0.45, 'rgba(255,236,186,' + al(0.10) + ')');
    g.addColorStop(1, 'rgba(255,236,186,' + al(0.22) + ')');
    b.fillStyle = g;
    b.beginPath(); b.moveTo(cx - 26, y0); b.lineTo(cx - wide, y1); b.lineTo(cx + wide, y1); b.lineTo(cx + 26, y0); b.closePath(); b.fill();
    // hot core where the light is strongest
    g = b.createLinearGradient(0, y1 + 12, 0, y0);
    g.addColorStop(0, 'rgba(255,246,214,0)');
    g.addColorStop(0.45, 'rgba(255,246,214,' + al(0.13) + ')');
    g.addColorStop(1, 'rgba(255,246,214,' + al(0.28) + ')');
    b.fillStyle = g;
    b.beginPath(); b.moveTo(cx - 16, y0); b.lineTo(cx - core, y1 + 12); b.lineTo(cx + core, y1 + 12); b.lineTo(cx + 16, y0); b.closePath(); b.fill();
    if (playerLamp) {
      b.globalCompositeOperation = 'destination-out';
      b.drawImage(playerLamp.spr.canvas, playerLamp.dx, playerLamp.dy, playerLamp.dw, playerLamp.dh);
      b.globalCompositeOperation = 'source-over';
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(beamCv, 0, 0);
    ctx.restore();
  }

  // Additive lamp glow drawn over the weather layer, so tail lamps, oncoming
  // headlights and hazard flashers stay bright in rain, storm and fog.
  function glowBoxes(boxes, kind, a, t, phase) {
    let k = a, col, hi, wide = 2, growF = 0.5;
    if (kind === 'haz') {
      k *= Art.hazardLevel(t, phase);
      if (k <= 0.01) return;
      col = [255, 150, 40]; hi = [255, 232, 150]; wide = 2; growF = 0.55;
    } else if (kind === 'head') { col = [255, 226, 166]; hi = [255, 250, 224]; wide = 3; growF = 0.7; }
    else { col = [255, 56, 40]; hi = [255, 150, 96]; wide = 2; growF = 0.5; }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const x = Math.round(b[0]), y = Math.round(b[1]), w = Math.max(1, Math.round(b[2])), h = Math.max(1, Math.round(b[3]));
      const grow = Math.max(1, Math.round(Math.min(w, h) * growF));
      ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (0.16 * k).toFixed(3) + ')';
      ctx.fillRect(x - grow * wide, y - grow * 2, w + grow * wide * 2, h + grow * 4);
      ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (0.30 * k).toFixed(3) + ')';
      ctx.fillRect(x - grow, y - grow, w + grow * 2, h + grow * 2);
      ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (0.42 * k).toFixed(3) + ')';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(' + hi[0] + ',' + hi[1] + ',' + hi[2] + ',' + (0.5 * k).toFixed(3) + ')';
      ctx.fillRect(x + (kind === 'haz' ? 0 : 1), y, Math.max(1, w - (kind === 'haz' ? 0 : 2)), Math.max(1, Math.round(h * 0.4)));
    }
    ctx.restore();
  }

  // Lamp pass after the weather: queued traffic and rival lamps (shifted with
  // the camera shake, like their sprites), then the player car's own
  // tail-lamp glow and automatic hazard flashers.
  function drawCarLamps(shx, shy) {
    const L = carLightState(), t = G.timeElapsed, la = clamp(L.light, 0, 1);
    if (lampQueue.length) {
      ctx.save();
      ctx.translate(shx || 0, shy || 0);
      for (let i = 0; i < lampQueue.length; i++) {
        const e = lampQueue[i];
        if (e.t === 'haz') glowBoxes(e.boxes, 'haz', 1, t, e.phase);
        else if (la > 0.02) glowBoxes(e.boxes, e.t, la, t, 0);
      }
      ctx.restore();
    }
    const pl = playerLamp;
    if (pl) {
      if (la > 0.02) Art.drawTailGlow(ctx, pl.dx, pl.dy, pl.sc, pl.lean, pl.dir, pl.fam, la);
      if (L.hazard) Art.drawHazard(ctx, pl.dx, pl.dy, pl.sc, pl.lean, pl.dir, pl.fam, t, 0);
    }
  }

  // Mini stage map: plots the real road curve of the current stage in a box.
  function drawCourseMap(x, y, w, h, prog, showCp) {
    const segs = G.segments || [], n = segs.length;
    if (n < 2) return;
    const step = Math.max(1, Math.floor(n / 140));
    let ax = 0, minX = 0, maxX = 0, cum = 0;
    const pts = [];
    for (let i = 0; i < n; i += step) {
      cum += stageCurve(segs[Math.min(n - 1, i + (step >> 1))]);
      ax += cum;
      pts.push([ax, i]);
      if (ax < minX) minX = ax;
      if (ax > maxX) maxX = ax;
    }
    const span = Math.max(1, maxX - minX);
    const px = v => x + ((v - minX) / span) * w;
    const py = k => y + h - 3 - (k / Math.max(1, pts.length - 1)) * (h - 6);
    ctx.save();
    ctx.fillStyle = 'rgba(3,8,13,0.97)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(x - 3, y - 3, w + 6, 1);
    ctx.fillStyle = '#1b3142'; ctx.fillRect(x - 3, y + h + 2, w + 6, 1);
    ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
    ctx.beginPath();
    for (let k = 0; k < pts.length; k++) { const X = px(pts[k][0]), Y = py(k); if (k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }
    ctx.strokeStyle = 'rgba(6,10,16,0.95)'; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 2; ctx.stroke();
    const at = frac => { const k = clamp(Math.round(frac * (pts.length - 1)), 0, pts.length - 1); return [px(pts[k][0]), py(k)]; };
    if (showCp) for (const cp of G.checkpoints) {
      const q = at(clamp(cp.z / Math.max(1, n * SEG_LEN), 0, 1));
      ctx.fillStyle = cp.done ? '#5f8f6a' : '#7fe0a0'; ctx.fillRect(Math.round(q[0]) - 2, Math.round(q[1]) - 2, 4, 4);
    }
    const s0 = at(0), s1 = at(1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(s0[0]) - 2, Math.round(s0[1]) - 2, 4, 4);
    ctx.fillStyle = '#ff6a4a'; ctx.fillRect(Math.round(s1[0]) - 2, Math.round(s1[1]) - 2, 4, 4);
    if (prog != null) {
      const q = at(clamp(prog, 0, 1));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(q[0]) - 3, Math.round(q[1]) - 3, 6, 6);
      ctx.fillStyle = '#e8402c'; ctx.fillRect(Math.round(q[0]) - 2, Math.round(q[1]) - 2, 4, 4);
    }
    ctx.restore();
  }

  function radioMax() { return audio.trackCount + 1; }
  function radioText(v) {
    v = v | 0;
    const n = audio.trackCount;
    return v === 0 ? 'AUTO' : v > n ? 'ENGINE ONLY' : 'TRACK ' + v;
  }

  // Pre-stage sheet: the minimal segment system of the stage with every
  // branch open. It holds for 3 seconds (or until ENTER or tap).
  function drawTrackSheet() {
    const def = G.stage, rule = stageRule(), info = rule ? RULE_INFO[rule] : null;
    const cps = G.checkpoints || [];
    const bonus = cps.reduce((n, c) => n + c.bonus, 0);
    const head = G.practice != null ? 'PRACTICE' : G.bonus ? 'BONUS STAGE' : 'STAGE ' + pad(legNo(), 2) + ' / ' + pad(MAIN_STAGE_COUNT, 2);
    drawStageSheet({
      accent: def.accent, head: head, level: DIFFS[G.difficulty].name + ' LEVEL',
      name: def.name,
      sub: def.leftHand ? (def.sub + '  -  LEFT-HAND DRIVE  -  ' + (def.length / 100).toFixed(1) + ' KM')
        : (def.sub + '  -  ' + (def.oncoming ? '2-WAY' : 'ONE-WAY') + '  -  ' + (def.length / 100).toFixed(1) + ' KM'),
      meta: info ? (info.name + '  -  ' + info.desc) : 'OPEN ROAD  -  NO SPECIAL HAZARDS',
      metaR: 'TIME TOLL LANES ON  -  ' + cps.length + ' CP  +' + bonus + ' PTS',
      strip: { stage: G.stageIndex },
      stripRight: def.forks.length + ' FORKS  -  ' + routeCount(def) + ' ROUTES',
      prompt: 'ENTER OR TAP: START RACE', bar: Math.max(0, 1 - G.trackT / 3.0)
    });
  }

  // Championship table after each stage.
  function drawStandings() {
    const last = G.champ && G.champ.last;
    ctx.fillStyle = 'rgba(4,10,17,0.94)'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(16, 4, 288, 1); ctx.fillRect(16, 177, 288, 1);
    const rows = ['#fffbe0', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c', '#d8553a', '#b84434'];
    Art.drawBigText(ctx, 'CHAMPIONSHIP', 160, 10, 2, rows, 'center', 3, '#2f1c14');
    if (!last) return;
    Art.drawText(ctx, 'ROUND ' + last.stage + ' OF ' + MAIN_STAGE_COUNT + '  -  ' + last.name + ' RESULT', 160, 32, 1, '#9fd0c8', 'center', { shadow: '#0d1820' });
    const sorted = last.rows.slice().sort((a, b) => b.total - a.total || b.pts - a.pts);
    uiBox(16, 42, 288, 106, { cut: 4, line: UI.line, fill: 'rgba(7,16,25,0.92)' });
    Art.drawText(ctx, 'POS', 38, 47, 1, '#ffb07a', 'center'); Art.drawText(ctx, 'DRIVER', 54, 47, 1, '#ffb07a', 'left');
    Art.drawText(ctx, 'STAGE', 212, 47, 1, '#ffb07a', 'center'); Art.drawText(ctx, 'TOTAL', 288, 47, 1, '#ffb07a', 'right');
    ctx.fillStyle = UI.line; ctx.fillRect(24, 56, 272, 1);
    for (let i = 0; i < sorted.length; i++) {
      const row = sorted[i], y = 61 + i * 17, me = row.name === 'YOU';
      if (me) {
        uiFill(23, y - 2, 274, 14, 2, '#17304a');
        ctx.fillStyle = '#ffd36a'; ctx.fillRect(25, y - 2, 4, 14);
      } else {
        ctx.fillStyle = i % 2 ? '#0d1c28' : '#0b1722'; ctx.fillRect(23, y - 2, 274, 14);
      }
      Art.drawText(ctx, String(i + 1), 38, y + 2, 1, i === 0 ? '#ffe07a' : '#d8e8e0', 'center', { shadow: '#0d1820' });
      Art.drawText(ctx, row.name, 54, y + 2, 1, me ? '#fff6dc' : '#c8d8e0', 'left', { shadow: '#0d1820' });
      Art.drawText(ctx, '+' + row.pts, 212, y + 2, 1, row.pts ? '#8fe08a' : '#5f7380', 'center');
      Art.drawText(ctx, String(row.total), 288, y + 2, 1, '#ffe07a', 'right', { shadow: '#0d1820' });
    }
    Art.drawText(ctx, 'POINTS: 9 - 6 - 4 - 2 - 1  AFTER EACH STAGE', 160, 153, 1, '#9fb4c0', 'center', { shadow: '#0d1820' });
    const left = Math.max(0, 1 - G.standT / 3.2);
    ctx.fillStyle = '#16242e'; ctx.fillRect(40, 162, 240, 3); ctx.fillStyle = '#8fe08a'; ctx.fillRect(40, 162, Math.round(240 * left), 3);
    if (Math.floor(G.timeElapsed * 3) % 2 === 0) Art.drawText(ctx, 'ENTER OR TAP: NEXT STAGE', 160, 169, 1, '#ffffff', 'center', { shadow: '#0d1820' });
  }

  function drawGameOver() {
    const r = G.result;
    ctx.fillStyle = 'rgba(4,10,16,0.84)'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.fillStyle = '#e85840'; ctx.fillRect(16, 3, 288, 1); ctx.fillRect(16, 177, 288, 1);
    const rows = ['#fff2d4', '#ffc27a', '#ff8a5c', '#e85a44', '#c94236', '#a3352e', '#7a2828'];
    Art.drawBigText(ctx, 'TIME UP', 160, 8, 4, rows, 'center', 5, '#2f1210');
    Art.drawBigText(ctx, r.practice ? 'PRACTICE OVER' : 'GAME OVER', 160, 44, 2, ['#fffbe8', '#e8e2d0', '#cfc9b8', '#b4b0a2', '#999a90', '#7f8682', '#687470'], 'center', 2, '#141c22');
    const stageLine = (r.practice ? 'PRACTICE  -  ' : r.bonus ? 'BONUS  -  ' : 'STAGE ' + r.stage + '  -  ') + r.stageName;
    Art.drawText(ctx, stageLine, 160, 63, 1, '#ffc27a', 'center', { shadow: '#0d1820' });
    uiBox(30, 74, 260, 56, { cut: 4, line: UI.lineHi, fill: 'rgba(5,12,20,0.92)' });
    Art.drawBigText(ctx, pad(r.score, 6), 160, 78, 2, LED_GOLD, 'center', 1, '#1c1208');
    Art.drawText(ctx, 'SCORE', 40, 81, 1, '#7f97a6', 'left');
    Art.drawText(ctx, 'HI ' + pad(bestScore, 6), 280, 81, 1, '#8fa6b4', 'right');
    if (G.newBest) Art.drawText(ctx, 'NEW RECORD!', 160, 95, 1, Math.floor(G.finishT * 3) % 2 ? '#fff6dc' : '#ffe07a', 'center', { shadow: '#0d1820' });
    Art.drawText(ctx, 'TOP ' + r.topSpeed + ' KM/H   CRASHES ' + r.crashes + '   NEAR MISSES ' + r.nearMisses, 160, 104, 1, '#ffffff', 'center', { shadow: '#0d1820' });
    const posTxt = (!r.practice && r.racers > 1) ? ('   POSITION ' + ordinal(r.place) + '/' + r.racers) : '';
    Art.drawText(ctx, 'STAGE ' + Math.round(r.progress * 100) + '%' + posTxt + '   ' + r.difficulty + ' LEVEL', 160, 114, 1, '#c8d8c6', 'center', { shadow: '#0d1820' });
    // Course map with a marker at the point where the clock ran out.
    drawCourseMap(48, 138, 224, 12, r.progress, true);
    // Generous continues: crash out with time on the clock and keep the same
    // spot on the same route.
    if (G.finishT > 0.6 && Math.floor(G.finishT * 2.4) % 2 === 0) {
      if (r.practice) Art.drawText(ctx, 'PRESS ENTER OR TAP TO TRY AGAIN', 160, 160, 1, '#ffffff', 'center', { shadow: '#0d1820' });
      else if (G.continues > 0) Art.drawText(ctx, 'CONTINUE? ' + G.continues + ' LEFT  -  ENTER OR TAP', 160, 160, 1, '#8fe08a', 'center', { shadow: '#0d1820' });
      else Art.drawText(ctx, 'NO CONTINUES LEFT  -  ENTER OR TAP', 160, 160, 1, '#ffffff', 'center', { shadow: '#0d1820' });
    }
    Art.drawText(ctx, 'ESC: ' + (r.practice ? 'PRACTICE MENU' : 'TITLE'), 160, 169, 1, '#8fa2ae', 'center', { shadow: '#0d1820' });
  }

  function drawWin() {
    const r = G.result, accent = G.stage.accent;
    const rp = r.routePlan || { stage: G.stageIndex, choices: [], taken: [] };
    const sd = STAGE_DEFS[rp.stage] || G.stage;
    const base = {
      accent: accent, level: DIFFS[G.difficulty].name + ' LEVEL',
      block: () => {
        Art.microText(ctx, 'SCORE', 304, 20, 1, '#7f97a6', 'right');
        Art.drawText(ctx, pad(r.score || 0, 6), 304, 26, 1, '#ffd36a', 'right', { shadow: '#0d1820' });
        if (!r.practice) Art.drawText(ctx, ordinal(r.place || 1) + ' / ' + (r.racers || 5), 304, 36, 1, '#ffe07a', 'right', { shadow: '#0d1820' });
      },
      strip: { stage: rp.stage, choices: rp.choices, taken: rp.taken },
      gps: { stage: rp.stage, choices: rp.choices, taken: rp.taken, label: 'ROUTE TAKEN', accent: accent },
      stripRight: sd.forks.length + ' FORKS  -  ' + routeCount(sd) + ' ROUTES',
      bar: null
    };
    if (r.practice) {
      drawStageSheet(Object.assign(base, {
        head: 'PRACTICE CLEAR', name: r.stageName,
        sub: 'BONUS +' + r.bonus + '   STAGE TIME ' + r.stageTime.toFixed(1) + 'S   TIME LEFT ' + r.timeLeft.toFixed(1) + 'S',
        meta: 'TOP ' + r.topSpeed + ' KM/H  -  CRASHES ' + r.crashes + '  -  NEAR MISSES ' + r.nearMisses,
        metaR: 'HI ' + pad(bestScore, 6),
        prompt: 'PRESS ENTER OR TAP TO RUN IT AGAIN',
        footL: 'ESC: STAGE SELECT'
      }));
      return;
    }
    if (r.bonusClear) {
      drawStageSheet(Object.assign(base, {
        head: 'BONUS CLEAR', name: r.stageName,
        sub: 'BONUS +' + r.bonus + '   PODIUM ' + (r.podium ? '+' + r.podBonus + ' PTS' : 'NONE') + '   TIME LEFT ' + r.timeLeft.toFixed(1) + 'S',
        meta: 'STAGE TIME ' + r.stageTime.toFixed(1) + 'S  -  TOP ' + r.topSpeed + ' KM/H  -  CRASHES ' + r.crashes,
        metaR: G.newBest ? 'NEW RECORD!' : 'HI ' + pad(bestScore, 6),
        prompt: 'PRESS ENTER OR TAP TO RETURN TO TITLE',
        footL: 'ESC: TITLE'
      }));
      return;
    }
    drawStageSheet(Object.assign(base, {
      head: '2019 RUN COMPLETE', name: 'YOU DID IT!',
      sub: 'TIME BONUS +' + r.bonus + '   TIME LEFT ' + r.timeLeft.toFixed(1) + 'S   ' + (r.champPlace === 1 ? 'CHAMPION!' : 'CHAMPIONSHIP ' + ordinal(r.champPlace || 1)),
      meta: 'TOP ' + r.topSpeed + ' KM/H  -  CRASHES ' + r.crashes + '  -  NEAR MISSES ' + r.nearMisses + '  -  TIMES ' + (r.stageTimes || []).map(t => Math.round(t) + 'S').join(' '),
      prompt: 'BONUS STAGES UNLOCKED - PRESS ENTER OR TAP',
      footL: 'ESC: TITLE', footR: r.champ ? 'POINTS  ' + r.champ : ''
    }));
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(4,10,16,0.86)'; ctx.fillRect(0, 0, W, VIEW_H);
    uiBox(34, 14, 252, 152, { cut: 5, line: UI.lineHi, fill: 'rgba(5,12,20,0.95)' });
    ctx.fillStyle = G.stage.accent; ctx.fillRect(42, 16, 236, 1);
    const rows = ['#fffbe8', '#e8f2d8', '#c8e6c0', '#9fd0a8', '#72b49a', '#50988e', '#3c7882'];
    Art.drawBigText(ctx, 'PAUSED', 160, 21, 3, rows, 'center', 3, '#0f2a30');
    Art.drawText(ctx, (G.practice != null ? 'PRACTICE  -  ' : G.bonus ? 'BONUS  -  ' : 'STAGE ' + legNo() + '  -  ') + G.stage.name, 160, 49, 1, G.stage.accent, 'center', { shadow: '#0d1820' });
    uiBox(50, 60, 104, 18, { cut: 3, line: UI.line, fill: 'rgba(8,20,30,0.9)' });
    Art.drawText(ctx, 'TIME', 56, 65, 1, '#7f97a6', 'left');
    Art.drawText(ctx, pad(Math.min(999, Math.ceil(G.time)), 2) + '"', 148, 65, 1, '#9fe08a', 'right');
    uiBox(166, 60, 104, 18, { cut: 3, line: UI.line, fill: 'rgba(8,20,30,0.9)' });
    Art.drawText(ctx, 'SCORE', 172, 65, 1, '#7f97a6', 'left');
    Art.drawText(ctx, pad(Math.min(999999, G.score), 6), 264, 65, 1, '#ffd36a', 'right');
    for (let i = 0; i < PAUSE_ROWS.length; i++) {
      const r = pauseRowRect(i), y = r.y, on = i === G.pauseRow;
      if (on) {
        uiFill(r.x, y, r.w, r.h, 3, '#17304a');
        ctx.fillStyle = '#ffe07a'; ctx.fillRect(r.x + 6, y, r.w - 12, 1); ctx.fillRect(r.x + 6, y + r.h - 1, r.w - 12, 1);
        ctx.fillStyle = '#ffd36a'; ctx.fillRect(r.x + 4, y + 6, 2, 8); ctx.fillRect(r.x + r.w - 6, y + 6, 2, 8);
        Art.drawText(ctx, '>', r.x + 16, y + 7, 1, '#ffe07a', 'left');
        Art.drawText(ctx, '<', r.x + r.w - 16, y + 7, 1, '#ffe07a', 'left');
        Art.drawText(ctx, PAUSE_ROWS[i], 160, y + 6, 1, '#fff6d8', 'center', { shadow: '#0d1820' });
      } else {
        uiFill(r.x, y, r.w, r.h, 3, '#0b1620');
        Art.drawText(ctx, PAUSE_ROWS[i], 160, y + 6, 1, '#a8bcc8', 'center');
      }
    }
    uiHints(160, 144, [['UP/DOWN', 'SELECT'], ['ENTER/TAP', 'OK'], ['P', 'RESUME']]);
  }

  // ---------------- boot intro ----------------
  // Attract intro before the title menu, in two shots: the NVintage presents
  // card (red wordmark and ink eagle), then the SOLAR RUN 2019 logo card.
  // ENTER, ESC or a tap ends it at once.
  function drawIntro() {
    const t = G.introT;
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, ctx.canvas.height);
    if (t < 3.1) {
      // Shot A: NVintage presents
      const open = easeInOut(clamp(t / 0.45, 0, 1));
      const bw = Math.round(W * open), bx = 160 - (bw >> 1);
      ctx.fillStyle = '#efeee8'; ctx.fillRect(bx, 44, bw, 82);
      if (open > 0.2) {
        ctx.fillStyle = '#c9c7bc'; ctx.fillRect(bx, 44, bw, 1); ctx.fillRect(bx, 125, bw, 1);
        // eagle box on the right of the card
        ctx.fillStyle = '#b5b2a6'; ctx.fillRect(233, 50, 75, 1); ctx.fillRect(233, 121, 75, 1); ctx.fillRect(233, 50, 1, 72); ctx.fillRect(307, 50, 1, 72);
        const eg = Art.introEagle();
        const ea = clamp((t - 0.55) / 0.5, 0, 1);
        if (ea > 0) {
          ctx.save(); ctx.globalAlpha = ea; ctx.imageSmoothingEnabled = false;
          ctx.drawImage(eg, 238, 63);
          ctx.restore();
        }
        // red wordmark rises a few pixels while it fades in
        const wa = clamp((t - 0.25) / 0.55, 0, 1);
        if (wa > 0) {
          ctx.save(); ctx.globalAlpha = wa; ctx.imageSmoothingEnabled = false;
          Art.drawNvintage(ctx, 18, 72 + Math.round((1 - wa) * 6), 3);
          ctx.restore();
        }
      }
      // PRESENTS under the card
      const pa = clamp((t - 1.05) / 0.5, 0, 1) * clamp((3.1 - t) / 0.35, 0, 1);
      if (pa > 0) {
        ctx.save(); ctx.globalAlpha = pa;
        Art.drawText(ctx, 'P R E S E N T S', 160, 136, 1, '#f2efe4', 'center', { shadow: '#3a0a0c' });
        Art.drawText(ctx, 'CREATED BY: ISAAC WRIGHT', 160, 148, 1, '#f2efe4', 'center', { shadow: '#3a0a0c' });
        ctx.restore();
      }
      const fo = clamp((t - 2.8) / 0.3, 0, 1);
      if (fo > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fo.toFixed(3) + ')'; ctx.fillRect(0, 0, W, VIEW_H); }
    } else {
      // Shot C: SOLAR RUN 2019 logo card
      const u = t - 3.1, dur = INTRO_DUR - 3.1;
      const rise = Math.round((1 - clamp(u / 0.5, 0, 1)) * 10);
      const logoRows = ['#fffdf0', '#fff2b0', '#ffe07a', '#ffb63e', '#ff7a30', '#e8403c', '#8a1f5e'];
      Art.drawBigText(ctx, 'SOLAR RUN', 160, 16 + rise, 4, logoRows, 'center', 5, '#2a1030');
      const rows2019 = ['#ffffff', '#d8f8ff', '#9fe8ff', '#5fd0f4', '#36a8e0', '#2a7cc0', '#1e5894'];
      Art.drawBigText(ctx, '2019', 160, 50 + rise, 4, rows2019, 'center', 5, '#0c1c34');
      const ta = clamp((u - 0.9) / 0.5, 0, 1);
      if (ta > 0) {
        ctx.save(); ctx.globalAlpha = ta;
        Art.drawText(ctx, 'RACE THE SUNSET BEFORE TIME RUNS OUT', 160, 150, 1, '#fff0d0', 'center', { shadow: '#2a1030', shadowX: 1, shadowY: 1 });
        ctx.restore();
      }
      const fo = clamp((u - (dur - 0.3)) / 0.3, 0, 1);
      if (fo > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fo.toFixed(3) + ')'; ctx.fillRect(0, 0, W, VIEW_H); }
    }
    // cinematic bars and skip prompt
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, 10); ctx.fillRect(0, 170, W, 10);
    ctx.fillStyle = '#1c2a36'; ctx.fillRect(0, 10, W, 1); ctx.fillRect(0, 169, W, 1);
    if (G.introWait) Art.drawText(ctx, 'PRESS ENTER OR TAP TO START', 160, 172, 1, '#ffd36a', 'center');
    else if (Math.floor(t * 2.2) % 2 === 0 || t < 1.2) Art.drawText(ctx, 'ENTER OR TAP: SKIP', 160, 172, 1, '#7f97a6', 'center');
  }

  function drawTitle() {
    ctx.fillStyle = '#0b1116'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    // The backdrop is the preview world: the stage, era and segment picked in
    // STAGE SELECT (G.assets is set there by syncPreviewWorld and update).
    drawWorld(false);
    drawEraAir();
    ctx.restore();
    ctx.fillStyle = 'rgba(20,12,38,0.20)'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.fillStyle = 'rgba(24,14,36,0.28)'; ctx.fillRect(0, 0, W, 72);

    // logo
    const logoRows = ['#fffdf0', '#fff2b0', '#ffe07a', '#ffb63e', '#ff7a30', '#e8403c', '#8a1f5e'];
    Art.drawBigText(ctx, 'SOLAR RUN', 160, 5, 4, logoRows, 'center', 5, '#2a1030');
    const rows2019 = ['#ffffff', '#d8f8ff', '#9fe8ff', '#5fd0f4', '#36a8e0', '#2a7cc0', '#1e5894'];
    Art.drawBigText(ctx, '2019', 160, 39, 4, rows2019, 'center', 5, '#0c1c34');
    Art.drawText(ctx, '4 MAIN + 4 BONUS  -  60 ROUTES  -  1 FINISH LINE', 160, 68, 1, '#fff0d0', 'center', { shadow: '#2a1030', shadowX: 1, shadowY: 1 });
    Art.drawText(ctx, 'HI ' + pad(bestScore, 6), 8, 78, 1, '#ffd36a', 'left', { shadow: '#2a1030', shadowX: 1, shadowY: 1 });
    Art.drawText(ctx, 'V3.93', 310, 78, 1, '#9fe8ff', 'right', { shadow: '#2a1030', shadowX: 1, shadowY: 1 });
    // Accent bars at the sides of the title block.
    ctx.fillStyle = '#ff8a5c'; ctx.fillRect(10, 84, 3, 22); ctx.fillRect(307, 84, 3, 22);
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(15, 92, 2, 14); ctx.fillRect(303, 92, 2, 14);

    // selected car and paint, the same scale as the car in a race (PLAYER_SCALE)
    const car = Art.carSprite(G.carIndex, G.colorIndex);
    const cw = Math.round(Art.CAR_W * PLAYER_SCALE), ch = Math.round(Art.CAR_H * PLAYER_SCALE);
    const top = 106 + Math.round(Math.sin(G.timeElapsed * 5.5) * 1.4);
    drawShadow(160, top + ch - 1, 43, 4, 0.32);
    ctx.drawImage(car.canvas, Math.round(160 - cw / 2), top, cw, ch);

    // Next stop: the stage and era shown behind the menu (STAGE SELECT sets it).
    {
      const d = STAGE_DEFS[clamp(G.preview.stage, 0, STAGE_DEFS.length - 1)], e = eraInfo(G.preview.era);
      const label = 'NEXT STOP: ' + d.name + ' - ' + e.name;
      const tw = Art.textWidth(label, 1);
      const bx = Math.round(160 - tw / 2 - 6), by = 147;
      ctx.fillStyle = 'rgba(6,14,24,0.84)'; ctx.fillRect(bx, by, tw + 12, 11);
      ctx.fillStyle = e.col; ctx.fillRect(bx, by, 2, 11);
      Art.drawText(ctx, label, 160, by + 2, 1, '#fff2d0', 'center', { shadow: '#0d1820' });
    }

    // hint strip above the console
    const blink = Math.floor(G.timeElapsed * 2.4) % 2 === 0;
    const sel = G.menuRow;
    const info = CARS[G.carIndex];
    const paint = info.paints[G.colorIndex] || info.paints[0];
    ctx.fillStyle = 'rgba(5,12,20,0.86)'; ctx.fillRect(0, 164, W, 16);
    ctx.fillStyle = '#22384a'; ctx.fillRect(0, 164, W, 1);
    ctx.fillStyle = G.stage.accent; ctx.fillRect(12, 164, 28, 1);
    let hint = 'UP/DOWN: MOVE   LEFT/RIGHT: CHANGE   ENTER: SELECT';
    if (sel === 0) hint = 'ENTER OR TAP: STAGE SELECT - PICK YOUR START STAGE';
    else if (sel === 1) hint = 'LEFT/RIGHT: CHANGE CAR   ENTER: CAR SELECT';
    else if (sel === 2) hint = 'LEFT/RIGHT OR TAP SIDES: CHANGE PAINT';
    else if (sel === 3) hint = 'LEVEL SETS THE TIMER, TRAFFIC AND RIVAL PACE';
    else if (sel === 4) hint = 'ENTER: STAGES - CLEAR MAIN STAGES TO UNLOCK BONUS';
    else if (sel === 5) hint = 'VOLUME, SCREEN SHAKE, FLASHING, GEARBOX, RADIO';
    else if (sel === 6) hint = 'LEFT/RIGHT OR ENTER: TURN SOUND ON/OFF';
    Art.drawText(ctx, hint, 160, 169, 1, '#d8e8e0', 'center', { shadow: '#0d1820' });

    // console: dark glass cockpit menu
    dashBase();
    // row 0: START RACE, a wide cockpit button
    if (sel === 0) {
      uiBox(84, 183, 152, 15, { cut: 4, line: blink ? '#fff0c0' : '#d9a94a', fill: blink ? '#ffd45c' : '#f4c24e' });
      Art.drawText(ctx, 'START RACE', 160, 184, 2, '#1a130b', 'center');
      if (blink) { Art.drawText(ctx, '>', 92, 186, 1, '#1a130b', 'left'); Art.drawText(ctx, '<', 224, 186, 1, '#1a130b', 'left'); }
    } else {
      uiBox(84, 183, 152, 15, { cut: 4, line: '#6c5628', fill: '#101c26' });
      Art.drawText(ctx, 'START RACE', 160, 184, 2, '#d8b472', 'center');
    }
    // rows 1..6: car, paint, level on the left; practice, options, sound on the right
    const items = [
      ['CAR', info.short], ['PAINT', paint.name], ['LEVEL', DIFFS[G.difficulty].name],
      ['STAGES', practiceList().length + '/' + STAGE_DEFS.length], ['OPTIONS', 'SET UP'], ['SOUND', audio.muted ? 'OFF' : 'ON']
    ];
    for (let k = 0; k < 6; k++) {
      const idx = k + 1, col = k < 3 ? 0 : 1, row = k % 3;
      const x = col === 0 ? 6 : 162, w = 152, y = 199 + row * 8;
      const on = sel === idx;
      if (on) {
        uiFill(x, y - 1, w, 9, 2, '#162c3f');
        ctx.fillStyle = '#ffd36a'; ctx.fillRect(x + 2, y, 2, 7);
        ctx.fillStyle = 'rgba(255,224,140,0.55)'; ctx.fillRect(x + 4, y - 1, w - 8, 1);
      }
      const label = items[k][0], val = items[k][1];
      const canCycle = k === 1 || k === 2 || k === 5, canOpen = k === 0 || k === 3 || k === 4;
      const tx = x + (on ? 7 : 5);
      Art.drawText(ctx, label, tx, y + 1, 1, on ? '#ffe4a0' : '#8498a6', 'left', { shadow: '#0d1820' });
      if (k === 1 && paint && paint.swatch) {
        ctx.fillStyle = paint.swatch; ctx.fillRect(tx + 32, y + 2, 5, 5);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(tx + 32, y + 2, 5, 1);
      }
      const arrowCol = blink ? '#ffe07a' : '#c9a35a';
      const showCycle = on && canCycle;
      if (showCycle) Art.drawText(ctx, '>', x + w - 8, y + 1, 1, arrowCol, 'left');
      const vx = x + w - (showCycle ? 12 : 6);
      const vw = Art.drawText(ctx, val, vx, y + 1, 1, on ? '#fff6dc' : '#d2e0e8', 'right', { shadow: '#0d1820' });
      if (showCycle) Art.drawText(ctx, '<', vx - vw - 6, y + 1, 1, arrowCol, 'left');
      if (on && canOpen) Art.drawText(ctx, '>', x + w - 8, y + 1, 1, arrowCol, 'left');
    }
  }

  // ---------------- stage select ----------------
  // Every stage is listed on the left (locked stages can be previewed but not
  // raced). The right side shows how the stage looks: a live preview of the
  // chosen era and segment (real backdrop, road and car), era chips and the
  // segment strip (START, FORK nodes with branch names, FINISH).
  function unlockStageName(i) {
    const d = STAGE_DEFS[i];
    if (!d) return '';
    const src = d.bonus ? STAGE_DEFS[i - MAIN_STAGE_COUNT] : STAGE_DEFS[i - 1];
    return src ? src.name : '';
  }
  function secHeadText(def, sec) {
    const n = sectionCount(def);
    return sec <= 0 ? 'START' : sec >= n - 1 ? 'FINISH' : 'FORK ' + sec;
  }
  function secTitleText(def, sec) {
    const n = sectionCount(def);
    if (sec <= 0) return 'SEGMENT: START';
    if (sec >= n - 1) return 'SEGMENT: FINISH';
    return 'FORK ' + sec + ': ' + (def.forkNames[sec - 1] || []).join(' / ');
  }
  // Live preview window: the real game renderer draws the previewed world
  // (skyline, blimps, road, roadside, hazards, traffic and the player's own
  // car) scaled into the pane.
  function drawPracticeWorld(x, y, w, h) {
    if (!G.practiceWorld) return;
    const sc = Math.min(w / W, h / VIEW_H);
    const vw = Math.round(W * sc), vh = Math.round(VIEW_H * sc);
    const ox = x + Math.floor((w - vw) / 2), oy = y + Math.floor((h - vh) / 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#04090f'; ctx.fillRect(x, y, w, h);
    ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    drawWorld(true);
    drawPlayer();
    drawEraAir();
    ctx.fillStyle = 'rgba(4,9,16,0.28)'; ctx.fillRect(0, 0, W, 16);
    ctx.restore();
  }
  function drawPractice() {
    const idx = clamp(G.pracRow, 0, STAGE_DEFS.length - 1);
    const def = STAGE_DEFS[idx], n = sectionCount(def);
    const sec = clamp(G.preview.sec | 0, 0, n - 1);
    const era = G.preview.era, ei = eraInfo(era);
    const t = G.timeElapsed, blink = Math.floor(t * 2.6) % 2 === 0;
    const unlocked = unlockedStages.indexOf(idx) >= 0;
    ctx.fillStyle = '#070f16'; ctx.fillRect(0, 0, W, 224);
    ctx.fillStyle = 'rgba(120,170,200,0.04)';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 8, 180);
    const rows = ['#fffbe0', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c', '#d8553a', '#b84434'];
    Art.drawBigText(ctx, 'STAGE SELECT', 8, 3, 2, rows, 'left', 2, '#2f1c14');
    Art.drawText(ctx, 'UNLOCKED ' + practiceList().length + '/' + STAGE_DEFS.length, 312, 4, 1, '#9fd0c8', 'right');
    // MAP button: opens the STAGE MAP screen (Esri basemap, live weather,
    // route analytics). The M key does the same.
    uiBox(272, 11, 40, 12, { cut: 2, line: '#3f8a7c', fill: 'rgba(10,30,36,0.92)' });
    ctx.fillStyle = '#7fe8d8'; ctx.fillRect(276, 11, 32, 1);
    Art.microText(ctx, 'MAP: M', 292, 15, 1, blink ? '#e0fff8' : '#a8e8dc', 'center');
    // CAR button: opens the CAR SELECT menu (the C key does the same) and
    // returns to STAGE SELECT with the new car and paint chosen.
    uiBox(226, 11, 42, 12, { cut: 2, line: '#c99f4c', fill: 'rgba(36,26,10,0.92)' });
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(230, 11, 34, 1);
    Art.microText(ctx, 'CAR: C', 247, 15, 1, blink ? '#fff0c0' : '#e8c070', 'center');
    ctx.fillStyle = def.accent; ctx.fillRect(8, 24, 304, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(8, 25, 304, 1);

    // ---- left: stage list (all stages, locked ones marked) ----
    for (let i = 0; i < STAGE_DEFS.length; i++) {
      const d = STAGE_DEFS[i], on = i === idx, rowY = PS_LIST_Y + i * PS_ROW_H, h = PS_ROW_H - 1;
      const open = unlockedStages.indexOf(i) >= 0;
      if (on) {
        uiFill(6, rowY, 112, h, 3, '#17304a');
        ctx.fillStyle = '#ffe07a'; ctx.fillRect(10, rowY, 104, 1);
        ctx.fillStyle = '#ffd36a'; ctx.fillRect(8, rowY + 3, 2, 6);
      } else {
        uiFill(6, rowY, 112, h, 3, i % 2 ? '#0d1a25' : '#0b1620');
        ctx.fillStyle = d.accent; ctx.fillRect(8, rowY + 3, 2, 6);
      }
      Art.drawText(ctx, d.name, 13, rowY + 3, 1, on ? '#fff6d8' : (open ? '#c8d2d8' : '#7f93a2'), 'left', { shadow: '#0d1820' });
      const tag = d.bonus ? (open ? 'BONUS' : 'LOCKED') : (open ? 'RACE' : 'LOCKED');
      Art.microText(ctx, tag, 114, rowY + 4, 1, open ? (d.bonus ? '#ffd45c' : '#8fa8b4') : '#5f7280', 'right');
    }

    // ---- right: live preview of the chosen stage, era and segment ----
    uiBox(PS_PANE_X, PS_PANE_Y, PS_PANE_W, PS_PANE_H, { cut: 3, line: '#2c4a5e', fill: '#04090f' });
    drawPracticeWorld(PS_PANE_X + 2, PS_PANE_Y + 2, PS_PANE_W - 4, PS_PANE_H - 4);
    {
      // corner tags: era at the left, segment at the right
      const tag = ei.name, tw = Art.microWidth(tag, 1) + 8;
      ctx.fillStyle = 'rgba(4,10,16,0.86)'; ctx.fillRect(PS_PANE_X + 4, PS_PANE_Y + 4, tw, 9);
      ctx.fillStyle = ei.col; ctx.fillRect(PS_PANE_X + 4, PS_PANE_Y + 4, 2, 9);
      Art.microText(ctx, tag, PS_PANE_X + 9, PS_PANE_Y + 6, 1, ei.col, 'left');
      const sTag = secHeadText(def, sec), sw = Art.microWidth(sTag, 1) + 8;
      ctx.fillStyle = 'rgba(4,10,16,0.86)'; ctx.fillRect(PS_PANE_X + PS_PANE_W - sw - 4, PS_PANE_Y + 4, sw, 9);
      Art.microText(ctx, sTag, PS_PANE_X + PS_PANE_W - sw - 1, PS_PANE_Y + 6, 1, '#e8f2f6', 'right');
      if (!unlocked) {
        const lw = Art.textWidth('LOCKED', 1) + 10;
        ctx.fillStyle = 'rgba(6,10,16,0.84)'; ctx.fillRect(Math.round(PS_PANE_X + PS_PANE_W / 2 - lw / 2), PS_PANE_Y + 18, lw, 11);
        Art.drawText(ctx, 'LOCKED', PS_PANE_X + PS_PANE_W / 2, PS_PANE_Y + 20, 1, '#ff9a62', 'center');
      }
    }
    // ---- era chips: 2x2 under the stage list ----
    for (let k = 0; k < ERAS.length; k++) {
      const e = ERAS[k], cx = PS_ERA_X + (k % 2) * (PS_ERA_W + 2), cy = PS_ERA_Y + Math.floor(k / 2) * (PS_ERA_H + 2), on = e.id === era;
      uiBox(cx, cy, PS_ERA_W, PS_ERA_H, { cut: 2, line: on ? e.col : '#254052', fill: on ? '#15304a' : 'rgba(8,18,28,0.9)' });
      if (on) { ctx.fillStyle = e.col; ctx.fillRect(cx + 4, cy, PS_ERA_W - 8, 1); }
      Art.microText(ctx, e.name, cx + Math.floor(PS_ERA_W / 2), cy + 4, 1, on ? '#fff6dc' : '#8fa8b8', 'center');
    }

    // ---- GPS route visual: the stage's real road shape with the preselected
    // branch lit at every fork (the right/middle branch the preview shows) ----
    drawGPSRoute(PS_PANE_X, PS_GPS_Y, PS_PANE_W, PS_GPS_H, {
      stage: idx, choices: def.forks.map(() => 1), taken: def.forks.map(() => false), label: 'PRESELECTED ROUTE'
    });

    // ---- console: stage name, lock state and key hints ----
    dashBase();
    Art.drawText(ctx, def.name, 10, 184, 2, '#fff6dc', 'left', { shadow: '#0d1820' });
    Art.drawText(ctx, def.sub, 10, 201, 1, def.accent, 'left', { shadow: '#0d1820' });
    Art.microText(ctx, def.forks.length + ' FORKS - ' + routeCount(def) + ' ROUTES - ' + (def.length / 100).toFixed(1) + ' KM', 10, 211, 1, '#8fa8b8', 'left');
    if (!unlocked) {
      const locked = G.selLockT > 0;
      Art.drawText(ctx, 'LOCKED', 310, 186, 1, locked ? (blink ? '#ff9a62' : '#ffd45c') : '#c97a5a', 'right', { shadow: '#0d1820' });
      Art.fitText(ctx, 'CLEAR ' + unlockStageName(idx) + ' FIRST', 310, 199.5, 164, '#ffe0b0', 'right', { maxH: 7 });
      Art.microText(ctx, 'PREVIEW ONLY - NOT OPEN YET', 310, 208, 1, '#8fa8b8', 'right');
    } else {
      Art.drawText(ctx, ei.name, 310, 186, 1, ei.col, 'right', { shadow: '#0d1820' });
      Art.fitText(ctx, secTitleText(def, sec), 310, 199.5, 164, '#e8f2f6', 'right', { maxH: 7 });
      Art.fitText(ctx, def.bonus ? 'BONUS RACE - SINGLE STAGE' : 'MAIN RACE - STARTS AT STAGE ' + (idx + 1) + ' OF ' + MAIN_STAGE_COUNT, 310, 209.5, 164, '#8fa8b8', 'right', { maxH: 6 });
    }
    Art.microText(ctx, 'UP/DOWN STAGE  LEFT/RIGHT ERA  TAB SEG  C CAR  M MAP  ENTER RACE  ESC BACK', 160, 217, 1, unlocked ? (blink ? '#fff0c0' : '#c9d8de') : '#9fb2be', 'center');
  }
  // Attract mode overlay: the demo race runs under this banner until the
  // player presses START (or ENTER, or taps).
  function drawAttractOverlay() {
    const t = G.timeElapsed, blink = Math.floor(t * 2.2) % 2 === 0;
    const d = G.stage, e = eraInfo(G.era.cur);
    const top = 'DEMO RACE: ' + d.name + ' - ' + e.name;
    const tw = Art.textWidth(top, 1) + 12, tx = Math.round(160 - tw / 2);
    ctx.fillStyle = 'rgba(5,10,18,0.74)'; ctx.fillRect(tx, 5, tw, 11);
    ctx.fillStyle = e.col; ctx.fillRect(tx, 5, 2, 11);
    Art.drawText(ctx, top, 160, 7, 1, '#fff2d0', 'center', { shadow: '#0d1820' });
    // PRESS START banner over the sky, with an accent underline
    ctx.fillStyle = 'rgba(4,9,16,0.80)'; ctx.fillRect(0, 22, W, 27);
    ctx.fillStyle = e.col; ctx.fillRect(0, 22, W, 1); ctx.fillRect(0, 48, W, 1);
    const rowsOn = ['#fffdf0', '#fff2b0', '#ffe07a', '#ffc04a', '#f59a38', '#e56c2c', '#d8553a'];
    const rowsOff = ['#ffe9b0', '#ffe08a', '#f4c24e', '#e8a83a', '#d88a2c', '#c86a24', '#b8502c'];
    Art.drawBigText(ctx, 'PRESS START', 160, 28, 2, blink ? rowsOn : rowsOff, 'center', 1, '#2a1030');
  }
  // Options panel: volume, screen shake, reduced flashing, gearbox and radio.
  // Options panel: volume, screen shake, reduced flashing, gearbox and radio.
  function drawOptions() {
    ctx.fillStyle = '#070f16'; ctx.fillRect(0, 0, W, 224);
    ctx.fillStyle = 'rgba(120,170,200,0.04)';
    for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 8, 160);
    const rows = ['#fffbe0', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c', '#d8553a', '#b84434'];
    Art.drawBigText(ctx, 'OPTIONS', 160, 6, 2, rows, 'center', 3, '#2f1c14');
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(24, 29, 272, 1);
    const labels = ['MUSIC', 'SFX', 'SCREEN SHAKE', 'FLASHING', 'GEARBOX', 'RADIO', 'BACK'];
    for (let i = 0; i < 7; i++) {
      const y = 38 + i * 15, on = i === G.optRow;
      if (on) {
        uiBox(12, y, 296, 13, { cut: 3, line: '#c99f4c', fill: '#152a3c' });
        ctx.fillStyle = '#ffd36a'; ctx.fillRect(15, y + 3, 2, 7);
        Art.drawText(ctx, '>', 20, y + 3, 1, '#ffe07a', 'left');
      } else {
        uiFill(12, y, 296, 13, 3, i % 2 ? '#0c1923' : '#0a151e');
      }
      Art.drawText(ctx, labels[i], 32, y + 3, 1, on ? '#fff6dc' : '#9fb2be', 'left', { shadow: '#0d1820' });
      if (i <= 1) {
        const v = SETTINGS[i === 0 ? 'music' : 'sfx'];
        for (let k = 0; k < 10; k++) {
          ctx.fillStyle = k < v ? (on ? '#ffe07a' : '#9fb4c0') : '#1b2c38';
          ctx.fillRect(190 + k * 9, y + 4, 7, 5);
        }
        Art.drawText(ctx, String(v), 298, y + 3, 1, on ? '#fff6dc' : '#c8d2d8', 'right');
      } else if (i === 2) Art.drawText(ctx, SETTINGS.shake ? 'ON' : 'OFF', 298, y + 3, 1, SETTINGS.shake ? '#8fe08a' : '#ff9a62', 'right');
      else if (i === 3) Art.drawText(ctx, SETTINGS.flash ? 'FULL' : 'REDUCED', 298, y + 3, 1, SETTINGS.flash ? '#8fe08a' : '#ffd45c', 'right');
      else if (i === 4) Art.drawText(ctx, SETTINGS.gearbox ? 'MANUAL' : 'AUTO', 298, y + 3, 1, SETTINGS.gearbox ? '#ffd45c' : '#8fe08a', 'right');
      else if (i === 5) Art.drawText(ctx, radioText(SETTINGS.radio), 298, y + 3, 1, on ? '#fff6dc' : '#c8d2d8', 'right');
    }
    ctx.fillStyle = 'rgba(5,12,20,0.94)'; ctx.fillRect(0, 160, W, 20);
    ctx.fillStyle = '#22384a'; ctx.fillRect(0, 160, W, 1);
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(12, 160, 24, 1);
    let hint = 'LEFT/RIGHT: VOLUME 0 TO 10';
    if (G.optRow === 2) hint = 'LEFT/RIGHT: SCREEN SHAKE ON OR OFF';
    else if (G.optRow === 3) hint = 'FULL FLASH, OR REDUCED FOR SOFTER LIGHTNING';
    else if (G.optRow === 4) hint = 'AUTO, OR MANUAL: C OR SHIFT SHIFTS LOW / HIGH';
    else if (G.optRow === 5) hint = 'RADIO: AUTO, TRACK 1 TO ' + audio.trackCount + ', OR ENGINE ONLY';
    else if (G.optRow === 6) hint = 'ENTER OR ESC: BACK TO MENU';
    Art.drawText(ctx, hint, 160, 167, 1, '#d8e8e0', 'center', { shadow: '#0d1820' });
  }

  function drawCarSelect() {
    ctx.fillStyle = '#0b1116'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    drawWorld(false);
    ctx.restore();
    ctx.fillStyle = 'rgba(4,10,17,0.80)'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.fillStyle = '#ffd36a'; ctx.fillRect(16, 3, 288, 1);
    const rows = ['#fffbe0', '#ffe46a', '#ffc04a', '#f59a38', '#e56c2c', '#d8553a', '#b84434'];
    Art.drawBigText(ctx, 'CAR SELECT', 160, 8, 2, rows, 'center', 3, '#2f1c14');

    // chosen car in the chosen paint at 2x
    const car = Art.carSprite(G.carIndex, G.colorIndex);
    const top = 36 + Math.round(Math.sin(G.timeElapsed * 4.2) * 1.2);
    drawShadow(160, top + 78, 54, 4, 0.42);
    ctx.drawImage(car.canvas, 160 - Art.CAR_W, top, Art.CAR_W * 2, Art.CAR_H * 2);

    // side keys: change the car model
    const blink = Math.floor(G.timeElapsed * 2.6) % 2 === 0;
    const acol = blink ? '#ffe07a' : '#c9a35a';
    const arows = [acol, acol, acol, acol, acol, acol, acol];
    uiBox(22, 62, 32, 30, { cut: 4, line: acol, fill: 'rgba(8,18,28,0.72)' });
    Art.drawBigText(ctx, '<', 38, 68, 2, arows, 'center', 1, '#2f1c14');
    uiBox(266, 62, 32, 30, { cut: 4, line: acol, fill: 'rgba(8,18,28,0.72)' });
    Art.drawBigText(ctx, '>', 282, 68, 2, arows, 'center', 1, '#2f1c14');

    // info card
    const info = CARS[G.carIndex];
    const paint = info.paints[G.colorIndex] || info.paints[0];
    uiBox(30, 116, 260, 52, { cut: 4, line: UI.lineHi, fill: 'rgba(5,12,20,0.90)' });
    Art.drawText(ctx, info.name, 160, 121, 2, '#ffe07a', 'center', { shadow: '#3a2414', shadowX: 1, shadowY: 2 });
    Art.drawText(ctx, info.desc, 160, 139, 1, '#c2d2d0', 'center', { shadow: '#0d1820' });
    Art.drawText(ctx, 'PAINT: ' + paint.name, 160, 149, 1, '#fff0c8', 'center', { shadow: '#0d1820' });
    Art.drawText(ctx, 'CAR ' + (G.carIndex + 1) + ' OF ' + CARS.length + '  -  ALL CARS HANDLE THE SAME', 160, 158, 1, '#7fa8a2', 'center');

    // console footer: car tabs in rows of four (Classic, then NVintage), paint
    // swatches below and the key hint on the last line
    dashBase();
    const rowsN = Math.ceil(CARS.length / 4);
    for (let i = 0; i < CARS.length; i++) {
      const bx = 8 + (i % 4) * 76, by = 182 + Math.floor(i / 4) * 10, on = i === G.carIndex, c = CARS[i];
      if (on) uiBox(bx, by, 74, 10, { cut: 2, line: '#ffe07a', fill: '#17304a' });
      else uiFill(bx, by, 74, 10, 2, '#0c1a24');
      ctx.fillStyle = c.paints[0] ? c.paints[0].swatch : c.swatch[0];
      ctx.fillRect(bx + 4, by + 2, 4, 6);
      Art.drawText(ctx, c.short || c.name, bx + 42, by + 2, 1, on ? '#fff6d8' : '#8fa2ae', 'center');
    }
    const paints = info.paints;
    const swY = 183 + rowsN * 10;
    for (let k = 0; k < paints.length; k++) {
      const sx = 8 + k * 38, on = k === G.colorIndex;
      if (on) { ctx.fillStyle = '#ffe07a'; ctx.fillRect(sx - 1, swY, 37, 11); }
      ctx.fillStyle = paints[k].swatch; ctx.fillRect(sx, swY + 1, 35, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(sx, swY + 1, 35, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx, swY + 9, 35, 1);
      if (on) { ctx.fillStyle = '#fff6d8'; ctx.fillRect(sx + 1, swY + 2, 2, 2); }
    }
    Art.microText(ctx, 'LEFT/RIGHT: CAR   UP/DOWN: COLOUR   ENTER: ' + (carSelectBack === 'practice' ? 'BACK TO STAGES' : 'BACK'), 160, swY + 12, 1, '#8fb0aa', 'center');
  }

  // Fork prompt strip: two options (LEFT / RIGHT) or three options on a 3-way
  // fork. The highlighted box follows the corridor the car is driving in.
  function drawForkPrompt() {
    if (G.state !== 'playing' || !G.route) return;
    const names = G.route.names || [], arity = G.route.arity || names.length, choice = G.route.choice;
    // Below the top line so the touch pause key never covers the options.
    ctx.fillStyle = 'rgba(5,12,20,0.88)'; ctx.fillRect(0, 27, W, 29);
    ctx.fillStyle = G.stage.accent; ctx.fillRect(0, 55, W, 1);
    if (arity >= 3) {
      for (let i = 0; i < arity && i < 3; i++) {
        const x = 4 + i * 106, w = 100, on = choice === i;
        uiBox(x, 31, w, 19, { cut: 3, line: on ? '#ffe07a' : '#31465a', fill: on ? '#1b3550' : 'rgba(7,16,24,0.9)' });
        if (on) { ctx.fillStyle = '#ffd36a'; ctx.fillRect(x + 3, 35, 4, 10); ctx.fillRect(x + w - 7, 35, 4, 10); }
        Art.drawText(ctx, names[i], x + w / 2, 37, 1, on ? '#ffffff' : '#8aa2b2', 'center', { shadow: '#0d1820' });
      }
    } else {
      const box = (x, on, txt, align) => {
        uiBox(x, 31, 152, 19, { cut: 3, line: on ? '#ffe07a' : '#31465a', fill: on ? '#1b3550' : 'rgba(7,16,24,0.9)' });
        if (on) { ctx.fillStyle = '#ffd36a'; ctx.fillRect(align === 'left' ? x + 3 : x + 145, 35, 4, 10); }
        Art.drawText(ctx, txt, align === 'left' ? x + 10 : x + 142, 37, 1, on ? '#ffffff' : '#8aa2b2', align, { shadow: '#0d1820' });
      };
      box(4, choice === 0, '< LEFT  ' + names[0], 'left');
      box(164, choice !== 0, names[1] + '  RIGHT >', 'right');
    }
  }

  // ---------------- weather ----------------
  // The air comes from G.weather, rolled for each run (see rollWeather).
  const WX_TINT = {   // [rgb, alpha] colour wash over the view for each kind
    rain: ['26,48,86', 0.19], storm: ['12,20,42', 0.34], snow: ['150,186,222', 0.12],
    fog: ['176,186,198', 0.23], dust: ['176,116,66', 0.07], leaves: ['160,92,40', 0.05],
    glow: ['22,22,58', 0.08], clear: null
  };
  function weatherKinds() {
    const w = G.weather;
    if (!w) return ['clear', 'clear'];
    return typeof w === 'string' ? [w, w] : [w[0] || 'clear', w[1] || w[0] || 'clear'];
  }
  function weatherMix() {
    const kinds = weatherKinds();
    if (kinds[0] === kinds[1]) return 0;
    const p = clamp(G.position / Math.max(1, G.finishZ - PLAYER_Z), 0, 1);
    return clamp((p - 0.44) / 0.08, 0, 1);
  }

  // Car lighting needs per weather kind: [headlights and tail lamps, hazard
  // flashers], 0..1. The weather layers blend these, so when the sky changes
  // mid-race the car's lights come on as visibility drops.
  const WX_LIGHTS = {
    storm: [1, 1], rain: [0.85, 0.8], fog: [1, 0.95], snow: [0.8, 0.65],
    dust: [0.55, 0.3], leaves: [0.15, 0], glow: [0.2, 0], clear: [0, 0]
  };
  // Returns the car lighting state for this frame: light 0..1 (headlight beams
  // and lit tail lamps) and hazard (true while the hazard flashers blink in
  // bad weather or fog). Night stages keep their lights on in clear air too.
  // Weather is still visual only: hazards follow the stage rule.
  function carLightState() {
    let light = 0, haz = 0;
    for (const [k, w] of weatherLayers()) {
      const m = WX_LIGHTS[k];
      if (!m) continue;
      if (m[0] * w > light) light = m[0] * w;
      if (m[1] * w > haz) haz = m[1] * w;
    }
    if (G.stage && NIGHT_STAGES[G.stage.id] && light < 0.55) light = 0.55;
    return { light: clamp(light, 0, 1), hazard: haz >= 0.5 };
  }

  // One weather layer. 'a' scales the whole layer so two weather kinds can
  // cross-fade when the sky changes mid-race.
  function drawWeatherLayer(kind, a, t) {
    if (kind === 'clear' || a <= 0.01) return;
    const wrap = (v, m) => ((v % m) + m) % m;
    const sp = 0.55 + (G.speed / MAX_SPEED) * 0.85;
    if (kind === 'rain' || kind === 'storm') {
      const heavy = kind === 'storm';
      const n = heavy ? 112 : 70;
      // Headlight state: drops that cross the player's beam light up warm.
      const bl = carLightState().light, bcx = W / 2 + (G.steerVis || 0) * 4 - camSwayPx();
      // veil of drizzle behind the drops
      ctx.fillStyle = 'rgba(150,188,220,' + ((heavy ? 0.13 : 0.07) * a).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, VIEW_H);
      for (let i = 0; i < n; i++) {
        const farL = i % 3 === 0;
        const vx = (heavy ? 215 : 150) + (i % 5) * 26, vy = (farL ? 380 : 560) + (i % 4) * 70;
        const x = Math.round(wrap(i * 67 - t * vx * sp, W + 60) - 30);
        const y = Math.round(wrap(i * 53 + t * vy * sp, VIEW_H + 30) - 16);
        const lit = bl > 0.2 && y > HORIZON_Y && y < 150 && Math.abs(x - bcx) < 26 + (152 - y) * 1.1;
        if (farL) {
          ctx.fillStyle = lit ? 'rgba(255,238,196,' + (0.46 * a * bl).toFixed(3) + ')' : 'rgba(170,206,232,' + (0.30 * a).toFixed(3) + ')';
          ctx.fillRect(x, y, 1, 3);
        } else {
          ctx.fillStyle = lit ? 'rgba(255,242,206,' + (0.78 * a * (0.55 + bl * 0.45)).toFixed(3) + ')'
            : ((i % 4 === 0) ? 'rgba(220,240,252,' + (0.58 * a).toFixed(3) + ')' : 'rgba(176,212,236,' + (0.44 * a).toFixed(3) + ')');
          ctx.fillRect(x, y, 1, 4); ctx.fillRect(x - 1, y + 4, 1, 3); ctx.fillRect(x - 2, y + 7, 1, 2);
        }
      }
      // storm gusts: long wind-driven sheets of rain that race across the view
      if (heavy) {
        for (let i = 0; i < 14; i++) {
          const gy = Math.round(wrap(i * 41 + t * (250 + (i % 4) * 40) * sp, VIEW_H + 40) - 20);
          const gx = Math.round(wrap(i * 113 - t * (330 + (i % 3) * 60) * sp, W + 90) - 45);
          const gl = 12 + (i % 4) * 4;
          ctx.fillStyle = 'rgba(206,230,248,' + ((0.20 + (i % 3) * 0.05) * a).toFixed(3) + ')';
          for (let s = 0; s < gl; s += 3) ctx.fillRect(gx + s, gy + (s >> 1), 2, 1);
        }
      }
      // wet tarmac: bright streaks slide down the road toward the camera
      const wsN = heavy ? 24 : 18;
      for (let i = 0; i < wsN; i++) {
        const ph = wrap(t * (0.85 + (i % 4) * 0.22) * sp + i * 0.37, 1);
        const y = Math.round(122 + ph * ph * 52);
        const wd = 5 + Math.round(ph * 26), x = Math.round(wrap(i * 97 + 31, W) - ph * 18 + (i % 2 ? 3 : -3));
        ctx.fillStyle = 'rgba(150,196,228,' + (0.26 * a * (0.3 + ph * 0.7)).toFixed(3) + ')';
        ctx.fillRect(x, y, wd, 1);
      }
      // rain splashes popping on the road
      const spN = heavy ? 20 : 16;
      for (let i = 0; i < spN; i++) {
        const rate = 1.6 + (i % 3) * 0.5;
        const cyc = Math.floor(t * rate + i * 0.41);
        const ph = (t * rate + i * 0.41) - cyc;
        if (ph > 0.45) continue;
        const x = Math.round(wrap(i * 89 + cyc * 53, W));
        const y = Math.round(128 + (i * 29 + cyc * 11) % 42);
        ctx.fillStyle = 'rgba(206,232,246,' + (0.42 * a * (1 - ph / 0.45)).toFixed(3) + ')';
        ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + 1, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1);
      }
      // a low haze band along the horizon
      ctx.fillStyle = 'rgba(180,204,224,' + ((heavy ? 0.22 : 0.12) * a).toFixed(3) + ')';
      ctx.fillRect(0, HORIZON_Y - 4, W, 10);
    } else if (kind === 'snow') {
      ctx.fillStyle = 'rgba(206,224,242,' + (0.26 * a).toFixed(3) + ')';   // horizon haze
      ctx.fillRect(0, HORIZON_Y - 4, W, 10);
      for (let i = 0; i < 76; i++) {
        const farL = i % 3 === 0;
        const vy = (farL ? 24 : 42) + (i % 5) * 9, vx = (farL ? 22 : 40) + (i % 4) * 8;
        const x = wrap(i * 79 + t * vx * sp + Math.sin(t * (1.2 + (i % 4) * 0.3) + i) * (farL ? 5 : 9), W + 14) - 7;
        const y = Math.round(wrap(i * 61 + t * vy * sp, VIEW_H + 12) - 6);
        if (farL) { ctx.fillStyle = 'rgba(228,240,252,' + (0.50 * a).toFixed(3) + ')'; ctx.fillRect(Math.round(x), y, 1, 1); }
        else {
          const xx = Math.round(x);
          ctx.fillStyle = 'rgba(255,255,255,' + (0.86 * a).toFixed(3) + ')'; ctx.fillRect(xx, y, 2, 2);
          ctx.fillStyle = 'rgba(186,212,236,' + (0.50 * a).toFixed(3) + ')'; ctx.fillRect(xx + 1, y + 1, 1, 1);
        }
      }
    } else if (kind === 'fog') {
      // thick horizon haze and soft banks drifting across the road
      ctx.fillStyle = 'rgba(196,204,216,' + (0.10 * a).toFixed(3) + ')'; ctx.fillRect(0, 0, W, VIEW_H);
      ctx.fillStyle = 'rgba(188,196,208,' + (0.38 * a).toFixed(3) + ')'; ctx.fillRect(0, HORIZON_Y - 14, W, 24);
      for (let i = 0; i < 7; i++) {
        const y = HORIZON_Y - 18 + i * 13 + Math.round(Math.sin(t * 0.4 + i) * 3);
        const wd = 150 + i * 26, x = Math.round(wrap(i * 137 + t * (9 + i * 3) * sp, W + wd) - wd);
        ctx.fillStyle = 'rgba(198,206,218,' + ((0.10 + (i % 2) * 0.05) * a).toFixed(3) + ')';
        ctx.fillRect(x, y, wd, 8 + (i % 2) * 4);
        ctx.fillStyle = 'rgba(226,232,240,' + (0.07 * a).toFixed(3) + ')';
        ctx.fillRect(x + 14, y + 1, wd - 28, 2);
      }
    } else if (kind === 'leaves') {
      for (let i = 0; i < 16; i++) {
        const x = Math.round(wrap(t * (16 + (i % 5) * 5), W + 20) - 10 + Math.sin(t * 2.2 + i * 1.7) * 7);
        const y = Math.round(wrap(t * (22 + (i % 3) * 9) + i * 41, VIEW_H + 12) - 6);
        ctx.fillStyle = (i % 3 === 0) ? '#ffd27a' : (i % 3 === 1 ? '#f0a04a' : '#e07a3a');
        ctx.fillRect(x, y, 2, 1); ctx.fillRect(x + 1, y + 1, 1, 1);
      }
    } else if (kind === 'dust') {
      for (let i = 0; i < 24; i++) {
        const x = Math.round(wrap(i * 83 + t * (12 + (i % 4) * 5), W + 20) - 10);
        const y = Math.round(78 + ((i * 37) % 84) + Math.sin(t * 1.4 + i) * 5);
        ctx.fillStyle = (i % 4 === 0) ? 'rgba(255,236,190,0.5)' : 'rgba(240,200,140,0.34)';
        ctx.fillRect(x, y, (i % 5 === 0) ? 2 : 1, 1);
      }
      // low tumbleweed gusts rolling across the road
      for (let i = 0; i < 3; i++) {
        const ph = wrap(t * (0.35 + i * 0.11) * sp + i * 0.33, 1);
        const x = Math.round(W + 40 - ph * (W + 80)), y = Math.round(132 + i * 14 + Math.sin(t * 3 + i) * 2);
        ctx.fillStyle = 'rgba(244,214,160,' + (0.30 * a * Math.sin(Math.PI * ph)).toFixed(3) + ')';
        ctx.fillRect(x, y, 14, 1); ctx.fillRect(x + 3, y + 1, 8, 1); ctx.fillRect(x + 5, y - 1, 4, 1);
      }
    } else if (kind === 'glow') {
      for (let i = 0; i < 18; i++) {
        const x = Math.round(wrap(i * 97 + Math.sin(t * 0.5 + i) * 14, W + 16) - 8);
        const y = Math.round(66 + ((i * 43) % 96) + Math.sin(t * 1.1 + i * 2.1) * 4);
        const bl = (0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.3))).toFixed(2);
        ctx.fillStyle = (i % 2 === 0) ? 'rgba(255,206,120,' + bl + ')' : 'rgba(150,214,232,' + bl + ')';
        ctx.fillRect(x, y, 1, 1);
        if (i % 4 === 0) ctx.fillRect(x - 1, y, 3, 1);
      }
    }
  }

  // Thunder storm lightning: a forked bolt and a double flicker every few
  // seconds. Thunder rolls in when a new bolt strikes.
  function drawLightning(t, a, live) {
    const period = 4.2;
    const idx = Math.floor(t / period);
    const seed = Math.abs(Math.sin(idx * 127.1 + 3.7) * 43758.5453) % 1;
    const strike = idx * period + 0.5 + seed * 2.1;
    const dt = t - strike;
    const reduce = !G.opt.flash;
    if (dt < 0 || dt > (reduce ? 0.5 : 0.36)) return;
    if (live && dt < 0.035 && G.wxStrike !== idx) { G.wxStrike = idx; audio.sfxThunder(); }
    let f;
    if (reduce) {
      // Reduced flashing: one soft glow that fades out, with no rapid flicker.
      f = (dt < 0.12 ? dt / 0.12 : 1 - (dt - 0.12) / 0.38) * 0.5;
    } else if (dt < 0.06) f = dt / 0.06;
    else if (dt < 0.12) f = 1 - ((dt - 0.06) / 0.06) * 0.7;
    else if (dt < 0.2) f = 0.3 + ((dt - 0.12) / 0.08) * 0.7;
    else f = 1 - (dt - 0.2) / 0.16;
    const fa = clamp(f, 0, 1) * a;
    ctx.fillStyle = 'rgba(206,226,255,' + (0.40 * fa).toFixed(3) + ')'; ctx.fillRect(0, 0, W, VIEW_H);
    // jagged bolt from the clouds to the horizon
    let x = Math.round(30 + seed * 250), y = 4;
    for (let i = 0; i < 16; i++) {
      const nx = x + Math.round(Math.sin(i * 2.3 + idx * 1.7) * 8), ny = y + 6;
      for (let yy = y; yy <= ny; yy++) {
        const xx = Math.round(x + (nx - x) * (yy - y) / (ny - y));
        ctx.fillStyle = 'rgba(196,218,255,' + (0.34 * fa).toFixed(3) + ')'; ctx.fillRect(xx - 1, yy, 3, 1);
        ctx.fillStyle = 'rgba(250,252,255,' + (0.94 * fa).toFixed(3) + ')'; ctx.fillRect(xx, yy, 1, 1);
      }
      if (i === 6) {
        let sx = nx, sy = ny; const dir = seed > 0.5 ? 1 : -1;
        for (let j = 0; j < 6; j++) {
          sx += dir * (2 + ((j + idx) % 3)); sy += 4;
          ctx.fillStyle = 'rgba(238,246,255,' + (0.86 * fa).toFixed(3) + ')'; ctx.fillRect(sx, sy, 1, 1); ctx.fillRect(sx + 1, sy + 1, 1, 1);
        }
      }
      x = nx; y = ny;
      if (y > HORIZON_Y + 2) break;
    }
    // bright horizon flash line
    ctx.fillStyle = 'rgba(230,242,255,' + (0.30 * fa).toFixed(3) + ')'; ctx.fillRect(0, HORIZON_Y, W, 3);
  }

  function weatherLayers() {
    const kinds = weatherKinds(), mix = weatherMix(), layers = [];
    if (mix <= 0) layers.push([kinds[0], 1]);
    else if (mix >= 1) layers.push([kinds[1], 1]);
    else { layers.push([kinds[0], 1 - mix]); layers.push([kinds[1], mix]); }
    return layers;
  }

  function drawWeather() {
    if (G.state === 'title' || G.state === 'carselect' || G.state === 'options' || G.state === 'practice') return;
    const t = G.timeElapsed;
    const layers = weatherLayers();
    // colour wash for the current air, drawn under the particles
    for (const [k, a] of layers) {
      const tint = WX_TINT[k];
      if (!tint) continue;
      ctx.fillStyle = 'rgba(' + tint[0] + ',' + (tint[1] * a).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, VIEW_H);
    }
    for (const [k, a] of layers) drawWeatherLayer(k, a, t);
    // lightning belongs to the storm layer
    let stormA = 0;
    for (const [k, a] of layers) if (k === 'storm') stormA = Math.max(stormA, a);
    if (stormA > 0.02 && G.state !== 'paused') drawLightning(t, stormA, G.state === 'playing');
  }

  // Film-shader pass: a gentle half-res bloom
  // screen-blended over the frame, a warm-top / cool-bottom colour grade, live
  // film grain from three noise tiles, and a soft tube vignette. Sun, lamps
  // and lit windows glow a little and the pixel art gets a light 35 mm finish.
  // The layers stay light so sprite edges, text and far traffic keep their
  // contrast and clarity on every screen. While racing it reacts to the
  // throttle: bloom, grain, vignette, scan rays and a light sweep grow with
  // speed and acceleration, so the screen lifts when the car is pushed hard.
  let filmA = null, filmB = null, filmGrain = [], filmGrade = null, filmVig = null, filmSpeedVig = null;
  function initFilm() {
    if (filmA) return;
    filmA = document.createElement('canvas'); filmA.width = 80; filmA.height = 56;
    filmB = document.createElement('canvas'); filmB.width = 40; filmB.height = 28;
    for (let k = 0; k < 3; k++) {
      const g = document.createElement('canvas'); g.width = 72; g.height = 72;
      const gc = g.getContext('2d'), im = gc.createImageData(72, 72), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = Math.random() < 0.5 ? 255 : 6;
        d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = Math.floor(Math.random() * 30);
      }
      gc.putImageData(im, 0, 0);
      filmGrain.push(ctx.createPattern(g, 'repeat'));
    }
    filmGrade = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
    filmGrade.addColorStop(0, 'rgba(255,168,84,0.20)');
    filmGrade.addColorStop(0.52, 'rgba(255,226,182,0.045)');
    filmGrade.addColorStop(1, 'rgba(18,40,106,0.24)');
    filmVig = ctx.createRadialGradient(160, 108, 68, 160, 112, 200);
    filmVig.addColorStop(0, 'rgba(4,8,18,0)');
    filmVig.addColorStop(0.70, 'rgba(4,8,18,0.035)');
    filmVig.addColorStop(1, 'rgba(3,6,14,0.24)');
    filmSpeedVig = ctx.createRadialGradient(160, 100, 78, 160, 104, 200);
    filmSpeedVig.addColorStop(0, 'rgba(6,10,22,0)');
    filmSpeedVig.addColorStop(0.60, 'rgba(6,10,22,0)');
    filmSpeedVig.addColorStop(1, 'rgba(6,10,22,0.46)');
  }
  // Scan rays: soft light beams fanning up from the horizon point, like sun
  // rays through haze. They lengthen and brighten with speed and acceleration.
  function drawScanRays(k, hz) {
    if (k < 0.03) return;
    const t = G.timeElapsed || 0;
    const cx = W / 2 - camSwayPx() * 0.35, cy = hz;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.06 + 0.88 * (i + 0.5) / n) + Math.sin(t * 0.5 + i * 1.7) * 0.05;
      const fl = 0.55 + 0.45 * Math.sin(t * (1.6 + (i % 3) * 0.55) + i * 2.1);
      const len = (72 + (i * 37) % 58) * (0.6 + 0.4 * k);
      const wd = 0.03 + 0.017 * ((i + 1) % 3);
      const x1 = cx + Math.cos(a - wd) * len, y1 = cy + Math.sin(a - wd) * len * 0.9;
      const x2 = cx + Math.cos(a + wd) * len, y2 = cy + Math.sin(a + wd) * len * 0.9;
      ctx.globalAlpha = clamp((0.03 + 0.075 * k * fl) * (0.7 + 0.3 * fl), 0, 0.16);
      ctx.fillStyle = i % 3 === 0 ? '#fff3d2' : i % 3 === 1 ? '#c7e8ff' : '#ffe2ae';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawFilmPass() {
    initFilm();
    const H = ctx.canvas.height;
    const live = G.state === 'playing' ? 1 : 0;
    const sp = live ? clamp(G.speed / MAX_SPEED, 0, 1.36) : 0;
    const acc = live ? clamp(G.accelFx || 0, 0, 1.5) : 0;
    const dyn = clamp(sp * 0.5 + acc * 0.55 + (G.turboActive ? 0.3 : 0) * live, 0, 1.35);
    const hz = clamp(HORIZON_Y + (G.camHy || 0), 2, VIEW_H - 2);
    // bloom: two-step downscale to a blurred 40x28 copy, back up to 80x56,
    // then screen-blend over the frame so bright areas glow softly
    const a = filmA.getContext('2d'), b = filmB.getContext('2d');
    a.imageSmoothingEnabled = true; b.imageSmoothingEnabled = true;
    a.globalCompositeOperation = 'copy'; a.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, 80, 56);
    b.globalCompositeOperation = 'copy'; b.drawImage(filmA, 0, 0, 80, 56, 0, 0, 40, 28);
    a.globalCompositeOperation = 'copy'; a.drawImage(filmB, 0, 0, 40, 28, 0, 0, 80, 56);
    a.globalCompositeOperation = 'source-over'; b.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.10 + 0.06 * dyn;
    ctx.drawImage(filmA, 0, 0, 80, 56, 0, 0, W, H);
    ctx.restore();
    // scan rays and a slow slanted light sweep, both lifted by the throttle
    drawScanRays(dyn, hz);
    const sweep = mod((G.timeElapsed || 0) * (0.085 + 0.075 * dyn), 1);
    const bx = sweep * (W + 260) - 130;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(255,244,214,' + (0.018 + 0.025 * dyn).toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(bx, 0); ctx.lineTo(bx + 40, 0); ctx.lineTo(bx + 40 - 96, VIEW_H); ctx.lineTo(bx - 96, VIEW_H); ctx.closePath(); ctx.fill();
    ctx.restore();
    // colour grade: warm light top, cool shadow bottom, soft-light blend
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = filmGrade; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // film grain: steps every frame when pushing hard, else every other frame
    ctx.save();
    ctx.globalAlpha = 0.20 + 0.05 * dyn;
    ctx.fillStyle = filmGrain[(G.frame >> (dyn > 0.6 ? 0 : 1)) % 3]; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // soft tube vignette, with an extra ring of speed vignette under throttle
    ctx.fillStyle = filmVig; ctx.fillRect(0, 0, W, H);
    if (dyn > 0.02) {
      ctx.save();
      ctx.globalAlpha = clamp(0.20 * dyn, 0, 0.32);
      ctx.fillStyle = filmSpeedVig; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  function tireSquealLevel() {
    if (G.state !== 'playing' || G.crash > 0) return 0;
    const sp = G.speed / MAX_SPEED;
    if (sp < 0.45) return 0;
    const steer = Math.abs(G.steerVis);
    let lv = 0;
    if (steer > 0.55) lv = Math.min(1, (steer - 0.55) / 0.4) * Math.min(1, (sp - 0.4) / 0.3);
    if (G.onOil && sp > 0.3) lv = Math.max(lv, Math.min(1, 0.4 + Math.abs(G.slideX) * 0.6));
    if (G.offRoad) lv *= 0.3;
    return clamp(lv, 0, 1);
  }

  // On landscape phones the touch pads float over the view, so they only show
  // while driving and hide behind menus, sheets and results. Portrait phones
  // keep the pads under the screen at all times.
  let tcMode = '';
  function syncTouchUI() {
    const st = G.state;
    const mode = (st === 'playing') ? 'race' : (st === 'paused' ? 'pause' : 'menu');
    if (mode === tcMode) return;
    tcMode = mode;
    const cl = document.body.classList;
    cl.remove('tc-race', 'tc-pause', 'tc-menu');
    cl.add('tc-' + mode);
  }

  // ---------------- main render ----------------
  function render() {
    ctx.imageSmoothingEnabled = false;
    syncTouchUI();
    const sh = G.shake * G.opt.shake;
    const shx = sh > 0.01 ? Math.round((Math.random() * 2 - 1) * sh * 3) : 0;
    const shy = sh > 0.01 ? Math.round((Math.random() * 2 - 1) * sh * 2) : 0;
    const quiet = () => {
      audio.updateEngine(0.3, false, false, false);
      audio.updateSiren(0, G.timeElapsed);
      audio.updateAmbience([], false, G.timeElapsed);
      audio.setTire(0, false);
      audio.setTurbo(false);
    };

    if (G.state === 'intro') {
      drawIntro();
      drawFilmPass();
      quiet();
      return;
    }
    if (G.state === 'title') {
      drawTitle();
      drawFilmPass();
      quiet();
      return;
    }
    if (G.state === 'carselect') {
      drawCarSelect();
      drawFilmPass();
      quiet();
      return;
    }
    if (G.state === 'practice') {
      drawPractice();
      drawFilmPass();
      quiet();
      return;
    }
    if (G.state === 'map') {
      drawMap();
      drawFilmPass();
      quiet();
      return;
    }
    if (G.state === 'options') {
      drawOptions();
      drawFilmPass();
      quiet();
      return;
    }

    ctx.fillStyle = '#05030f'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#05030f'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    ctx.translate(shx, shy);
    drawWorld(true);
    ctx.restore();

    drawSpeedLines();
    drawPlayer();
    drawWeather();
    drawHeadlights();
    drawCarLamps(shx, shy);
    drawParticles();
    drawEraAir();
    drawFlyCones();
    if (G.fadeT > 0) {
      ctx.globalAlpha = clamp(G.fadeT / 0.18, 0, 1) * 0.42;
      ctx.fillStyle = '#fff6e0'; ctx.fillRect(0, 0, W, VIEW_H);
      ctx.globalAlpha = 1;
    }
    // Time travel flash: a short white pulse when the world jumps era.
    if (G.state === 'playing' && G.eraFlash > 0) {
      ctx.globalAlpha = clamp(G.eraFlash / 0.7, 0, 1) * (SETTINGS.flash ? 0.55 : 0.22);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, VIEW_H);
      ctx.globalAlpha = 1;
    }
    drawMessage();
    drawStageIntro();
    drawForkPrompt();
    drawRaceInfo();
    drawPassHud();
    drawHUD();
    if (G.state === 'attract') drawAttractOverlay();

    if (G.state === 'track') drawTrackSheet();
    else if (G.state === 'standings') drawStandings();
    else if (G.state === 'stageclear') drawStageClear();
    else if (G.state === 'gameover') drawGameOver();
    else if (G.state === 'win') drawWin();
    else if (G.state === 'paused') drawPause();

    drawFilmPass();
    const live = G.state === 'playing' || G.state === 'attract';
    audio.updateEngine(G.speed / MAX_SPEED, G.turboActive, G.offRoad && G.speed > 500, live);
    audio.updateSiren(live ? G.siren : 0, G.timeElapsed);
    audio.updateAmbience(weatherLayers(), live, G.timeElapsed);
    audio.setTire(tireSquealLevel(), live);
    audio.setTurbo(G.turboActive && live);
  }

  // ---------------- main loop ----------------
  let last = 0;
  function frame(now) {
    if (!last) last = now;
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    pollGamepad();
    G.acc += dt;
    let steps = 0;
    while (G.acc >= STEP && steps < 5) {
      update(STEP);
      // The attract demo runs at double speed: two sim steps per frame.
      if (G.state === 'attract') update(STEP);
      G.acc -= STEP;
      steps++;
    }
    if (G.acc > STEP) G.acc = 0;
    render();
    present();
    requestAnimationFrame(frame);
  }

  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  if (window.ResizeObserver) { try { new ResizeObserver(fitCanvas).observe(canvas); } catch (e) { /* size checks fall back to resize */ } }
  applyOptions();
  initAttract();
  // Small read-only state hook for smoke checks (no cheats or shortcuts).
  window.__overdrive = {
    get state() { return G.state; },
    get stage() { return G.stageIndex; },
    get speed() { return G.speed; },
    get time() { return G.time; },
    get score() { return G.score; },
    get position() { return G.position; },
    get playerX() { return G.playerX; },
    get turbo() { return G.turboActive; },
    get turboCharge() { return Math.round(G.turboCharge * 1000) / 1000; },
    get turboPrime() { return Math.round(G.turboPrime * 1000) / 1000; },
    get speedKmh() { return Math.round(speedKmh()); },
    get topKmh() { return TOP_KMH; },
    get boostKmh() { return BOOST_KMH; },
    get car() { return G.carIndex; },
    get color() { return G.colorIndex; },
    get police() { return G.cars.filter(c => c.spriteKey === 'police').length; },
    get siren() { return G.siren; },
    get menu() { return G.menuRow; },
    get leg() { return legNo(); },
    get cars() { return G.cars.length; },
    get route() { return G.route ? { fork: G.route.fork, names: G.route.names.slice(), arity: G.route.arity, choice: G.route.choice } : null; },
    get routeLog() { return G.routeLog.slice(); },
    get forkZ() { return G.forkZ; },
    get interZ() { return G.interZ; },
    get finishZ() { return G.finishZ; },
    get continues() { return G.continues; },
    get gearLow() { return G.gearLow; },
    get gearbox() { return SETTINGS.gearbox; },
    get oncomingCut() { return G.oncomingCut; },
    get plan() { return G.plan ? { choices: G.plan.choices.slice(), taken: G.plan.taken.slice() } : null; },
    get meta() {
      if (!G.routeMeta) return null;
      return {
        forks: G.routeMeta.forks.map(f => ({ index: f.index, arity: f.arity, names: f.names.slice(), goreZ: f.goreZ, promptZ: f.promptZ, gateZ: f.gateZ, side: f.side, bounds: f.geom.bounds.slice(), corridors: f.geom.corridors.map(c => c.slice()) })),
        ramps: G.routeMeta.ramps.map(r => ({ z: r.z, sec: r.sec, kind: r.kind, rampSide: r.rampSide })),
        cps: (G.checkpoints || []).map(c => ({ z: c.z, fork: !!c.fork, bonus: c.bonus, done: !!c.done }))
      };
    },
    get place() { return G.place; },
    get racers() { return G.racers; },
    get rivals() { return G.rivals.length; },
    get difficulty() { return G.difficulty; },
    get chase() { return G.chase ? Math.max(0, G.chase.dur - G.chase.t) : -1; },
    get zones() { return G.zones.length; },
    get practice() { return G.practice; },
    get opt() { return { music: SETTINGS.music, sfx: SETTINGS.sfx, shake: SETTINGS.shake, flash: SETTINGS.flash, gearbox: SETTINGS.gearbox, radio: SETTINGS.radio }; },
    get unlocked() { return practiceList(); },
    get era() { return G.era.cur; },
    get eras() { return G.eras.slice(); },
    get gates() { return (G.timeGates || []).map(g => ({ z: g.z, passZ: g.passZ, openZ: g.z0, closeZ: g.z1, kind: g.kind, laneX: g.laneX, dest: g.destKind, done: !!g.done, taken: !!g.card.taken, card: { kind: g.kind, z: g.card.z, x: g.laneX, taken: !!g.card.taken } })); },
    get pass() { const g = passHudState(G.position + PLAYER_Z); if (!g) return null; return { held: !!g.card.taken, kind: g.kind, dest: g.kind === 'future' ? g.destKind : g.kind, left: Math.round(g.z - (G.position + PLAYER_Z)) }; },
    get dyn() { return G.dyn ? { wide: G.dyn.wide.map(w => ({ z0: w.z0, z1: w.z1, side: w.side, w: w.w })), over: G.dyn.over.map(o => ({ z: o.z, key: o.key })), xing: G.dyn.xing.map(x => ({ z: x.z, zc: x.zc, cars: x.cars })), ramps: G.dyn.ramps.map(q => ({ z: q.z, k: q.k, exit: q.exit, side: q.side, span: q.span || RAMP_SPAN, fixed: !!q.fixed, no: q.no || 0 })), mbar: (G.dyn.mbar || []).map(q => ({ k0: q.k0, za: q.za, zb: q.zb, zc: q.zc, zd: q.zd })) } : null; },
    get sky() { return { cur: G.sky.cur, prev: G.sky.prev, t: G.sky.t, pan: G.skyPan }; },
    get segView() { const s = findSegment(G.position + PLAYER_Z); return s ? s.view : 0; },
    get segMbar() { const s = findSegment(G.position + PLAYER_Z); return s && s.mbar != null ? Math.round(s.mbar * 1000) / 1000 : null; },
    get leftHand() { return stageSpec().leftHand; },
    get lanes() { const sp = stageSpec(); return { start: laneStart(), top: laneTop(), oncLo: sp.oncLo, oncHi: sp.oncHi, ourLo: sp.ourLo, ourHi: sp.ourHi, divider: sp.divider }; },
    get segInfo() {
      const s = findSegment(G.position + PLAYER_Z); if (!s) return null;
      return { index: s.index, curve: Math.round(s.curve * 100) / 100, view: s.view, sec: s.sec, skyPan: Math.round((s.skyPan || 0) * 10) / 10, gorX: s.gorX, gore1: Math.round((s.gore1 || 0) * 1000) / 1000, g2x: s.g2x, g2a: Math.round((s.g2a || 0) * 1000) / 1000, median: s.median || 0, mbar: s.mbar != null ? Math.round(s.mbar * 1000) / 1000 : null };
    },
    get msg() { return G.msg ? { text: G.msg.text, t: Math.round(G.msg.t * 100) / 100 } : null; },
    get crashT() { return Math.round(G.crash * 100) / 100; },
    get near() {
      const absZ = G.position + PLAYER_Z, out = [];
      for (const c of G.cars) { const dz = c.z - absZ; if (dz > -2800 && dz < 20000) out.push({ dz: Math.round(dz), x: Math.round(c.offset * 1000) / 1000, dir: c.dir, chase: !!c.chase, w: Math.round(c.worldW * 1000) / 1000 }); }
      return out;
    },
    get hazards() { return G.zones.map(zn => ({ type: zn.type, z0: zn.z0, z1: zn.z1, lane: zn.lane, lanes: zn.lanes.slice(), log: !!zn.log })); },
    get cones() { return { slow: Math.round(G.coneSlow * 100) / 100, fly: G.flyCones.length, down: G.zones.reduce((n, zn) => n + (zn.down ? zn.down.length : 0), 0) }; },
    get work() { return G.dyn && G.dyn.work ? G.dyn.work.map(q => ({ k0: q.k0, k1: q.k1, z0: q.k0 * SEG_LEN, z1: (q.k1 + 1) * SEG_LEN, working: G.segments.slice(q.k0, q.k1 + 1).every(s => s.work === 1) })) : []; },
    get tolls() { return (G.timeGates || []).map(g => ({ z: g.z, passZ: g.passZ, z0: g.z0, z1: g.z1, laneX: g.laneX, done: !!g.done })); },
    get pickups() { return G.pickups.map(p => ({ z: p.z, x: Math.round(p.x * 1000) / 1000, kind: p.kind, taken: !!p.taken })); },
    get traffic() {
      const absZ = G.position + PLAYER_Z; let on = 0, same = 0, onZip = 0, nearestOn = 1e12, minOn = 1e12, maxOn = -1e12;
      for (const c of G.cars) {
        if (c.chase) continue;
        if (c.dir < 0) { on++; if (c.z < minOn) minOn = c.z; if (c.z > maxOn) maxOn = c.z; if (zipOpenAt(c.z)) onZip++; const dz = c.z - absZ; if (dz > -2500 && dz < nearestOn) nearestOn = dz; }
        else same++;
      }
      return { on: on, same: same, onZip: onZip, nearestOn: nearestOn === 1e12 ? null : Math.round(nearestOn), minOnZ: on ? Math.round(minOn) : null, maxOnZ: on ? Math.round(maxOn) : null, absZ: Math.round(absZ) };
    },
    get xcar() { return G.dyn && G.dyn.xing ? G.dyn.xing.map(xi => { const a = []; for (let k = 0; k < xi.cars; k++) { const x = xingCarX(xi, k); if (x != null) a.push(Math.round(x * 100) / 100); } return { z: xi.zc, state: xingState(xi), xs: a }; }) : null; },
    get secIdx() { return G.secIdx; },
    get preview() { return { stage: G.preview.stage, era: G.preview.era, sec: G.preview.sec }; },
    get pracRow() { return G.pracRow; },
    get attr() { return G.attr ? { lane: G.attr.lane } : null; },
    get worldKey() { return G.worldsKey; },
    get lockT() { return G.selLockT; },
    get crashes() { return G.runStats.crashes; },
    get stageT() { return G.stageT; },
    get weather() { return G.weather; },
    get carLights() { const L = carLightState(); return { light: Math.round(L.light * 100) / 100, hazard: L.hazard }; },
    get skyPan() { return G.skyPan || 0; },
    get bgOffset() { return G.bgOffset; },
    get secs() { return G.routeMeta && G.routeMeta.secs ? G.routeMeta.secs.map(s => ({ sec: s.sec, z0: s.z0, z1: s.z1 })) : null; },
    get liveWeather() { return G.liveWeather ? { stage: G.liveWeather.stage, wx: G.liveWeather.wx, temp: G.liveWeather.temp, place: G.liveWeather.place } : null; },
    get analytics() { return JSON.parse(JSON.stringify(analytics.stages)); },
    get map() {
      const m = G.map; if (!m) return null;
      return {
        idx: m.idx, tiles: m.tiles ? m.tiles.state : 'none',
        weather: m.weather ? { state: m.weather.state, wx: m.weather.wx || null, temp: m.weather.temp == null ? null : m.weather.temp, place: m.weather.place } : null,
        forks: m.forks.map(f => ({ name: f.name, alts: f.alts.map(a => a.name) })), hot: m.hot.length,
        over: m.marks.over.length, wide: m.marks.wide.length, xing: m.marks.xing.length, gates: m.marks.gate.length, cps: m.marks.cp.length, ramps: m.marks.ramps.length
      };
    }
  };
  requestAnimationFrame(frame);
})();
