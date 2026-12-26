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
  const TOP_KMH = 294;
  const BOOST_KMH = Math.round(TOP_KMH * BOOST_MULT);
  const ACCEL = MAX_SPEED / 4.6;
  const BRAKING = -MAX_SPEED / 1.15;
  const DECEL = -MAX_SPEED / 5.4;
  const OFFROAD_DECEL = -MAX_SPEED / 1.9;
  const OFFROAD_LIMIT = MAX_SPEED / 3.3;
  // Curve pull is off: bends never move the car on their own.
  const TURBO_CHARGE_TIME = 2.8;
  // Manual gearbox: LOW caps the car at 58% of top speed and blocks turbo
  // charging; HIGH restores full speed with 10% sharper acceleration.
  const LOW_GEAR = 0.58;
  const HIGH_ACCEL = 1.10;
  const TURBO_TIME = 5.0;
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
    { id: 'good', name: 'GOOD FUTURE', col: '#7fe8d8' },
    { id: 'bad', name: 'BAD FUTURE', col: '#ff6a6a' }
  ];
  function eraIndex(id) { for (let i = 0; i < ERAS.length; i++) if (ERAS[i].id === id) return i; return 1; }
  function eraInfo(id) { return ERAS[eraIndex(id)]; }
  // ---------------- era ground palettes ----------------
  // The skyline and sky change with the era; the ground and water are tinted
  // to match, so a BAD FUTURE road sits on dead earth and a PAST road on dusty
  // ground. basePalette keeps the authored palette of each stage.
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
  const eraPalCache = {};
  function eraPalette(def, era) {
    const base = def.basePalette || def.palette;
    if (!era || era === 'present') return base;
    const k = (def.id || def.name) + '|' + era;
    if (eraPalCache[k]) return eraPalCache[k];
    const P = Object.assign({}, base);
    // [light factor, saturation, tint r/g/b, tint amount]
    const gs = era === 'bad' ? [0.62, 0.5, 150, 110, 70, 0.42] : era === 'past' ? [1.0, 0.85, 232, 196, 130, 0.24] : [1.06, 1.08, 190, 250, 220, 0.1];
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
      id: 'tokyo', name: 'CORAL BAY 19', sub: 'INTERSTATE', theme: 0, track: 1, lanes: 5, oncoming: true, startX: 0.55,
      accent: '#f0b24a', world: { art: 'tokyo', weather: ['clear', 'clear', 'clear', 'fog', 'leaves'] },
      traffic: { density: 0.95, fast: 1.0, slow: 1.0 }, rule: null,
      length: 24600, forks: [2, 2], forkNames: [['BAY LOOP', 'SKY BRIDGE'], ['HARBOR', 'CANAL']],
      recipes: [0, 4, 7, 5, 3, 6], finishRecipe: 0,
      palette: { groundLight: '#4c8f3c', groundDark: '#3f7d35', roadLight: '#4c555b', roadDark: '#414a50', rumbleLight: '#c94438', rumbleDark: '#efe4c4', laneLight: '#efe4c4', laneDark: '#d1c6a8', centerLight: '#f2c14e', centerDark: '#d9a437', base: '#5b98d6', water: '#3f86a6', waterDark: '#327696', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#3a3a3a', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'coast', name: 'SUNSET COAST', sub: 'PACIFIC HIGHWAY', theme: 1, track: 2, oncoming: false, startX: 0.275,
      coast: { side: -1, sandLight: '#e2cd90', sandDark: '#cbb476', foam: '#f6f1de' },
      accent: '#f08a4b', world: { art: 'coast', weather: ['clear', 'clear', 'fog', ['clear', 'fog'], 'leaves'] },
      traffic: { density: 0.9, fast: 1.1, slow: 0.9 }, rule: 'log',
      length: 24800, forks: [3, 2], forkNames: [['BEACH', 'CLIFF', 'PINES'], ['PIER', 'CANYON']],
      recipes: [1, 3, 4, 6, 0, 2], finishRecipe: 1,
      palette: { groundLight: '#9a8c50', groundDark: '#8a7c46', roadLight: '#4d525b', roadDark: '#42474f', rumbleLight: '#cf4a3a', rumbleDark: '#f4e8cc', laneLight: '#f4e8cc', laneDark: '#d6c8a8', base: '#2a7a92', water: '#2f7f95', waterDark: '#267086', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#2f3338', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'skyway', name: 'SKYWAY 19', sub: 'NIGHT INTERSTATE', theme: 2, track: 3, lanes: 5, oncoming: true, startX: 0.55,
      accent: '#7fc8bc', world: { art: 'skyway', weather: ['rain', 'rain', 'fog', 'clear', ['rain', 'storm']] },
      traffic: { density: 0.95, fast: 1.15, slow: 1.0 }, rule: 'night',
      length: 25000, forks: [2, 2, 2], forkNames: [['LOWER DECK', 'UPPER DECK'], ['EAST LOOP', 'WEST LOOP'], ['TUNNEL', 'RIVER']],
      recipes: [5, 6, 0, 3, 4, 7], finishRecipe: 5,
      palette: { groundLight: '#1c3a54', groundDark: '#173148', roadLight: '#343e4b', roadDark: '#2a333f', rumbleLight: '#efe4c4', rumbleDark: '#b84036', laneLight: '#efe4c4', laneDark: '#c9bfa2', centerLight: '#e8b84a', centerDark: '#c89832', base: '#13213a', water: '#102a44', waterDark: '#0c223a', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#222c38', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    },
    {
      id: 'paradox', name: 'PARADOX CITY', sub: 'FINAL HORIZON', theme: 3, track: 4, oncoming: false, startX: -0.275,
      accent: '#ffb347', world: { art: 'paradox', weather: ['fog', 'clear', 'fog', 'rain', ['clear', 'fog']] },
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
      accent: '#7fc4ff', world: { art: 'harbor', weather: ['fog', 'clear', ['clear', 'fog'], 'fog', 'rain'] },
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
      id: 'stormcoast', name: 'STORM COAST', sub: 'THUNDER BAY', theme: 7, track: 8, lanes: 4, oncoming: false, startX: -0.275, bonus: true,
      coast: { side: -1, sandLight: '#c2bda6', sandDark: '#a9a48c', foam: '#e8f2f4' },
      accent: '#9fe8ff', world: { art: 'stormcoast', weather: ['storm', 'storm', ['storm', 'rain'], 'rain', 'storm'] },
      traffic: { density: 1.0, fast: 1.05, slow: 1.0 }, rule: 'storm',
      length: 23000, forks: [3, 2, 2], forkNames: [['CLIFF WAY', 'BEACH', 'BEACON'], ['PIER', 'BAY'], ['STORM GATE', 'HARBOR']],
      recipes: [7, 2, 5, 3, 6, 0, 4], finishRecipe: 7,
      palette: { groundLight: '#2e4c46', groundDark: '#27423d', roadLight: '#3c4550', roadDark: '#333c47', rumbleLight: '#d8d2c0', rumbleDark: '#b04a3a', laneLight: '#e8e2d0', laneDark: '#c8c2b0', centerLight: '#ffce5c', centerDark: '#d4a646', base: '#1a2c3c', water: '#28527a', waterDark: '#1e4266', rampLight: '#e8b63e', rampDark: '#c9942c', rampRumbleLight: '#1e2a30', rampRumbleDark: '#e8b63e', rampLane: '#f4ecd4' }
    }
  ];
  for (const d of STAGE_DEFS) d.basePalette = d.palette;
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
    const scale = total / LANES;
    const half = ROAD_HALF * scale;
    const laneW = (2 * half) / total;
    const divider = -half + onc * laneW;         // median / double-yellow x in playerX units
    const fork = onc > 0 ? divider : 0;          // interchange gore centre: where the median ends
    return { total: total, onc: onc, scale: scale, half: half, laneW: laneW, divider: divider, divFrac: divider / half, fork: fork, forkFrac: fork / half };
  }
  function laneCenterX(spec, lane) { return -spec.half + spec.laneW * (lane + 0.5); }
  function stageSpec() { return laneSpec(G.stage); }
  // On two-way stages both oncoming lanes belong to the player once the first
  // fork is passed (the median barrier ends there and the oncoming traffic stops).
  function oncomingNow() { return !!(G.stage && G.stage.oncoming && !G.oncomingCut); }
  function laneStart() { return oncomingNow() ? stageSpec().onc : 0; }

  // ---------------- road geometry ----------------
  const easeIn = p => p * p;
  const easeInOut = p => (-Math.cos(p * Math.PI) / 2) + 0.5;

  // Each stage runs its own road recipe: [enter, hold, leave, curve, height].
  // Different mixes of sweepers, switchbacks and crests keep the stages apart.
  const STAGE_PATTERNS = [
    // 0 CORAL BAY 19: long interstate sweepers over small rises
    [[58, 80, 58, 0, 0], [48, 85, 48, 2.6, 26], [42, 70, 42, -3.0, -10], [34, 58, 34, -3.4, 8], [34, 58, 34, 3.4, 26], [40, 68, 40, 0, -28], [34, 60, 34, 2.2, -22]],
    // 1 SUNSET COAST: rolling seaside hills and soft S-bends
    [[72, 72, 72, 0, 0], [52, 96, 52, 2.2, 24], [46, 82, 46, -2.8, -22], [56, 66, 56, 1.6, 28], [44, 84, 44, -2.4, -12], [42, 72, 42, 2.0, -18]],
    // 2 RED MESA: tight canyon switchbacks and steep shelves
    [[46, 56, 46, 0, 0], [26, 56, 26, 3.8, 30], [20, 40, 20, -4.4, 0], [24, 50, 24, 3.0, -30], [28, 52, 28, -3.6, 18], [16, 36, 16, 0, -18], [30, 60, 30, 2.6, 0]],
    // 3 DUSK HARBOR: flat dockside straight, lazy left-right sweepers and a rise
    [[80, 90, 80, 0, 0], [60, 108, 60, 2.4, 22], [50, 88, 50, -2.8, -24], [48, 84, 48, 0, 30], [40, 74, 40, 2.2, -16], [52, 90, 52, -2.2, -12]],
    // 4 GOLD RIDGE: blind crests and quick left-right flicks
    [[56, 70, 56, 0, 0], [38, 78, 38, 2.6, 34], [30, 56, 30, -3.2, -26], [46, 80, 46, 2.4, 30], [32, 60, 32, -2.8, -22], [36, 64, 36, 3.0, -16]],
    // 5 SKYWAY 19: fast night sweepers with cambered dips
    [[50, 60, 50, 0, 0], [30, 54, 30, 3.6, 28], [24, 46, 24, -4.0, -12], [28, 56, 28, 3.2, -28], [38, 68, 38, -3.4, 20], [22, 44, 22, 0, -8], [34, 62, 34, -2.7, 0]],
    // 6 NEON DISTRICT: tight city blocks with square 90-degree sweeper corners
    [[38, 46, 38, 0, 0], [18, 42, 18, 4.2, 12], [22, 50, 22, -3.8, -14], [16, 36, 16, 3.6, 10], [28, 58, 28, -3.0, 16], [16, 34, 16, 2.8, -8]],
    // 7 STORM COAST: long rolling coastal sweepers and a sudden crest dip
    [[50, 62, 50, 0, 0], [28, 58, 28, 3.0, 30], [24, 48, 24, -3.8, -22], [30, 60, 30, 3.4, 26], [22, 44, 22, -3.0, -16], [34, 64, 34, 2.6, 12]]
  ];

  // Roadside themes for the four stages (0 CORAL BAY 19, 1 SUNSET COAST,
  // 2 SKYWAY 19, 3 PARADOX CITY).
  const THEMES = [
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 24, billEvery: 54, bills: ['billTOKYO', 'billINTERSTATE', 'billSERVICE', 'billLIMIT'], props: ['tree', 'treeDark', 'pylonSteel', 'pylonConcrete'], arches: { every: 240, start: 150, keys: ['gantryTokyo', 'gantryVslT', 'gantryTwoWay', 'gantryVslT', 'gantryI19T', 'gantryTwoWay'] } },
    { lamps: ['lampSodium', 'lampWarm'], lampEvery: 34, billEvery: 58, bills: ['billCOAST', 'billROUTE19', 'billSUNSET', 'billSERVICE'], props: ['palm', 'palmWarm', 'treeLight', 'rockSand'], arches: { every: 430, start: 170, keys: ['gantryCoast', 'gantryVsl', 'gantryRoute19', 'gantryVsl'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 24, billEvery: 56, bills: ['billSKYWAY', 'billINTERSTATE', 'billLIMIT', 'billSERVICE'], props: ['pylonSteel', 'treeDark', 'pylonStriped', 'pylonConcrete'], arches: { every: 220, start: 130, keys: ['gantrySkyway', 'gantryVslT', 'gantryTwoWay', 'gantryVslT', 'gantrySkywayB', 'gantryTwoWay'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 22, billEvery: 48, bills: ['billPARADOX', 'billTIME', 'billSERVICE', 'billLIMIT'], props: ['pylonSteel', 'pylonConcrete', 'treeDark', 'pylonStriped'], arches: { every: 220, start: 130, keys: ['gantryParadox', 'gantryVsl', 'gantryParadoxB', 'gantryVsl', 'gantryI19', 'gantryParadox'] } },
    // Bonus themes (4 RED MESA, 5 DUSK HARBOR, 6 GOLD RIDGE, 7 STORM COAST).
    { lamps: ['lampWarm', 'lampSodium'], lampEvery: 36, billEvery: 64, bills: ['billROUTE19', 'billSUNSET', 'billSERVICE', 'billLIMIT'], props: ['rockSand', 'treeLight', 'pylonSteel', 'rockSand'], arches: { every: 360, start: 180, keys: ['gantryMesa', 'gantryVsl', 'gantryMesaB', 'gantryVsl'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 26, billEvery: 58, bills: ['billSKYWAY', 'billINTERSTATE', 'billLIMIT', 'billSERVICE'], props: ['pylonSteel', 'pylonConcrete', 'treeDark', 'pylonStriped'], arches: { every: 250, start: 140, keys: ['gantryHarbor', 'gantryVsl', 'gantryI19', 'gantryVsl', 'gantryHarborB'] } },
    { lamps: ['lampWarm', 'lampSodium'], lampEvery: 32, billEvery: 60, bills: ['billROUTE19', 'billCOAST', 'billSUNSET', 'billLIMIT'], props: ['tree', 'treeDark', 'treeLight', 'rockSand'], arches: { every: 420, start: 170, keys: ['gantryRidge', 'gantryVsl', 'gantryRidgeB', 'gantryVsl'] } },
    { lamps: ['lampCool', 'lampSodium'], lampEvery: 24, billEvery: 56, bills: ['billSKYWAY', 'billCOAST', 'billINTERSTATE', 'billSERVICE'], props: ['palm', 'palmWarm', 'pylonSteel', 'rockSand'], arches: { every: 280, start: 150, keys: ['gantryStorm', 'gantryVsl', 'gantryStormB', 'gantryVsl'] } }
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
  const FORK_APPROACH = 30, FORK_ZONE_LEN = 86;        // segments
  const SKY_FADE = 1.2;                                 // seconds to cross-fade to a new section skyline
  const SHORT_MID = 1600;                               // normal middle skipped by a secret road
  // Length credit of the old shortcut pieces. A taken branch piece is pre +
  // secret bridge/tunnel + postLen long, so taken routes keep their total length.
  const SECRET_LEN = { sky: 160, alley: 182 };
  const FINISH_LEN = 1500;
  const CONV_LEN = 96;
  const FORK_GATE_LOCAL = 16;                           // checkpoint arch inside the fork piece
  const rcache = { stage: -1, map: new Map() };

  function stageTheme(def) { return THEMES[def.theme != null ? def.theme : 0]; }
  function forkArity(def, fi) { return def.forks[fi]; }
  // Fork corridor geometry in playerX units. 2-way gores sit at the median end
  // on two-way stages or at the centre on one-way stages; 3-way gores exist
  // only on one-way 4-lane stages and split the lanes into 1 / 2 / 1.
  function choiceOfX(bounds, x) {
    let c = 0;
    for (const b of bounds) if (x > b) c++;
    return c;
  }
  function forkGeom(def, fi) {
    const spec = laneSpec(def);
    const arity = forkArity(def, fi);
    const bounds = arity === 2 ? [spec.fork] : [-spec.half * 0.5, spec.half * 0.5];
    const corridors = [];
    for (let c = 0; c < arity; c++) {
      const lanes = [];
      for (let l = 0; l < spec.total; l++) if (choiceOfX(bounds, laneCenterX(spec, l)) === c) lanes.push(l);
      corridors.push(lanes);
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
        gorX: 0, g2x: 0, g2a: 0, g2b: 0, sramp: null, rampX0: 0, rampX1: 0, sky: false, tunnel: false, bridge: false, conv: 0, view: 0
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

  // Sign bridges that show a sign back on two-way stages (CORAL BAY 19,
  // SKYWAY 19) and their full-width twins for the rest of the stage.
  const WIDE_ARCH = {
    gantryTokyo: 'gantryTokyoW', gantryI19T: 'gantryI19', gantryTwoWay: 'gantryI19',
    gantrySkyway: 'gantrySkywayW', gantrySkywayB: 'gantrySkywayBW', gantryVslT: 'gantryVsl'
  };
  // Roadside decoration for one piece: props, lamps, billboards, corner arrows
  // and sign bridges, using the stage theme. endPad keeps the final segments
  // clear. opts.twoWay marks the start piece of a two-way stage, where the
  // oncoming lanes still run and every bridge shows a sign back on that side.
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
        pushTo(segs, i, (!opts.twoWay && WIDE_ARCH[key]) ? WIDE_ARCH[key] : key, 0, 2.84, false, 0.12);
      }
    }
  }

  // A: common stage start. On two-way stages the median barrier runs from the
  // merge zone to a little before the first fork prompt.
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
    if (def.oncoming) {
      const rMed = rng(733 + stageIdx * 131);
      let j = mergeLen, style = 1;
      const medEnd = segs.length - 120;
      while (j < medEnd) {
        const runEnd = Math.min(medEnd, j + 30 + Math.floor(rMed() * 16));
        for (let k = j; k < runEnd; k++) {
          segs[k].median = style;
          if (segs[k - 1].median !== style) segs[k].mstart = 1;
        }
        style = style === 1 ? 2 : 1;
        j = runEnd;
      }
      let nextPole = mergeLen + 5, nextSign = mergeLen + 17, signIdx = 0;
      const signKeys = ['medSignTwo', 'medSignKeep', 'medSignRoute'];
      const medOff = spec.forkFrac;
      for (let k = mergeLen; k < medEnd; k++) {
        if (!segs[k].median) continue;
        if (k >= nextPole) { pushTo(segs, k, 'medPole', medOff, 0.40, false, 0.1); nextPole = k + 26; }
        else if (k >= nextSign) { pushTo(segs, k, signKeys[signIdx % signKeys.length], medOff, 0.30, false, 0.1); signIdx++; nextSign = k + 38; }
      }
    }
    decorate(segs, 0, segs.length, theme, 101 + stageIdx * 977, { endPad: 14, twoWay: !!def.oncoming, coastSide: def.coast ? def.coast.side : 0 });
    pushTo(segs, 60, 'billMERGE', coastLandSide(def, mergeSide) * 1.7, 1.06, true, 0.28);
    // Deck lamps and a pair of suspension pylons on the bridge.
    for (let k = br0 + 8, n = 0; k < br1 - 6; k += 10, n++) {
      pushTo(segs, k, theme.lamps[n % theme.lamps.length], (n % 2 === 0 ? -1 : 1) * 1.12, 0.23, false, 0.07);
    }
    for (let k = br0 + 10; k < br1 - 14; k += 42) {
      pushTo(segs, k, 'bridgeTower', -1.62, 0.9, false, 0.1);
      pushTo(segs, k, 'bridgeTower', 1.62, 0.9, false, 0.1);
    }
    return segs;
  }

  // FZ: fork zone piece for one exit side. The gore nose sits FORK_APPROACH
  // segments in; the exit bend starts just after the nose and fades out before
  // the piece ends, so the next branch piece starts straight.
  function buildForkPiece(stageIdx, fi, side) {
    const def = STAGE_DEFS[stageIdx], spec = laneSpec(def);
    const arity = forkArity(def, fi), fg = forkGeom(def, fi);
    const style = fi % 2 === 0 ? 'clover' : 'ddi';
    const key = 'fork_' + stageIdx + '_' + fi;
    const names = def.forkNames[fi];
    Art.forkGantry(key, names, style);
    const b = segBuilder();
    const total = FORK_APPROACH + FORK_ZONE_LEN;
    for (let k = 0; k < total; k++) b.addSegment(0, 0);
    const segs = b.segs;
    const z0 = FORK_APPROACH;
    const sideDir = forkSideDir(arity, side);
    const peak = 3.0;
    for (let k = z0 - 14; k < z0; k++) {
      segs[k].gorePaint = clamp((k - (z0 - 14)) / 14, 0.2, 1);
      segs[k].gorX = fg.fracs[0];
      if (arity === 3) segs[k].g2x = fg.fracs[1];
    }
    const gAt = k => {
      const t = clamp((k - z0) / (FORK_ZONE_LEN - 24), 0, 1);
      return (0.014 + (arity === 3 ? 0.125 : 0.165) * t) / (spec.scale > 1 ? spec.scale : 1);
    };
    for (let k = z0; k < total; k++) {
      const seg = segs[k];
      seg.interStyle = style;
      seg.inter = clamp((k - z0) / (FORK_ZONE_LEN - 24), 0, 1);
      seg.gorX = fg.fracs[0];
      seg.gore1 = gAt(k); seg.gore2 = gAt(k + 1);
      if (arity === 3) { seg.g2x = fg.fracs[1]; seg.g2a = gAt(k); seg.g2b = gAt(k + 1); }
      const u = (k - z0 - 4) / Math.max(1, total - z0 - 8);
      let m = 0;
      if (u > 0) {
        if (u < 0.36) m = easeIn(u / 0.36);
        else if (u < 0.56) m = 1;
        else m = 1 - easeInOut(clamp((u - 0.56) / 0.44, 0, 1));
      }
      seg.curve = sideDir * peak * m;
    }
    pushTo(segs, 0, key, 0, 2.95, false, 0.12);                       // sign gantry
    pushTo(segs, FORK_GATE_LOCAL, 'archCheckpoint', 0, 2.84, false, 0.12);
    const gL = fg.fracs[0], gR = arity === 3 ? fg.fracs[1] : fg.fracs[0];
    pushTo(segs, z0 - 5, 'goreSignL', gL - (arity === 3 ? 0.075 : 0.14), 0.24, false, 0.1);
    pushTo(segs, z0 - 5, 'goreSignR', gR + (arity === 3 ? 0.075 : 0.14), 0.24, false, 0.1);
    // Three interchange ramps beside the exit bend, alternating sides.
    const s1 = (fi + side) % 2 === 0 ? 1 : -1;
    const rampKey = style === 'clover' ? 'loopRamp' : 'ddiRamp';
    const rampOff = style === 'clover' ? 1.68 : 1.66, rampAt = style === 'clover' ? 22 : 20;
    for (let k = 0; k < 3; k++) {
      const sd = coastLandSide(def, k % 2 === 0 ? s1 : -s1);
      pushTo(segs, z0 + rampAt + k * 22, rampKey + (sd > 0 ? 'R' : 'L'), sd * rampOff, 1.5, true, 0.3);
    }
    return { segs: segs, nose: z0, geom: fg };
  }

  // A secret road fills the rest of its branch section when taken: the car eases
  // up onto a sky bridge (kind 'sky') or into a tunnel (kind 'alley') and stays
  // on it until the section ends, then the normal route resumes at the next
  // section. len is the piece length; the last two segments are back at ground.
  function buildSecretPiece(stageIdx, secIdx, kind, len) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def);
    const b = segBuilder();
    const segs = b.segs;
    // run: n segments that ease a curve and a height change in and out
    const run = (n, curve, h) => { const e = Math.min(20, Math.floor(n / 2)); b.addRoad(e, n - 2 * e, e, curve || 0, h || 0); };
    const sw = Math.min(124, Math.max(24, Math.floor((len - 60) / 4)));
    if (kind === 'sky') {
      // Road bridge: gentle climb onto the deck, sweeps across the bay, then a
      // short descent at the very end of the section.
      const up = 28, down = 28, deck = len - 58;
      run(up, 0, 9);
      if (deck >= sw * 2 + 16) {
        const sA = Math.floor((deck - sw * 2) * 0.45);
        run(sA, 0, 0);
        run(sw, 1.25, 0);
        run(deck - sw * 2 - sA, 0, 0);
        run(sw, -1.25, 0);
      } else run(deck, 0, 0);
      run(down, 0, -9);
      b.addSegment(0, 0); b.addSegment(0, 0);
      const n = segs.length;
      for (let k = 0; k < n - 2; k++) segs[k].sky = true;
      // lamps down both parapets, and a suspension tower pair every 58 segments
      for (let k = 6; k < n - 8; k += 12) {
        pushTo(segs, k, theme.lamps[k % theme.lamps.length], -1.06, 0.23, false, 0.07);
        pushTo(segs, k + 6, theme.lamps[(k + 1) % theme.lamps.length], 1.06, 0.23, false, 0.07);
      }
      for (let k = 30; k < n - 40; k += 58) {
        pushTo(segs, k, 'bridgeTower', -1.62, 0.9, false, 0.1);
        pushTo(segs, k, 'bridgeTower', 1.62, 0.9, false, 0.1);
      }
    } else {
      // Tunnel: the road runs under a concrete tube, bends gently inside and
      // comes back to the open road only at the end of the section.
      if (len >= sw * 2 + 12) {
        run(len - sw * 2, 0, 0);
        run(sw, 1.05, 0);
        run(sw, -1.05, 0);
      } else run(len, 0, 0);
      const n = segs.length;
      for (let k = 4; k < n - 5; k++) segs[k].tunnel = true;
      pushTo(segs, 4, 'archTunnel', 0, 2.84, false, 0.12);
      pushTo(segs, n - 6, 'archTunnel', 0, 2.84, false, 0.12);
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
    const rampLanes = kind === 'sky' ? [0, 1] : [spec.total - 2, spec.total - 1];
    const rx0 = laneCenterX(spec, rampLanes[0]) - spec.laneW * 0.5;
    const rx1 = laneCenterX(spec, rampLanes[1]) + spec.laneW * 0.5;
    for (let j = preLen - RAMP; j < preLen; j++) {
      segs[j].ramp = true; segs[j].sramp = secIdx;
      segs[j].rampX0 = rx0; segs[j].rampX1 = rx1;
    }
    const rampSide = (rx0 + rx1) / 2 < 0 ? -1 : 1;
    pushTo(segs, preLen - 34, kind === 'sky' ? 'billBRIDGE' : 'billTUNNEL', coastLandSide(def, rampSide) * 1.66, 1.06, true, 0.28);
    const midCp = Math.round(preLen * 0.62);
    pushTo(segs, midCp, 'archCheckpoint', 0, 2.84, false, 0.12);
    const midStart = segs.length;      // the middle begins here: normal road or secret road
    if (taken) {
      const secret = buildSecretPiece(stageIdx, secIdx, kind, SECRET_LEN[kind] + postLen);
      for (const s of secret) segs.push(s);
    } else {
      fillRoad(b, def.recipes[(2 + secIdx * 2 + variant) % nRec], SHORT_MID + postLen, variant + secIdx + 1);
    }
    decorate(segs, 0, midStart, theme, 301 + stageIdx * 131 + secIdx * 37 + variant * 7, { endPad: 18, coastSide: def.coast ? def.coast.side : 0 });
    return { segs: segs, rampAt: preLen - RAMP, shortcutKind: kind, rampSide: rampSide, midCp: midCp };
  }

  // CONV: convergence zone where every route funnels back into the shared
  // finish road. Outer merging wedges fade in from both shoulders.
  function buildConvPiece(stageIdx) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def);
    const b = segBuilder();
    fillRoad(b, def.finishRecipe, CONV_LEN, 0);
    const segs = b.segs;
    for (let k = 6; k < 56 && k < segs.length; k++) segs[k].conv = 1 - clamp((k - 6) / 46, 0, 1);
    const mergeSides = def.coast ? [-def.coast.side] : [-1, 1];
    for (const s of mergeSides) pushTo(segs, 8, 'billMERGE', s * 1.66, 1.06, true, 0.28);
    decorate(segs, 0, segs.length, theme, 701 + stageIdx * 59, { endPad: 8, noArches: true, coastSide: def.coast ? def.coast.side : 0 });
    return segs;
  }

  // F: the single shared finish section (identical for every route of a stage).
  function buildFinishPiece(stageIdx) {
    const def = STAGE_DEFS[stageIdx], theme = stageTheme(def);
    const b = segBuilder();
    fillRoad(b, def.finishRecipe, FINISH_LEN, 0);
    const segs = b.segs, n = segs.length;
    decorate(segs, 0, n - 60, theme, 811 + stageIdx * 83, { endPad: 4, coastSide: def.coast ? def.coast.side : 0 });
    for (let j = n - 12; j < n; j++) { segs[j].finish = true; segs[j].sprites = []; }
    pushTo(segs, n - 11, 'archGoal', 0, 2.88, false, 0.12);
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
    const meta = { forks: [], ramps: [], cps: [] };
    const cpMul = DIFFS[G.difficulty].cpMul || 1;
    const append = (t, view, sec) => {
      const start = out.length;
      for (const s of t.segs) { s.view = view; s.sec = sec; out.push(s); }
      return start;
    };
    const finishView = (nForks + 1) % 3;
    append(getTemplate(stageIdx, 'A'), 0, 0);
    for (let fi = 0; fi < nForks; fi++) {
      const arity = def.forks[fi];
      const chosen = plan.choices[fi];
      const side = chosen >= 0 ? chosen : 0;
      const view = (fi + 1) % 3;
      const fz = getTemplate(stageIdx, 'Z', fi, side, 0);
      const fzStart = append(fz, view, fi + 1);
      const goreZ = (fzStart + fz.nose) * SEG_LEN;
      const gateZ = (fzStart + FORK_GATE_LOCAL) * SEG_LEN;
      meta.forks.push({ index: fi, arity: arity, names: def.forkNames[fi], geom: fz.geom, goreZ: goreZ, promptZ: goreZ - 46 * SEG_LEN, gateZ: gateZ, side: side });
      meta.cps.push({ z: gateZ, fork: true, bonus: Math.round(150 * cpMul) });
      const variant = chosen >= 0 ? chosen : 0;
      const taken = !!plan.taken[fi];
      const br = getTemplate(stageIdx, 'B', fi, variant, taken ? 1 : 0);
      const brStart = append(br, view, fi + 1);
      meta.ramps.push({ z: (brStart + br.rampAt) * SEG_LEN, sec: fi, kind: br.shortcutKind, rampSide: br.rampSide });
      meta.cps.push({ z: (brStart + br.midCp) * SEG_LEN, fork: false, bonus: Math.round(85 * cpMul) });
    }
    append(getTemplate(stageIdx, 'C'), finishView, nForks + 1);
    const f = getTemplate(stageIdx, 'F');
    const fStart = append(f, finishView, nForks + 1);
    const finishZ = (fStart + f.finishSeg) * SEG_LEN + 140;
    for (let i = 0; i < out.length; i++) {
      const s = out[i];
      s.index = i; s.p1.world.z = i * SEG_LEN; s.p2.world.z = (i + 1) * SEG_LEN;
    }
    meta.cps.sort((a, b) => a.z - b.z);
    return { segs: out, meta: meta, finishZ: finishZ };
  }

  // Swap the stage geometry to match the current plan, keeping checkpoint
  // progress and pointing forkZ / interZ at the next fork that is still open.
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
    if (v !== G.sky.cur) { G.sky.prev = G.sky.cur; G.sky.cur = v; G.sky.t = 0; }
    if (G.sky.t < 1) G.sky.t = Math.min(1, G.sky.t + dt / SKY_FADE);
    // Time travel: every section has its own era. When the car enters a new
    // section and its era is still open, the game picks it from the last
    // section (decideEra) and the whole world cross-fades to it.
    if (G.state === 'playing' || G.state === 'attract' || G.state === 'track') {
      const sec = (seg && seg.sec) || 0;
      if (sec !== G.secIdx) {
        G.secIdx = sec;
        if (G.eras[sec] == null) {
          G.eras[sec] = decideEra(sec);
          if (G.state === 'playing') announceEra(G.eras[sec]);
        }
        setEra(G.eras[sec]);
        resetSectionFlux();
      }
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

  // Settings and unlocked practice stages are saved in localStorage.
  const SETTINGS = Object.assign({}, OPT_DEFAULTS);
  let unlockedStages = [0];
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
        if (list.indexOf(0) < 0) list.push(0);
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
    worlds: null, worldsKey: '', era: { cur: 'present', prev: 'present', t: 1 }, eras: ['present'], secIdx: 0,
    secFlux: 50, secCrash: 0, secNear: 0, fluxCrashRef: 0, fluxNearRef: 0, eraFlash: 0,
    preview: { stage: 0, era: 'present', sec: 0 }, attr: null, selLockT: 0, practiceWorld: null,
    position: 0, playerX: 0, speed: 0, time: START_TIME, score: 0,
    timeElapsed: 0, goT: 0, lastWarnSec: -1,
    turboCharge: 0, turboActive: false, turboFlash: 0,
    crash: 0, crashMax: 0.9, spinDir: 1, grace: 0,
    jumpH: 0, jumpVy: 0, jumpActive: false, lastRampId: -1,
    fadeT: 0, forkZ: 1e9, interZ: 1e9, finishZ: 1e9,
    plan: null, routeMeta: null, oncomingCut: false, continues: 0, gearLow: false, weather: 'clear',
    sky: { prev: 0, cur: 0, t: 1 },
    starts: 0, endingT: 0, endingStarted: false, newRecord: false,
    glide: null,
    bgOffset: 0, shake: 0, steerVis: 0, offRoad: false, camHy: 0, camRoll: 0,
    cars: [], particles: [], msg: null,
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
    const kerb = !!spec && lane >= spec.total - 2, inner = !!spec && !kerb && lane < spec.onc + 2;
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
    const o = laneStart();
    let b = o + Math.floor(r() * (spec.total - o - 1));
    return b >= a ? b + 1 : b;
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

  // A lane with a cone closure is blocked for traffic and rivals.
  function laneBlocked(lane, z) {
    for (let i = 0; i < G.zones.length; i++) {
      const zn = G.zones[i];
      if (zn.type === 'cones' && zn.lane === lane && z > zn.z0 - 3600 && z < zn.z1 + 400) return true;
    }
    return false;
  }

  function placeCar(z, lane, dir, kind) {
    const spec = stageSpec();
    if (lane < 0 || lane > spec.total - 1) return;
    if (z < 1000 || z > Math.min(G.finishZ - 4600, G.interZ - 10000)) return;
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
      // Oncoming cruiser in the left lanes, then a patrol pair on our side.
      const leftLane = r() < 0.5 ? 0 : 1;
      const a = spec.onc + Math.floor(r() * (spec.total - spec.onc)), b = otherOurLane(a, spec, r);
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
    const lc = spec.total, onc = spec.onc;
    const progress = clamp((z - 8000) / Math.max(1, G.finishZ - 16000), 0, 1);
    const tr = G.stage.traffic || { density: 1 };
    const density = (tr.density || 1) * DIFFS[G.difficulty].density;
    let span = 0, rest = 4600;
    const mixLane = () => Math.floor(r() * lc);
    const otherLane = a => { const b = Math.floor(r() * (lc - 1)); return b >= a ? b + 1 : b; };
    // Freeway lane roles: slow trucks and buses keep to the kerb lanes (the two
    // right-hand lanes); fast cars keep to the inner lanes near the median.
    const kerbLane = () => { const a = lc - 1, b = Math.max(onc, lc - 2); return r() < 0.55 ? a : b; };
    const otherInner = a => { for (let k = 0; k < 2; k++) { const l = onc + k; if (l !== a && l < lc - 2) return l; } return onc; };
    if (trafficWaves === 2 || (trafficWaves > 2 && r() < 0.11)) {
      // Every stage sends a police patrol early, and more patrols follow.
      rest = spawnPoliceWave(z, twoWay, r, mixLane, otherLane) * (1.12 - progress * 0.24) * TRAFFIC_SPACING;
      trafficCursor = z + rest;
      trafficWaves++;
      return;
    }
    if (twoWay) {
      // Lanes 0 and 1 carry oncoming traffic. The lanes from 2 up are the player's side.
      const leftLane = () => (r() < 0.5 ? 0 : 1);
      const rightLane = () => onc + Math.floor(r() * (lc - onc));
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
        placeCar(z, 0, -1, null);
        placeCar(z + d, 1, -1, null);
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
        placeCar(z, 0, -1, 'fast');
        placeCar(z + d1, 1, -1, 'fast');
        placeCar(z + d2, 0, -1, null);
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
        placeCar(z + o, b, 1, r() < 0.4 && b >= lc - 2 ? 'slow' : null);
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
          if (k < 3) placeCar(z + k * 420, l, 1, l >= lc - 2 ? 'slow' : l < onc + 2 ? 'fast' : null);
          k++;
        }
        span = 840;
        rest = 3500 + r() * 1400;
      } else if (pick < 0.96) {
        // Wide wall with one clear gap lane.
        const gapLane = mixLane();
        for (let l = 0; l < lc; l++) {
          if (l === gapLane) continue;
          placeCar(z + (l % 2) * 140, l, 1, l >= lc - 2 ? 'slow' : (l < onc + 2 && r() < 0.5) ? 'fast' : null);
        }
        span = 140;
        rest = 3900 + r() * 1500;
      } else {
        // Corridor: outside lanes first, inside lanes after.
        const o = 2600 + r() * 700;
        placeCar(z, onc, 1, 'fast'); placeCar(z, lc - 1, 1, 'slow');
        for (let l = 1; l < lc - 1; l++) placeCar(z + o, l, 1, l >= lc - 2 ? 'slow' : null);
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
    arr.push({ key: key, offset: xWorld / spec.half, worldW: worldW * ROAD_KEEP });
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
    for (let l = spec.onc; l < spec.total; l++) ourLanes.push(l);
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
    // SKYWAY 19 at night: oil slicks and wet patches.
    if (rule === 'night') {
      for (let i = 0; i < 4; i++) place('oil', 10);
      for (let i = 0; i < 3; i++) place('water', 12);
    }
    if (G.practice == null) {
      const chance = DIFFS[G.difficulty].chase + (def.rule === 'storm' ? 0.15 : 0);
      if (r() < chance) G.chasePlan = 0.24 + r() * 0.20;
    }
  }

  function initRivals() {
    const spec = stageSpec();
    const diff = DIFFS[G.difficulty];
    const our = [];
    for (let l = spec.onc; l < spec.total; l++) our.push(l);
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
    for (let l = laneStart(); l < spec.total; l++) {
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
        for (let l = laneStart(); l < spec.total; l++) {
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
      if (oncomingNow()) rv.x = Math.max(rv.x, spec.divider + 0.12);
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
    G.eraFlash = 0; resetSectionFlux();
    rollWeather(def);
    G.plan = { choices: def.forks.map(() => -1), taken: def.forks.map(() => false) };
    G.oncomingCut = false;
    G.position = 0; G.playerX = def.startX || 0; G.startX = def.startX || 0; G.bgOffset = 0; G.fadeT = 0;
    G.sky.prev = 0; G.sky.cur = 0; G.sky.t = 1;
    G.jumpActive = false; G.jumpH = 0; G.jumpVy = 0; G.lastRampId = -1;
    G.crash = 0; G.grace = 0; G.steerVis = 0; G.shake = 0; G.offRoad = false; G.camHy = 0; G.camRoll = 0; G.glide = null; G.accelFx = 0;
    G.turboCharge = 0; G.turboActive = false; G.particles = []; G.dustT = 0; G.lastWarnSec = -1;
    G.cars = []; G.route = null; G.siren = 0;
    G.msg = null; G.bustMsg = false;
    G.rivals = []; G.racers = 1; G.place = 1; G.prevPlace = 1; G.finishOrder = 0;
    G.chase = null; G.chasePlan = 0; G.chaseDone = false;
    G.zones = []; G.zoneMap = null;
    G.onOil = false; G.inWater = false; G.slideX = 0; G.sprayT = 0; G.nearMissCd = 0; G.placeMsgCd = 0;
    G.checkpoints = []; G.pickups = []; G.pickupMap = null;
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
    G.state = 'intro'; G.introT = 0;
  }
  // ---------------- time travel worlds ----------------
  // World assets of a stage for one era, built on demand and cached.
  function eraAssets(era, stageDef) {
    const def = stageDef || G.stage || STAGE_DEFS[0];
    const key = (def.world && def.world.art) || 'tokyo';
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
    G.era.cur = p.era; G.era.prev = p.era; G.era.t = 1; G.sky.prev = 0; G.sky.cur = 0; G.sky.t = 1;
    G.assets = eraAssets(p.era);
    G.camHy = 0; G.camRoll = 0;
    G.speed = 4300; G.timeElapsed = 0; G.goT = 0; G.time = DIFFS[G.difficulty].time; G.score = 0; G.menuRow = 0;
  }
  // ---------------- time travel rules ----------------
  // Time flux tracks clean speed in the current section. Fast, clean driving
  // fills it; low speed and off-road drain it. Near misses add a kick.
  // When the car enters a new section the game reads the flux and the incidents
  // of the last section and picks that section's era:
  //   crash or low flux  -> BAD FUTURE
  //   high flux          -> GOOD FUTURE
  //   otherwise          -> PAST or PRESENT (picked by the run seed)
  function decideEra(sec) {
    const f = G.secFlux + G.secNear * 6;
    if (G.secCrash > 0 || f < 32) return 'bad';
    if (f >= 64) return 'good';
    const r = rng((G.runSeed || 1) * 977 + G.stageIndex * 131 + sec * 53 + 19)();
    return r < 0.62 ? 'past' : 'present';
  }
  function resetSectionFlux() {
    G.secFlux = 50; G.secCrash = 0; G.secNear = 0;
    G.fluxCrashRef = G.runStats.crashes; G.fluxNearRef = G.runStats.nearMisses;
  }
  function setEra(id) {
    if (G.era.cur === id) return;
    G.era.prev = G.era.cur; G.era.cur = id; G.era.t = 0;
    G.assets = eraAssets(id);
  }
  function announceEra(id) {
    const e = eraInfo(id);
    flashMessage('TIME TRAVEL  -  ' + e.name, e.col, 1.7, 2, 44);
    G.eraFlash = 0.7;
    if (audio.ctx) audio.sfxTurbo();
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
      // After the first fork the oncoming lanes belong to the player, as in a race.
      G.oncomingCut = !!G.stage.oncoming;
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
    G.state = 'attract'; G.attr = { lane: 0, think: 0 };
    G.speed = MAX_SPEED * 0.74; G.goT = 10; G.time = 99; G.score = 0; G.stageT = 0; G.camHy = 0; G.camRoll = 0;
    G.secFlux = 40 + Math.random() * 44;
    G.fluxCrashRef = 0; G.fluxNearRef = 0;
    const spec = stageSpec();
    G.attr.lane = clamp(Math.floor((G.playerX + spec.half) / spec.laneW), laneStart(), spec.total - 1);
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
    const l0 = laneStart(), l1 = spec.total - 1, lw = spec.laneW;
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
    const tx = guard != null ? guard : laneCenterX(spec, at.lane);
    const dx = tx - G.playerX;
    const steer = Math.abs(dx) < 0.03 ? 0 : (dx > 0 ? 1 : -1);
    const laneT = laneTime(at.lane);
    const guardBrake = guard != null && gT < 0.3 && Math.abs(dx) > 0.45;
    const brake = guardBrake || (laneT < 1.1 && Math.abs(dx) < 0.2 && G.speed > MAX_SPEED * 0.3);
    // Lift off the gas when the lane ahead is closing up, so the car meets
    // traffic at a calm speed instead of charging every gap at top speed.
    const ease = laneT < 2.2 && Math.abs(dx) < 0.3 && guard == null;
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
    at.lane = clamp(Math.floor((G.playerX + spec.half) / spec.laneW), laneStart(), spec.total - 1);
  }
  // End the boot intro at once and start the attract demo. sfx adds the menu
  // blip when the player skipped it.
  function endIntro(sfx) {
    if (G.state !== 'intro') return;
    clearKeys();
    G.introT = 0;
    startAttract(false);
    if (sfx) { audio.ensure(); audio.sfxPass(); }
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
  function openCarSelect() {
    audio.ensure();
    audio.sfxPass();
    clearKeys();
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
    if (sec <= 0) {
      const z0 = 3000;
      const end = f.length ? f[0].goreZ - 34 * SEG_LEN : G.finishZ - 120 * SEG_LEN;
      return { z0: z0, z1: Math.max(z0 + 50 * SEG_LEN, Math.min(end, z0 + 105 * SEG_LEN)) };
    }
    if (sec >= n - 1) return { z0: Math.max(2000, G.finishZ - 112 * SEG_LEN), z1: G.finishZ - 4 * SEG_LEN };
    const g = f[sec - 1].goreZ;
    return { z0: Math.max(2000, g - 80 * SEG_LEN), z1: g + 92 * SEG_LEN };
  }
  // Lane for the preview car: near the middle of the player's side, clear of
  // fork gores over the window and clear of hazard patches.
  function practiceLane(z0, z1) {
    const spec = stageSpec(), l0 = laneStart(), l1 = spec.total - 1, mid = (l0 + l1) / 2;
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
    // Preview the right-hand (or middle) branch at every fork; on the two-way
    // stages the oncoming lanes become player lanes after the first fork.
    G.plan.choices = def.forks.map(() => 1);
    G.oncomingCut = !!def.oncoming && p.sec >= 1;
    rebuildRoute();
    initZones();
    G.eras = [p.era]; G.secIdx = p.sec;
    G.era.cur = p.era; G.era.prev = p.era; G.era.t = 1; G.assets = eraAssets(p.era, def);
    const w = practiceWindow(), spec = stageSpec();
    G.practiceWorld = { z0: w.z0, z1: w.z1, lane: practiceLane(w.z0, w.z1) };
    G.speed = 4600; G.position = Math.max(0, Math.round(w.z0 - PLAYER_Z)); G.bgOffset = 0;
    G.playerX = laneCenterX(spec, G.practiceWorld.lane); G.steerVis = 0;
    G.camHy = 0; G.camRoll = 0; G.turboCharge = 0; G.turboActive = false; G.crash = 0; G.grace = 0;
    const sg = findSegment(G.position + PLAYER_Z);
    G.sky.prev = G.sky.cur = (sg && sg.view) || 0; G.sky.t = 1;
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
    G.playerX = laneCenterX(spec, pv.lane) + Math.sin(G.timeElapsed * 0.5) * 0.09;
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
    if (G.menuRow === 0) startGame();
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
    else if (G.state === 'carselect') { audio.ensure(); audio.sfxPass(); G.state = 'title'; }
    else if (G.state === 'practice') practiceConfirm();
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
    else if (G.state === 'carselect' || G.state === 'options') { audio.ensure(); audio.sfxPass(); G.state = 'title'; }
    else if (G.state === 'practice') practiceLeave();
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
    G.speed = MAX_SPEED * 0.3; G.turboActive = false; G.turboCharge = 0; G.gearLow = true;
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
      if (y < 198) { G.menuRow = 0; startGame(); return; }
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
    else startGame();
  }
  // STAGE SELECT layout (shared by the draw and the tap zones): left list
  // rows start at y 31, pitch 13; preview pane x 122..314, y 31..137 (16:9 live
  // world view); era chips y 139..150, x 122 + k*48; segment nodes y 152..178;
  // console 180+.
  const PS_LIST_Y = 31, PS_ROW_H = 13, PS_PANE_X = 122, PS_PANE_Y = 31, PS_PANE_W = 192, PS_PANE_H = 106;
  const PS_ERA_Y = 139, PS_ERA_H = 11, PS_SEG_Y = 152, PS_SEG_H = 26, PS_NODE_GAP = 3;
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
    if (x < PS_PANE_X - 2) {
      if (y < PS_LIST_Y || y >= PS_LIST_Y + STAGE_DEFS.length * PS_ROW_H) return;
      const i = clamp(Math.floor((y - PS_LIST_Y) / PS_ROW_H), 0, STAGE_DEFS.length - 1);
      if (i === G.pracRow) practiceConfirm(); else { G.pracRow = i; G.preview.stage = i; G.preview.sec = clamp(G.preview.sec, 0, sectionCount(STAGE_DEFS[i]) - 1); G.selLockT = 0; syncPracticeWorld(); audio.ensure(); audio.sfxPass(); }
      return;
    }
    if (y >= 180) { if (x < PS_PANE_X + PS_PANE_W / 2) practiceConfirm(); else practiceLeave(); return; }
    if (y >= PS_ERA_Y && y < PS_ERA_Y + PS_ERA_H) {
      const k = Math.floor((x - PS_PANE_X) / 48);
      if (k >= 0 && k < ERAS.length) { G.preview.era = ERAS[k].id; syncPracticeWorld(); audio.ensure(); audio.sfxPass(); }
      return;
    }
    if (y >= PS_SEG_Y && y < PS_SEG_Y + PS_SEG_H) {
      const n = sectionCount(STAGE_DEFS[clamp(G.pracRow, 0, STAGE_DEFS.length - 1)]), rs = segNodeRects(n);
      for (let k = 0; k < n; k++) {
        if (x >= rs[k].x && x < rs[k].x + rs[k].w + (k < n - 1 ? PS_NODE_GAP : 0)) { G.preview.sec = k; break; }
      }
      audio.ensure(); audio.sfxPass();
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
        G.state = 'title'; audio.ensure(); audio.sfxPass();
      }
      return;
    }
    if (x < 90) cycleCar(-1);
    else if (x > 230) cycleCar(1);
    else { G.state = 'title'; audio.ensure(); audio.sfxPass(); }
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
  // Stage picker entry: main stages run as time-attack practice, bonus stages
  // run as full bonus races.
  function startFromPicker(i) {
    if (STAGE_DEFS[i] && STAGE_DEFS[i].bonus) startBonus(i);
    else startPractice(i);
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
    if (G.gearLow) G.turboActive = false;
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
    const menu = G.state === 'title' || G.state === 'carselect' || G.state === 'route' || G.state === 'practice' || G.state === 'options';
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

  // Brief crash: a crash costs the player a moment of speed and control, then
  // the car recovers (and the manual gearbox returns to LOW).
  function triggerCrash(kind, other) {
    if (G.state === 'attract') return;   // demo runs never take a crash
    if (G.crash > 0) return;
    if (SETTINGS.gearbox === 1) G.gearLow = true;
    const dir = G.playerX >= other.offset ? 1 : -1;
    G.crash = G.crashMax = DIFFS[G.difficulty].crash; G.spinDir = dir;
    G.speed = Math.max(MAX_SPEED * 0.1, G.speed * 0.24);
    G.turboActive = false; G.turboCharge = 0; G.slideX = 0;
    G.shake = 1;
    G.runStats.crashes++;
    if (kind === 'CAR') {
      G.playerX = clamp(G.playerX + dir * 0.22, -2, 2);
      other.kick -= dir * 0.18;
      if (other.rz != null) { other.rz += 220; other.x = clamp(other.x + dir * 0.1, -2, 2); } else other.z += 220;
      other.passed = true;
    } else {
      G.playerX = clamp(G.playerX - dir * 0.33, -2, 2);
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
    // Rivals are racers, not roadblocks: they move over for the player (see
    // updateRivals) and never crash the player's car.
  }

  function collideSprites(playerSeg) {
    const spec = stageSpec();
    if (Math.abs(G.playerX) <= spec.half + 0.02) return;
    for (const s of playerSeg.sprites) {
      if (s.collide && Math.abs(G.playerX - s.offset * spec.half) < (s.hitW || 0.1) * spec.half) {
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
        if (G.stage.oncoming) ox = Math.max(ox, ospec.divider + 0.2);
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
            const opts = car.lane > specO.onc ? [car.lane - 1, car.lane + 1] : [car.lane + 1];
            for (const l of opts) {
              if (l < specO.onc || l >= specO.total) continue;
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
        } else if (car.keepRight && car.lane < specA.total - 1 && car.keepCd <= 0 && !car.yielding && car.passT <= 0) {
          const l = car.lane + 1, lx = laneCenterX(specA, l);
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
          const cur = car.lane;
          const opts = dxY < 0 ? [cur + 1, cur - 1, cur + 2, cur - 2] : [cur - 1, cur + 1, cur - 2, cur + 2];
          let best = -1;
          for (const l of opts) {
            if (l < specY.onc || l >= specY.total) continue;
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
            const pdz = car.z - absZ;
            const opts = [car.lane + 1, car.lane - 1, car.lane + 2, car.lane - 2];
            for (let oi = 0; oi < opts.length; oi++) {
              const l = opts[oi];
              if (l < spec.onc || l >= spec.total || laneBlocked(l, car.z) || laneBlocked(l, car.z + reach)) continue;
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
    G.turboActive = false; G.turboCharge = 0; G.shake = 1; G.slideX = 0;
    G.runStats.crashes++;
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
    if (surf.median && Math.abs(x - spec.divider) < 0.086) return { x: spec.divider, hw: 0.086, median: true };
    return null;
  }

  // Surface hazards under the player: ice patches, flood sheets, cone lines.
  function triggerZoneCrash(zn) {
    if (G.state === 'attract') return;   // demo runs never take a crash
    if (G.crash > 0) return;
    const spec = stageSpec();
    const c = laneCenterX(spec, zn.lane);
    const dir = G.playerX >= c ? 1 : -1;
    const push = spec.laneW * 0.5 + 0.24;
    // Throw the car into the next lane, but keep it on our side of the road and
    // on the asphalt: never into oncoming lanes, the median or the roadside.
    const lo = oncomingNow() ? spec.divider + 0.3 : -spec.half + 0.2;
    const hi = spec.half - 0.2;
    let px = c + dir * push;
    if (px < lo || px > hi) px = clamp(c - dir * push, lo, hi);
    G.crash = G.crashMax = Math.max(0.6, DIFFS[G.difficulty].crash - 0.1); G.spinDir = dir;
    G.speed = Math.max(MAX_SPEED * 0.12, G.speed * 0.3);
    G.turboActive = false; G.turboCharge = 0; G.shake = 1; G.slideX = 0;
    G.playerX = px;
    G.runStats.crashes++;
    spawnSparks(W / 2, 152, 20);
    audio.sfxCrash();
    flashMessage('CONES!', '#ffb04a', 0.95, 2, 64);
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
        G.turboCharge = 1; G.turboActive = true; G.score += 150;
        flashMessage('TURBO!', '#8fd8ff', 0.9, 2, 64); audio.sfxTurbo();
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
        if (absZ < zn.z0 || absZ > zn.z1) continue;
        if (Math.abs(G.playerX - laneCenterX(spec, zn.lane)) < spec.laneW * 0.5 + 0.02) { triggerZoneCrash(zn); break; }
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
    stageMusicStart();
    audio.sfxStart();
  }

  function triggerStageFinish() {
    const def = G.stage;
    const routePlan = { stage: G.stageIndex, choices: G.plan.choices.slice(), taken: G.plan.taken.slice() };
    // Only this stage's picks (stage name and fork names) for the clear sheet.
    const stageRoute = G.routeLog.slice(Math.max(0, G.routeLog.lastIndexOf(def.name)));
    G.jumpActive = false; G.jumpH = 0; G.jumpVy = 0; G.crash = 0; G.grace = 0;
    G.turboActive = false; G.turboCharge = 0; G.msg = null; G.siren = 0; G.chase = null; G.bustMsg = false;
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
    G.turboActive = false; G.turboCharge = 0; G.crash = 0; G.msg = null; G.bustMsg = false;
    recordBest();
    G.speed = Math.min(G.speed, MAX_SPEED * 0.45);
    audio.stopMusic(); audio.sfxGameOver();
  }

  // ---------------- update ----------------
  function update(dt) {
    if (G.state === 'paused') return;
    G.frame++;
    G.timeElapsed += dt;
    // The menus (title, car select, practice list, options) keep the title
    // theme playing once the audio context is running.
    if ((G.state === 'title' || G.state === 'carselect' || G.state === 'practice' || G.state === 'options') && audio.ctx && !audio.musicPlaying && !SETTINGS.muted) audio.startMusic(0);
    if (G.state === 'practice') {
      if (G.selLockT > 0) G.selLockT = Math.max(0, G.selLockT - dt);
      updatePracticeWorld(dt);
      return;
    }
    if (G.state === 'options') { if (G.selLockT > 0) G.selLockT = Math.max(0, G.selLockT - dt); return; }
    if (G.state === 'intro') { G.introT += dt; if (G.introT >= INTRO_DUR) endIntro(false); return; }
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
    const off = Math.abs(G.playerX) > spec.half;
    G.offRoad = off && G.crash <= 0;
    if (off && G.speed > OFFROAD_LIMIT) G.speed += OFFROAD_DECEL * dt;
    if (G.inWater && !G.jumpActive && G.speed > MAX_SPEED * 0.3) G.speed -= MAX_SPEED * 0.14 * dt;
    if (G.speed > top) G.speed += (top - G.speed) * Math.min(1, dt * 5);
    G.speed = clamp(G.speed, 0, BOOST_MAX);
    // Throttle feel for the film pass: +1 at full gas, up to 1.5 in turbo.
    G.accelFx += (clamp((G.speed - spd0) / (ACCEL * dt), -1, 1.5) - G.accelFx) * Math.min(1, dt * 6);
    { const kmh = speedKmh(); if (kmh > G.runStats.topSpeed) G.runStats.topSpeed = kmh; }

    const LIMIT = spec.half + 1.0;
    if (G.playerX < -LIMIT) { G.playerX = -LIMIT; if (G.speed > OFFROAD_LIMIT) G.speed += OFFROAD_DECEL * dt; }
    if (G.playerX > LIMIT) { G.playerX = LIMIT; if (G.speed > OFFROAD_LIMIT) G.speed += OFFROAD_DECEL * dt; }
    const onRoad = Math.abs(G.playerX) <= spec.half;

    // Turbo meter: hold top speed on the road to fill, then the rocket fires by itself.
    if (G.crash <= 0) {
      if (G.turboActive) {
        let drain = dt / TURBO_TIME;
        if (off) drain = dt / 1.6; else if (brake) drain = dt / 1.1;
        G.turboCharge -= drain;
        if (G.turboCharge <= 0 || off || brake) { G.turboCharge = 0; G.turboActive = false; }
      } else {
        if (!off && gas && !lowGear && G.speed >= MAX_SPEED * 0.94 && !attract) {
          G.turboCharge = Math.min(1, G.turboCharge + dt / TURBO_CHARGE_TIME);
          if (G.turboCharge >= 1) {
            G.turboActive = true;
            audio.sfxTurbo();
            flashMessage('TURBO BOOST!', '#ffe08a', 1.0, 2, 62);
            G.shake = Math.max(G.shake, 0.35);
          }
        } else if (off || brake || G.speed < MAX_SPEED * 0.55) {
          G.turboCharge = Math.max(0, G.turboCharge - dt * 0.5);
        } else if (G.speed < MAX_SPEED * 0.88) {
          G.turboCharge = Math.max(0, G.turboCharge - dt * 0.1);
        }
      }
    } else {
      G.turboActive = false;
      G.turboCharge = Math.max(0, G.turboCharge - dt * 2.2);
    }

    // Time flux (see decideEra): clean fast driving fills it, crashes and
    // off-road drain it. Crashes and near misses are counted per section.
    if (G.crash > 0 || G.offRoad) G.secFlux -= 10 * dt;
    else if (G.speed > MAX_SPEED * 0.62) G.secFlux += 7 * dt;
    G.secFlux = clamp(G.secFlux, 0, 100);
    if (G.runStats.crashes !== G.fluxCrashRef) { G.secCrash += G.runStats.crashes - G.fluxCrashRef; G.fluxCrashRef = G.runStats.crashes; }
    if (G.runStats.nearMisses !== G.fluxNearRef) { G.secNear += G.runStats.nearMisses - G.fluxNearRef; G.fluxNearRef = G.runStats.nearMisses; }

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

    // Fork prompt and latch. The prompt appears 46 segments before the gore
    // nose and follows the corridor the car is in. At the nose the choice is
    // latched: the route ahead is rebuilt from that branch, the branch name is
    // logged, and on two-way stages the oncoming lanes become player lanes for
    // the rest of the stage.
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
          if (G.stage.oncoming && !G.oncomingCut) G.oncomingCut = true;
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
      if (hit) triggerWallCrash(hit.median ? 'MEDIAN CRASH!' : 'CRASH!', hit.x, hit.hw, hit.median);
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

  // Raised freeway median barrier. style 1 = concrete Jersey wall, style 2 = steel W-beam guard rail.
  // Low profile (about a tenth of the road half-width, like a real Jersey
  // barrier): the tall wall used to rise above the horizon line and hid the
  // whole oncoming carriageway on two-way stages, so the far side of the road
  // is now in clear view over the top of the rail.
  // cap = 1 marks the first segment of a run: amber and dark hazard paint on the wall face.
  function drawRail(cx1, y1, w1, cx2, y2, w2, style, idx, cap) {
    const parity = idx % 2 === 0;
    const hw1 = Math.max(1, w1 * 0.06), hw2 = Math.max(1, w2 * 0.06);
    const h1 = w1 * 0.105, h2 = w2 * 0.105;
    const bx1 = cx1 + hw1, bx2 = cx2 + hw2;     // the side of the wall that faces the player's lanes
    // horizontal band on that side face: f = 0 at the road .. 1 at the top of the wall
    const band = (f0, f1, col) => poly(ctx, bx1, y1 - h1 * f0, bx1, y1 - h1 * f1, bx2, y2 - h2 * f1, bx2, y2 - h2 * f0, col);
    // bright top cap running back along the road
    const capTop = col => poly(ctx, cx1 - hw1 * 1.1, y1 - h1, cx1 + hw1 * 1.3, y1 - h1, cx2 + hw2 * 1.3, y2 - h2, cx2 - hw2 * 1.1, y2 - h2, col);
    // dark shadow line at the foot of the barrier
    poly(ctx, cx1 - hw1 * 1.3, y1, cx1 + hw1 * 1.5, y1, cx2 + hw2 * 1.5, y2, cx2 - hw2 * 1.3, y2, '#20262e');
    if (style === 1) {
      capTop('#fbf6e6');
      band(0, 1, parity ? '#cdc6b2' : '#c1baa6');
      band(0, 0.16, '#8d8775');
      band(0.16, 0.58, parity ? '#d0c9b5' : '#c3bca8');
      band(0.58, 0.84, parity ? '#ece6d2' : '#e0dac5');
      band(0.84, 1, '#fbf6e6');
      if (cap) { band(0.28, 0.44, '#f2c14e'); band(0.44, 0.6, '#22282e'); band(0.6, 0.76, '#f2c14e'); }
      if (idx % 4 === 3) {
        const jw = Math.max(1, w2 * 0.014);
        ctx.fillStyle = '#857f6e';
        ctx.fillRect(Math.round(cx2 + hw2 - jw), Math.round(y2 - h2), jw * 2 + 1, Math.round(h2) + 1);
      }
    } else {
      // steel W-beam guard rail: raised rail band on posts with open space below
      band(0.46, 1, parity ? '#cfd8de' : '#b8c4cc');
      band(0.46, 0.62, '#808d99');
      band(0.8, 0.93, parity ? '#eef4f6' : '#dfe7eb');
      band(0.93, 1, '#6f7c88');
      capTop('#f8fbfc');
      if (cap) band(0.5, 0.82, '#f2c14e');
      if (parity) {
        const pw = Math.max(1, w1 * 0.03);
        poly(ctx, bx1 - pw, y1, bx1 + pw, y1, bx1 + pw, y1 - h1 * 0.56, bx1 - pw, y1 - h1 * 0.56, '#4d5862');
      }
    }
  }

  // Tunnel ceiling: a dark roof spanning the inner wall tops of one tunnel
  // segment, with a lighter centre panel, concrete ribs and strip lights. It is
  // drawn for every tunnel segment, including near ones whose road band is
  // below the screen, so the roof always closes over the top of the view.
  function drawTunnelCeiling(seg, parity) {
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const x1 = p1.x, y1 = p1.y, w1 = p1.w, x2 = p2.x, y2 = p2.y, w2 = p2.w;
    const bw1 = Math.max(1, w1 * 0.06), bw2 = Math.max(1, w2 * 0.06), bh1 = w1 * 0.3, bh2 = w2 * 0.3;
    const lx1 = x1 - w1 + bw1, rx1 = x1 + w1 - bw1, lx2 = x2 - w2 + bw2, rx2 = x2 + w2 - bw2;
    const t1 = y1 - bh1, t2 = y2 - bh2;
    const m1 = (lx1 + rx1) / 2, m2 = (lx2 + rx2) / 2, hw1 = (rx1 - lx1) / 2, hw2 = (rx2 - lx2) / 2;
    const ceil = (f0, f1, wFrac, col) => {
      const cxa = lerp(m1, m2, f0), cya = lerp(t1, t2, f0), ha = lerp(hw1, hw2, f0) * wFrac;
      const cxb = lerp(m1, m2, f1), cyb = lerp(t1, t2, f1), hb = lerp(hw1, hw2, f1) * wFrac;
      poly(ctx, cxa - ha, cya, cxa + ha, cya, cxb + hb, cyb, cxb - hb, cyb, col);
    };
    ceil(0, 1, 1, parity ? '#1b1f2a' : '#151923');
    ceil(0, 1, 0.5, parity ? '#222736' : '#1b2030');
    if (seg.index % 6 < 2) ceil(0, 0.14, 0.84, '#3a4257');
    if (seg.index % 8 < 2) { ceil(0.18, 0.44, 0.5, '#4a3f2a'); ceil(0.24, 0.38, 0.34, '#ffe8b0'); }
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
    if (G.stage.coast && !seg.sky && !seg.bridge && !seg.tunnel) drawCoastSide(seg, parity, x1, y1, w1, x2, y2, w2, r1, r2);
    poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, rumL);
    poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, rumL);
    poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, roadDither ? dither(roadA, roadB) : roadA);
    const dash = (seg.index % 4) < 2;
    // Skyway parapets: low raised walls on both sides of the high deck.
    if (seg.sky) {
      const bw1 = Math.max(1, w1 * 0.05), bw2 = Math.max(1, w2 * 0.05), bh1 = w1 * 0.12, bh2 = w2 * 0.12;
      for (const s of [-1, 1]) {
        const ex1 = x1 + s * w1, ex2 = x2 + s * w2;
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex2 + bw2, y2 - bh2, ex2 - bw2, y2 - bh2, '#f2f5f6');
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex1 + bw1, y1, ex1 - bw1, y1, parity ? '#b9c4cc' : '#a3b0ba');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.5, ex1 + bw1, y1 - bh1 * 0.5, ex1 + bw1, y1, ex1 - bw1, y1, '#8795a1');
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
      const bw1 = Math.max(1, w1 * 0.06), bw2 = Math.max(1, w2 * 0.06), bh1 = w1 * 0.3, bh2 = w2 * 0.3;
      for (const s of [-1, 1]) {
        const ex1 = x1 + s * w1, ex2 = x2 + s * w2;
        // wall cap, road-facing panel with a yellow safety stripe, kerb plinth
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex2 + bw2, y2 - bh2, ex2 - bw2, y2 - bh2, parity ? '#6a7280' : '#5a6270');
        poly(ctx, ex1 - bw1, y1 - bh1, ex1 + bw1, y1 - bh1, ex1 + bw1, y1, ex1 - bw1, y1, parity ? '#434b59' : '#353c49');
        poly(ctx, ex1 - bw1, y1 - bh1 * 0.66, ex1 + bw1, y1 - bh1 * 0.66, ex1 + bw1, y1 - bh1 * 0.6, ex1 - bw1, y1 - bh1 * 0.6, '#e8b84a');
        poly(ctx, ex1 - s * bw1 * 0.9, y1 - bh1 * 0.12, ex1 + s * bw1 * 0.1, y1 - bh1 * 0.12, ex2 + s * bw2 * 0.1, y2 - bh2 * 0.12, ex2 - s * bw2 * 0.9, y2 - bh2 * 0.12, parity ? '#8a92a0' : '#7a8290');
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
    // Convergence zone: grey merging wedges taper into the shared road from both shoulders.
    if (seg.conv > 0) {
      const rampCol = parity ? '#454e5a' : '#3a434f';
      for (const s of [-1, 1]) {
        const o1 = 0.42 * seg.conv;
        poly(ctx, x1 + s * w1, y1, x1 + s * w1 * (1 + o1), y1, x2 + s * w2, y2, x2 + s * w2, y2, rampCol);
        const elw1 = Math.max(1, w1 / 44), elw2 = Math.max(1, w2 / 44);
        poly(ctx, x1 + s * w1 * (1 + o1) - elw1, y1, x1 + s * w1 * (1 + o1) + elw1, y1, x2 + s * w2 + elw2, y2, x2 + s * w2 - elw2, y2, '#f4eedc');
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
        // dashed lane line down the exit ramp
        if (dash && f1 > 0.1) {
          const dlw1 = Math.max(1, w1 / 56), dlw2 = Math.max(1, w2 / 56);
          const rx1 = x1 + s * w1 * (1 + 0.35 * f1), rx2 = x2 + s * w2 * (1 + 0.35 * f2);
          poly(ctx, rx1 - dlw1, y1, rx1 + dlw1, y1, rx2 + dlw2, y2, rx2 - dlw2, y2, '#f2ecd8');
        }
        // solid white edge line of the exit ramp and a concrete wall on its outer side
        const elw1 = Math.max(1, w1 / 40), elw2 = Math.max(1, w2 / 40);
        poly(ctx, bx1 - elw1, y1, bx1 + elw1, y1, bx2 + elw2, y2, bx2 - elw2, y2, '#f4eedc');
        const bw1 = Math.max(1, w1 * 0.032), bw2 = Math.max(1, w2 * 0.032), bh1 = w1 * 0.085, bh2 = w2 * 0.085;
        const wx1 = bx1 + s * bw1, wx2 = bx2 + s * bw2;
        poly(ctx, wx1 - bw1, y1 - bh1, wx1 + bw1, y1 - bh1, wx2 + bw2, y2 - bh2, wx2 - bw2, y2 - bh2, '#f4eedc');
        poly(ctx, wx1 - bw1, y1 - bh1, wx1 + bw1, y1 - bh1, wx1 + bw1, y1, wx1 - bw1, y1, parity ? '#c9c2ae' : '#bcb5a1');
        poly(ctx, wx1 - bw1, y1 - bh1 * 0.45, wx1 + bw1, y1 - bh1 * 0.45, wx1 + bw1, y1, wx1 - bw1, y1, '#a09a87');
      }
    }
    const centreBusy = seg.median || seg.gore1 > 0 || seg.gorePaint > 0 || seg.g2a > 0;
    if (drawLanes && oncomingNow() && !seg.median) {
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
        if (oncomingNow() && lane === spec.onc) continue;                // oncoming / player divider
        if (centreBusy && lane * 2 === spec.total) continue;             // centre line under the gore nose
        const frac = -1 + (2 * lane) / spec.total;
        const lx1 = x1 + w1 * frac, lx2 = x2 + w2 * frac;
        poly(ctx, lx1 - lw1, y1, lx1 + lw1, y1, lx2 + lw2, y2, lx2 - lw2, y2, laneCol);
      }
    }

    // Entry ramps at the stage start: lane strips that taper into the road.
    if (seg.merge > 0) {
      const m1 = seg.merge, m2 = seg.merge2 || 0;
      const sides = G.stage.oncoming ? [1] : [seg.mergeSide, -seg.mergeSide];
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
        // concrete edge barrier on the ramp's outer side
        const bw1 = Math.max(1, w1 * 0.032), bw2 = Math.max(1, w2 * 0.032), bh1 = w1 * 0.085, bh2 = w2 * 0.085;
        const bx1 = x1 + s * w1 * o1, bx2 = x2 + s * w2 * o2;
        poly(ctx, bx1 - bw1, y1 - bh1, bx1 + bw1, y1 - bh1, bx1 + bw1, y1, bx1 - bw1, y1, parity ? '#c9c2ae' : '#bcb5a1');
        poly(ctx, bx1 - bw1, y1 - bh1 * 0.32, bx1 + bw1, y1 - bh1 * 0.32, bx1 + bw1, y1, bx1 - bw1, y1, '#a09a87');
        poly(ctx, bx1 - bw1, y1 - bh1, bx1 + bw1, y1 - bh1, bx2 + bw2, y2 - bh2, bx2 - bw2, y2 - bh2, '#f4eedc');
      }
    }

    // Fork gores: a painted chevron taper, then a raised concrete nose that
    // widens until the road is split. 3-way forks have a second nose, so the
    // road divides into 1 / 2 / 1 lanes. The nose x and width come from the
    // segment (gorX/gore1, g2x/g2a), so a two-way highway's nose rises where the
    // median ends and the player's lanes keep a clear run to the right of it.
    const gore = (frac, gpaint, ga, gb) => {
      if (gpaint > 0) {
        const fx1 = x1 + w1 * frac, fx2 = x2 + w2 * frac;
        const gp = (0.010 + 0.05 * gpaint) * (parity ? 0.85 : 1);
        poly(ctx, fx1 - w1 * gp, y1, fx1 + w1 * gp, y1, fx2 + w2 * gp, y2, fx2 - w2 * gp, y2, parity ? '#f2c14e' : '#22282e');
      }
      if (ga > 0) {
        const fx1 = x1 + w1 * frac, fx2 = x2 + w2 * frac;
        const g1 = ga * w1, g2 = gb * w2, gh1 = w1 * 0.085, gh2 = w2 * 0.085;
        const lw1 = Math.max(1, w1 / 48), lw2 = Math.max(1, w2 / 48);
        for (const s of [-1, 1]) {
          poly(ctx, fx1 + s * g1, y1, fx1 + s * (g1 + lw1 * 2), y1, fx2 + s * (g2 + lw2 * 2), y2, fx2 + s * g2, y2, '#f4eedc');
        }
        const gf = (f0, f1, col) => poly(ctx, fx1 - g1, y1 - gh1 * f1, fx1 + g1, y1 - gh1 * f1, fx1 + g1, y1 - gh1 * f0, fx1 - g1, y1 - gh1 * f0, col);
        gf(0, 1, parity ? '#c9c2ae' : '#bcb5a1');
        gf(0, 0.34, '#a09a87');
        gf(0.62, 1, parity ? '#e6dfca' : '#dbd4bf');
        gf(0.88, 1, '#fbf6e6');
        poly(ctx, fx1 - g1, y1 - gh1, fx1 + g1, y1 - gh1, fx2 + g2, y2 - gh2, fx2 - g2, y2 - gh2, '#f4eedc');
        poly(ctx, fx1 - g1 * 0.72, y1 - gh1, fx1 + g1 * 0.72, y1 - gh1, fx2 + g2 * 0.72, y2 - gh2, fx2 - g2 * 0.72, y2 - gh2, parity ? '#ece5d0' : '#e1dac5');
        if (ga < 0.05) {
          // hazard nose: yellow and dark blocks across the leading face
          const top = y1 - gh1, hgt = Math.max(2, Math.round(gh1 * 0.6));
          const n = 7;
          for (let k = 0; k < n; k++) {
            const ax = fx1 - g1 + (2 * g1) * k / n, bx = fx1 - g1 + (2 * g1) * (k + 1) / n;
            poly(ctx, ax, top + gh1 * 0.3, bx, top + gh1 * 0.3, bx, top + gh1 * 0.3 + hgt, ax, top + gh1 * 0.3 + hgt, k % 2 === 0 ? '#f2c14e' : '#22282e');
          }
        }
      }
    };
    if (seg.gorePaint > 0 || seg.gore1 > 0) gore(seg.gorX, seg.gorePaint, seg.gore1, seg.gore2);
    if (seg.g2x !== 0 || seg.g2a > 0) gore(seg.g2x, seg.gorePaint, seg.g2a, seg.g2b);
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
  function drawRoadSprite(spr, p1, seg, offset, worldW, keepIn, st) {
    let destW = worldW * p1.w, destH = destW * spr.h / spr.w;
    // Far specks under 3 px tall would only blink on the crest edge, so they
    // stay out until they are big enough to read; size grows with approach.
    if (destW > 760 || destW < 1 || destH < 2.5) { if (st) st.up = false; return; }
    let destX = p1.x + p1.w * offset - destW / 2;
    if (keepIn) {
      const maxW = W - 8;
      if (destW > maxW) { destH *= maxW / destW; destW = maxW; destX = 4; }
      else destX = clamp(destX, 4, W - 4 - destW);
    }
    if (destX > W || destX + destW < 0) { if (st) st.up = false; return; }
    if (st) {
      const x = Math.round(destX), y = Math.round(p1.y - destH), w = Math.round(destW), h = Math.round(destH);
      const rows = seg.clip - y;
      const onScreen = w >= 1 && h >= 1 && x < W && x + w > 0;
      st.up = onScreen && (st.up ? rows > 0 : rows >= (h < 4 ? h : 4));
      if (!st.up) return;
    }
    drawClipped(ctx, spr, destX, p1.y - destH, destW, destH, seg.clip);
  }

  function drawSceneSprites(withCars) {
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
      const sprites = seg.sprites;
      for (let i = 0; i < sprites.length; i++) {
        const s = sprites[i];
        if (s.knocked) continue;
        const spr = Art.SPR[s.key];
        if (spr) drawRoadSprite(spr, p1, seg, s.offset, s.worldW, s.key.indexOf('fork_') === 0, s);
      }
      if (G.zoneMap) {
        const zl = G.zoneMap.get(idx);
        if (zl) for (let i = 0; i < zl.length; i++) {
          const s = zl[i];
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

  // Freeway median barrier: concrete Jersey wall or steel guard rail runs on two-way stages.
  // Drawn as its own far-to-near pass after the road so that the wall stands up over the road.
  function drawMedianRails() {
    const baseIdx = findSegment(G.position).index;
    const df = stageSpec().forkFrac;
    for (let n = DRAW_DIST - 1; n >= 0; n--) {
      const idx = baseIdx + n;
      if (idx >= G.segments.length) continue;
      const seg = G.segments[idx];
      if (!seg.median || seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= seg.clip) continue;
      const p1 = seg.p1.screen, p2 = seg.p2.screen;
      drawRail(p1.x + p1.w * df, p1.y, p1.w, p2.x + p2.w * df, p2.y, p2.w, seg.median, idx, seg.mstart);
    }
  }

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

  let eraMixCv = null, eraMixCtx = null;
  function drawWorld(withCars) {
    // The skyline follows the stage sections: G.sky.cur is the view of the
    // section the car is in, cross-faded in from G.sky.prev over G.sky.t.
    // A time jump cross-fades the whole world (sky, skyline and blimps) from
    // the old era to the new one over SKY_FADE seconds.
    const sk = G.sky, era = G.era;
    const hy = G.camHy || 0, roll = G.camRoll || 0, tm = G.timeElapsed || 0;
    G.stage.palette = eraPalette(G.stage, era.cur);
    if (era.cur === era.prev || era.t >= 1) {
      Art.drawBackdrop(ctx, eraAssets(era.cur), G.bgOffset, hy, roll, sk.cur, sk.prev, sk.t, tm, blimpInfo(era.cur));
    } else {
      if (!eraMixCv) { eraMixCv = document.createElement('canvas'); eraMixCv.width = W; eraMixCv.height = VIEW_H; eraMixCtx = eraMixCv.getContext('2d'); eraMixCtx.imageSmoothingEnabled = false; }
      Art.drawBackdrop(eraMixCtx, eraAssets(era.prev), G.bgOffset, hy, roll, sk.cur, sk.prev, sk.t, tm, blimpInfo(era.prev));
      ctx.drawImage(eraMixCv, 0, 0);
      ctx.save(); ctx.globalAlpha = clamp(era.t, 0, 1);
      Art.drawBackdrop(ctx, eraAssets(era.cur), G.bgOffset, hy, roll, sk.cur, sk.prev, sk.t, tm, blimpInfo(era.cur));
      ctx.restore();
    }
    renderRoad();
    if (withCars) drawZoneSurface();
    drawMedianRails();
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
  const PLAYER_SCALE = 1.22;

  function drawPlayer() {
    const sc = PLAYER_SCALE;
    const carH = Art.CAR_H * sc;
    const baseTop = VIEW_H - carH - 2;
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
      ctx.drawImage(spr.canvas, Math.round(carX - anchorX(spr) * sc), Math.round(baseTop + 1 - hop), Math.round(spr.canvas.width * sc), Math.round(spr.canvas.height * sc));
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
    ctx.drawImage(spr.canvas, dx, dy, Math.round(spr.canvas.width * sc), Math.round(spr.canvas.height * sc));

    // Turn signals. NVintage Class cars sweep the three blocks of their tail
    // light bar from the inner block to the outer block as sequential
    // indicators (inner, inner+middle, all three, dark gap). Classic Class cars
    // keep the corner-lamp blink.
    const fam = CARS[G.carIndex] && CARS[G.carIndex].family;
    if (G.state === 'playing' && Math.abs(vis) > 0.06 && fam === 1) {
      Art.drawNvSignal(ctx, dx, dy, sc, lean, vis < 0 ? -1 : 1, G.timeElapsed);
    } else if (G.state === 'playing' && Math.abs(vis) > 0.06 && (G.timeElapsed % 0.56) < 0.30) {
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

  // ---------------- HUD + shared cockpit UI ----------------
  // OutRun 2019's dark glass dash and Lotus's clock bars: cut-corner plates,
  // thin steel edges, LED digits, gold accents.
  const UI = {
    glass: 'rgba(6,14,22,0.90)', line: '#1f3648', lineHi: '#3d5a6e',
    gold: '#ffd36a', green: '#9fe08a', cream: '#fff3d6', dim: '#7f97a6', red: '#ff7a5c'
  };
  const LED_GREEN = ['#e8ffd4', '#c8f6a8', '#aaea8a', '#98e07a', '#89d66e', '#7bca62', '#6ebc58'];
  const LED_GOLD = ['#fff6d2', '#ffe9a2', '#ffdc78', '#ffd160', '#f7c350', '#e9b242', '#d8a036'];
  const LED_RED = ['#fff0dc', '#ffd0a8', '#ffb07c', '#ff8f62', '#f57452', '#e25c44', '#cc4a3a'];

  // ---------------- car-colour HUD theme ----------------
  // The dash trim, speed LED and boost arc take the colour of the selected car
  // paint, so the cockpit always matches the car on the road. Grey, silver and
  // black cars get a chrome ice-blue tint so the trim stays visible.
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
  let hudThemeKey = '', hudTheme = null;
  function carTheme() {
    const idx = (G.carIndex | 0) + ':' + (G.colorIndex | 0);
    if (idx === hudThemeKey && hudTheme) return hudTheme;
    const paint = CARS[G.carIndex] && CARS[G.carIndex].paints[G.colorIndex];
    const hsl = rgbHsl.apply(null, hexRgb((paint && paint.swatch) || '#ffb24a'));
    const grey = hsl[1] < 0.22;
    const h = grey ? 205 : hsl[0];
    const s = grey ? 0.26 : clamp(hsl[1] * 1.2 + 0.16, 0.58, 0.95);
    hudTheme = {
      glow: hslCss(h, s * 0.8, 0.86), hi: hslCss(h, s, 0.72), mid: hslCss(h, s, grey ? 0.68 : clamp(hsl[2] + 0.2, 0.5, 0.6)),
      lo: hslCss(h, s * 0.85, 0.4), deep: hslCss(h, s * 0.7, 0.16), dark: hslCss(h, s * 0.7, 0.09),
      led: [0.45, 0.7, 0.9, 1, 1, 1, 0.95].map((f, i) => hslCss(h, s * f, [0.96, 0.87, 0.79, 0.72, 0.66, 0.6, 0.54][i]))
    };
    hudThemeKey = idx;
    return hudTheme;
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
    if (opt.top) {
      ctx.fillStyle = opt.top;
      ctx.fillRect(Math.round(x) + cut, Math.round(y) + i, Math.round(w) - cut * 2, 1);
    }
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
  // In-race cockpit: speed and power on the left (Lotus), score, stage and
  // position in the middle, clock and checkpoint bars on the right (OutRun 2019).
  // The trim and gauges of the left pod follow the selected car paint (carTheme).
  function drawHUD() {
    const C = G.stage, accent = C.accent;
    const th = carTheme();
    dashBase();
    uiBox(4, 186, 100, 34, { cut: 3, line: th.lo, top: th.mid, fill: 'rgba(4,10,16,0.86)' });
    uiBox(108, 186, 102, 34, { cut: 3, line: UI.line, top: th.lo, fill: 'rgba(4,10,16,0.86)' });
    uiBox(214, 186, 102, 34, { cut: 3, line: UI.line, top: th.lo, fill: 'rgba(4,10,16,0.86)' });

    // ---- left plate: speed pod, boost arc and power state ----
    const boosting = G.turboActive;
    const flash = (G.frame >> 2) % 2 === 0;
    Art.drawBigText(ctx, pad(Math.round(speedKmh()), 3), 10, 188, 2, boosting ? (flash ? '#fffbe8' : th.glow) : th.led, 'left', 1, th.dark);
    Art.drawText(ctx, 'KM/H', 47, 188, 1, '#8fa6b4', 'left');
    // gear window at the right of the top row: AUTO, or LOW / HIGH in manual
    if (SETTINGS.gearbox === 1) {
      Art.drawText(ctx, G.gearLow ? 'LOW' : 'HIGH', 99, 188, 1, G.gearLow ? th.hi : th.glow, 'right', { shadow: '#0d1820' });
    } else {
      Art.drawText(ctx, 'AUTO', 99, 188, 1, '#5f7684', 'right');
    }
    // power state text above the arc
    let pwr = 'STANDBY', pcol = '#6f8796';
    if (boosting) { pwr = 'BOOST!'; pcol = flash ? '#fffbe8' : '#ffd45c'; }
    else if (G.turboCharge > 0.6) { pwr = 'READY'; pcol = flash ? th.glow : th.hi; }
    else if (G.turboCharge > 0.05) { pwr = 'CHARGING'; pcol = th.hi; }
    Art.drawText(ctx, 'POWER', 9, 202, 1, th.hi, 'left');
    Art.drawText(ctx, pwr, 99, 202, 1, pcol, 'right');
    // Boost arc: thirteen neon pips on an arch (OutRun 2019 dash style). They
    // fill from the left with turbo charge; the right-hand pips glow hottest.
    const N_PIP = 13;
    for (let i = 0; i < N_PIP; i++) {
      const t = (i - (N_PIP - 1) / 2) / ((N_PIP - 1) / 2);
      const x = 10 + i * 7, y = 215 - Math.round(6 * (1 - t * t));
      const amt = clamp(G.turboCharge * N_PIP - i, 0, 1);
      ctx.fillStyle = th.deep; ctx.fillRect(x, y, 5, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y + 3, 5, 1);
      if (amt > 0) {
        const fw = Math.max(1, Math.round(5 * amt));
        const hot = i < 5 ? th.mid : i < 10 ? th.hi : th.glow;
        ctx.fillStyle = boosting ? (flash ? '#ffffff' : th.glow) : hot;
        ctx.fillRect(x, y, fw, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(x, y, fw, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, y + 3, fw, 1);
      }
    }

    // ---- centre plate: score, stage and position ----
    Art.drawBigText(ctx, pad(Math.min(999999, G.score), 6), 113, 187, 2, LED_GOLD, 'left', 1, '#1c1208');
    Art.drawText(ctx, G.state === 'attract' ? 'DEMO' : G.bonus ? 'BONUS' : G.practice != null ? 'PRACTICE' : 'STG ' + legNo() + '/' + MAIN_STAGE_COUNT, 113, 202, 1, accent, 'left', { shadow: '#0d1820' });
    if (G.rivals.length) {
      const p = G.place;
      const pfill = p === 1 ? '#ffd45c' : p === 2 ? '#cfdbe2' : p === 3 ? '#e09a62' : '#1b2c3a';
      const pline = p === 1 ? '#fff0c0' : p === 2 ? '#f4fbff' : p === 3 ? '#ffd0a8' : UI.lineHi;
      uiBox(179, 201, 28, 10, { cut: 2, line: pline, fill: pfill });
      Art.drawText(ctx, ordinal(p), 193, 203, 1, p <= 3 ? '#101820' : '#dceaf0', 'center');
    }
    Art.drawText(ctx, C.name, 113, 211, 1, UI.cream, 'left', { shadow: '#0d1820' });

    // ---- right plate: clock, checkpoint bars and route ----
    const lowTime = G.time <= 10;
    const timeCols = lowTime ? (flash ? LED_RED : LED_GOLD) : (G.time <= 15 ? LED_GOLD : LED_GREEN);
    // Clock as MM'SS: one race clock runs across all four stages.
    const tsec = Math.min(99 * 60 + 59, Math.max(0, Math.ceil(G.time)));
    const timeStr = pad(Math.floor(tsec / 60), 2) + "'" + pad(tsec % 60, 2);
    Art.drawBigText(ctx, timeStr, 310, 187, 2, timeCols, 'right', 1, lowTime ? '#2a0e0a' : '#08140c');
    Art.drawText(ctx, 'TIME', 219, 189, 1, lowTime ? (flash ? '#ffb08a' : '#ff7a5c') : '#8fa6b4', 'left');
    // Era stamp: the time-travel world of the current section.
    { const ei = eraInfo(G.era.cur); uiStamp(216, 201, ei.name, ei.col); }
    const cps = G.checkpoints || [];
    const doneN = cps.reduce((n, cp) => n + (cp.done ? 1 : 0), 0);
    const leftN = doneN < cps.length ? 'CP ' + (doneN + 1) + '/' + cps.length : 'FINISH';
    Art.drawText(ctx, leftN, 309, 202, 1, doneN < cps.length ? '#8fe08a' : '#ffd45c', 'right');
    const prog = clamp((G.position + PLAYER_Z) / Math.max(1, G.finishZ), 0, 1);
    const fz = Math.max(1, G.finishZ);
    const edges = [0];
    for (const cp of cps) edges.push(clamp(cp.z / fz, 0.02, 0.98));
    edges.push(1);
    for (let i = 1; i < edges.length; i++) if (edges[i] < edges[i - 1]) edges[i] = edges[i - 1];
    const nSeg = edges.length - 1, gap = 2, barX = 219, barY = 213, barW = 91, barH = 6;
    const segW = Math.floor((barW - gap * (nSeg - 1)) / nSeg);
    const used = segW * nSeg + gap * (nSeg - 1);
    for (let i = 0; i < nSeg; i++) {
      const sx = barX + Math.floor((barW - used) / 2) + i * (segW + gap);
      const a = edges[i], b = edges[i + 1];
      const f = clamp((prog - a) / Math.max(0.0001, b - a), 0, 1);
      ctx.fillStyle = '#12212c'; ctx.fillRect(sx, barY, segW, barH);
      ctx.fillStyle = '#22394a'; ctx.fillRect(sx, barY, segW, 1);
      if (f > 0) {
        const fw = Math.max(1, Math.round(segW * f));
        const complete = f >= 1;
        ctx.fillStyle = complete ? '#7fd66a' : th.hi;
        ctx.fillRect(sx, barY + 1, fw, barH - 2);
        if (!complete) { ctx.fillStyle = '#fff6dc'; ctx.fillRect(sx + fw - 1, barY, 1, barH); }
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(sx, barY + 1, fw, 1);
      }
      if (i < nSeg - 1) { ctx.fillStyle = '#ffd36a'; ctx.fillRect(sx + segW, barY - 2, gap, 2); }
    }
    // finish flag pip at the far right
    ctx.fillStyle = prog >= 1 ? '#fff6dc' : '#ff7a5c';
    ctx.fillRect(barX + barW - 1, barY - 3, 1, 3);
    ctx.fillRect(barX + barW - 2, barY - 3, 2, 1);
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
    if (o.meta) Art.microText(ctx, o.meta, 16, 59, 1, '#a8bcc8', 'left');
    if (o.metaR) Art.microText(ctx, o.metaR, 304, 59, 1, '#8fa6b4', 'right');
    ctx.fillStyle = '#22394a'; ctx.fillRect(16, 68, 288, 1);
    Art.drawText(ctx, 'SEGMENT SYSTEM', 16, 73, 1, '#9fb8c6', 'left');
    Art.drawText(ctx, o.stripRight || '', 304, 73, 1, '#ffc85c', 'right');
    drawSegmentStrip(16, 84, 288, 48, o.strip);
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
      stripRight: sd.forks.length + ' FORKS  -  ' + routeCount(sd) + ' ROUTES',
      prompt: 'ENTER OR TAP: NEXT STAGE', bar: clamp(1 - G.stageClearT / 4.2, 0, 1),
      footL: 'ESC: TITLE', footR: r.champ ? 'POINTS  ' + r.champ : ''
    });
  }

  function drawHeadlights() {
    if (!G.stage || !NIGHT_STAGES[G.stage.id]) return;
    if (G.state !== 'playing' && G.state !== 'attract' && G.state !== 'paused' && G.state !== 'standings' && G.state !== 'gameover' && G.state !== 'win') return;
    const cx = W / 2 + G.steerVis * 4 - camSwayPx(), y0 = 152, y1 = HORIZON_Y - 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,238,190,0.12)';
    ctx.beginPath(); ctx.moveTo(cx - 26, y0); ctx.lineTo(cx - 104, y1); ctx.lineTo(cx + 104, y1); ctx.lineTo(cx + 26, y0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.16)';
    ctx.beginPath(); ctx.moveTo(cx - 22, y0); ctx.lineTo(cx - 62, y1 + 18); ctx.lineTo(cx + 62, y1 + 18); ctx.lineTo(cx + 22, y0); ctx.closePath(); ctx.fill();
    ctx.restore();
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
      sub: def.sub + '  -  ' + (def.oncoming ? '2-WAY' : 'ONE-WAY') + '  -  ' + (def.length / 100).toFixed(1) + ' KM',
      meta: info ? (info.name + '  -  ' + info.desc) : 'OPEN ROAD  -  NO SPECIAL HAZARDS',
      metaR: 'START ERA: PRESENT  -  ' + cps.length + ' CP  +' + bonus + ' PTS',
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
    if (Math.floor(t * 2.2) % 2 === 0 || t < 1.2) Art.drawText(ctx, 'ENTER OR TAP: SKIP', 160, 172, 1, '#7f97a6', 'center');
  }

  function drawTitle() {
    ctx.fillStyle = '#0b1116'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, VIEW_H); ctx.clip();
    // The backdrop is the preview world: the stage, era and segment picked in
    // STAGE SELECT (G.assets is set there by syncPreviewWorld and update).
    drawWorld(false);
    ctx.restore();
    ctx.fillStyle = 'rgba(12,10,34,0.30)'; ctx.fillRect(0, 0, W, VIEW_H);
    ctx.fillStyle = 'rgba(10,10,28,0.36)'; ctx.fillRect(0, 0, W, 72);

    // logo
    const logoRows = ['#fffdf0', '#fff2b0', '#ffe07a', '#ffb63e', '#ff7a30', '#e8403c', '#8a1f5e'];
    Art.drawBigText(ctx, 'SOLAR RUN', 160, 5, 4, logoRows, 'center', 5, '#2a1030');
    const rows2019 = ['#ffffff', '#d8f8ff', '#9fe8ff', '#5fd0f4', '#36a8e0', '#2a7cc0', '#1e5894'];
    Art.drawBigText(ctx, '2019', 160, 39, 4, rows2019, 'center', 5, '#0c1c34');
    Art.drawText(ctx, '4 MAIN + 4 BONUS  -  60 ROUTES  -  1 FINISH LINE', 160, 68, 1, '#fff0d0', 'center', { shadow: '#2a1030', shadowX: 1, shadowY: 1 });
    Art.drawText(ctx, 'HI ' + pad(bestScore, 6), 8, 78, 1, '#ffd36a', 'left', { shadow: '#2a1030', shadowX: 1, shadowY: 1 });
    Art.drawText(ctx, 'V3.60', 310, 78, 1, '#9fe8ff', 'right', { shadow: '#2a1030', shadowX: 1, shadowY: 1 });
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
    if (sel === 0) hint = 'ENTER OR TAP: START THE RACE';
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
    Art.drawText(ctx, 'V3.60', 312, 14, 1, '#5f7c8e', 'right');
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
      const tag = d.bonus ? (open ? 'BONUS' : 'LOCKED') : (open ? 'PRAC' : 'LOCKED');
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
    // ---- era chips: PAST | PRESENT | GOOD FUTURE | BAD FUTURE ----
    for (let k = 0; k < ERAS.length; k++) {
      const e = ERAS[k], cx = PS_PANE_X + k * 48, on = e.id === era;
      uiBox(cx, PS_ERA_Y, 45, PS_ERA_H, { cut: 2, line: on ? e.col : '#254052', fill: on ? '#15304a' : 'rgba(8,18,28,0.9)' });
      if (on) { ctx.fillStyle = e.col; ctx.fillRect(cx + 4, PS_ERA_Y, 37, 1); }
      Art.microText(ctx, e.name, cx + 23, PS_ERA_Y + 3, 1, on ? '#fff6dc' : '#8fa8b8', 'center');
    }

    // ---- segment strip: START, FORK nodes with branch names, FINISH ----
    {
      const strip = segStripData(idx), rs = segNodeRects(n);
      for (let k = 0; k < n; k++) {
        const nd = rs[k], on = k === sec, acc = def.accent, cx = nd.x + nd.w / 2;
        uiBox(nd.x, PS_SEG_Y, nd.w, PS_SEG_H, { cut: 2, line: on ? acc : '#22394a', fill: on ? 'rgba(17,38,56,0.96)' : 'rgba(8,18,28,0.94)' });
        ctx.fillStyle = on ? acc : '#2e4a5e'; ctx.fillRect(nd.x + 3, PS_SEG_Y, nd.w - 6, 1);
        const head = k === 0 ? 'START' : k === n - 1 ? 'FINISH' : 'FORK ' + k;
        Art.fitText(ctx, head, cx, PS_SEG_Y + 6, nd.w - 2, on ? '#fff6dc' : (k === 0 || k === n - 1 ? '#ffd36a' : acc), 'center', { maxH: 7 });
        const br = strip[k].branches;
        if (br.length) {
          for (let b = 0; b < br.length && b < 3; b++) {
            Art.fitText(ctx, br[b], cx, PS_SEG_Y + 13 + b * 5, nd.w - 2, on ? '#ffe9b8' : '#c8d2d8', 'center', { maxH: 5 });
          }
        } else if (k === 0) {
          Art.microText(ctx, 'GO', cx, PS_SEG_Y + 15, 1, on ? '#8fe08a' : '#5f8a78', 'center');
        } else {
          const fx = Math.round(cx - 6), fy = PS_SEG_Y + 13;
          for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) { ctx.fillStyle = (a + b) % 2 ? '#ffffff' : '#12181e'; ctx.fillRect(fx + a * 3, fy + b * 3, 3, 3); }
        }
        if (k < n - 1) { ctx.fillStyle = on ? acc : '#3d5a70'; ctx.fillRect(nd.x + nd.w, PS_SEG_Y + 12, PS_NODE_GAP, 1); }
      }
    }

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
      Art.microText(ctx, (def.bonus ? 'BONUS RACE' : 'PRACTICE RUN') + ' - TIME ATTACK', 310, 208, 1, '#8fa8b8', 'right');
    }
    Art.microText(ctx, 'UP/DOWN: STAGE   LEFT/RIGHT: ERA   TAB: SEGMENT   ENTER: RACE   ESC: BACK', 160, 217, 1, unlocked ? (blink ? '#fff0c0' : '#c9d8de') : '#9fb2be', 'center');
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
    Art.drawText(ctx, 'LEFT/RIGHT: CAR   UP/DOWN: COLOUR   ENTER: BACK', 160, swY + 11, 1, '#8fb0aa', 'center');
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
    rain: ['26,48,86', 0.17], storm: ['12,20,42', 0.30], snow: ['150,186,222', 0.12],
    fog: ['176,186,198', 0.20], dust: ['176,116,66', 0.07], leaves: ['160,92,40', 0.05],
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

  // One weather layer. 'a' scales the whole layer so two weather kinds can
  // cross-fade when the sky changes mid-race.
  function drawWeatherLayer(kind, a, t) {
    if (kind === 'clear' || a <= 0.01) return;
    const wrap = (v, m) => ((v % m) + m) % m;
    const sp = 0.55 + (G.speed / MAX_SPEED) * 0.85;
    if (kind === 'rain' || kind === 'storm') {
      const heavy = kind === 'storm';
      const n = heavy ? 88 : 60;
      // veil of drizzle behind the drops
      ctx.fillStyle = 'rgba(150,188,220,' + ((heavy ? 0.10 : 0.06) * a).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, VIEW_H);
      for (let i = 0; i < n; i++) {
        const farL = i % 3 === 0;
        const vx = (heavy ? 200 : 150) + (i % 5) * 26, vy = (farL ? 380 : 560) + (i % 4) * 70;
        const x = Math.round(wrap(i * 67 - t * vx * sp, W + 60) - 30);
        const y = Math.round(wrap(i * 53 + t * vy * sp, VIEW_H + 30) - 16);
        ctx.fillStyle = farL
          ? 'rgba(170,206,232,' + (0.30 * a).toFixed(3) + ')'
          : ((i % 4 === 0) ? 'rgba(220,240,252,' + (0.58 * a).toFixed(3) + ')' : 'rgba(176,212,236,' + (0.44 * a).toFixed(3) + ')');
        if (farL) ctx.fillRect(x, y, 1, 3);
        else { ctx.fillRect(x, y, 1, 4); ctx.fillRect(x - 1, y + 4, 1, 3); ctx.fillRect(x - 2, y + 7, 1, 2); }
      }
      // wet tarmac: bright streaks slide down the road toward the camera
      for (let i = 0; i < 18; i++) {
        const ph = wrap(t * (0.85 + (i % 4) * 0.22) * sp + i * 0.37, 1);
        const y = Math.round(122 + ph * ph * 52);
        const wd = 5 + Math.round(ph * 26), x = Math.round(wrap(i * 97 + 31, W) - ph * 18 + (i % 2 ? 3 : -3));
        ctx.fillStyle = 'rgba(150,196,228,' + (0.26 * a * (0.3 + ph * 0.7)).toFixed(3) + ')';
        ctx.fillRect(x, y, wd, 1);
      }
      // rain splashes popping on the road
      for (let i = 0; i < 16; i++) {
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
      ctx.fillStyle = 'rgba(180,204,224,' + ((heavy ? 0.16 : 0.10) * a).toFixed(3) + ')';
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
      ctx.fillStyle = 'rgba(188,196,208,' + (0.30 * a).toFixed(3) + ')'; ctx.fillRect(0, HORIZON_Y - 12, W, 20);
      for (let i = 0; i < 5; i++) {
        const y = HORIZON_Y - 16 + i * 15 + Math.round(Math.sin(t * 0.4 + i) * 3);
        const wd = 170 + i * 26, x = Math.round(wrap(i * 137 + t * (9 + i * 3) * sp, W + wd) - wd);
        ctx.fillStyle = 'rgba(198,206,218,' + ((0.10 + (i % 2) * 0.05) * a).toFixed(3) + ')';
        ctx.fillRect(x, y, wd, 7 + (i % 2) * 3);
        ctx.fillStyle = 'rgba(226,232,240,' + (0.06 * a).toFixed(3) + ')';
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

    drawHeadlights();
    drawSpeedLines();
    drawPlayer();
    drawWeather();
    drawParticles();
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
    get secIdx() { return G.secIdx; },
    get flux() { return Math.round(G.secFlux); },
    get preview() { return { stage: G.preview.stage, era: G.preview.era, sec: G.preview.sec }; },
    get pracRow() { return G.pracRow; },
    get attr() { return G.attr ? { lane: G.attr.lane } : null; },
    get worldKey() { return G.worldsKey; },
    get lockT() { return G.selLockT; },
    get crashes() { return G.runStats.crashes; },
    get stageT() { return G.stageT; }
  };
  requestAnimationFrame(frame);
})();
