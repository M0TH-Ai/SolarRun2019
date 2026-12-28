/* OVERDRIVE 2019 — trance and drum & bass music and sound effects (Web Audio). */
(function () {
  'use strict';

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // ---------- OR2019-style soundtrack: ten original uplifting trance songs ----------
  // Every track is upbeat, bright trance with four-on-the-floor kicks, offbeat
  // rolling bass, supersaw and pluck hooks, open hats, claps, pad breakdowns and
  // a two-semitone key lift for the second half. Keys are major or bright minor,
  // with anthemic European trance chord changes (VI-IV-I-V, I-V-VI-IV) instead of
  // minor-pentatonic or oriental-flavoured lines. Every hook is original.
  // Track order: 0 TITLE, 1..4 MAIN STAGES, 5..8 BONUS STAGES, 9 ENDING.
  // A motif is two bars of a 16th-note lead line in scale degrees of the song
  // key: 0 = root, 1 = 2nd, 2 = 3rd, 3 = 4th, 4 = 5th, 5 = 6th, 6 = 7th,
  // 7 = octave, 8 = 9th, 9 = 10th; '-' = rest; '=' holds the previous note.
  const CHORDS = {
    m: [0, 3, 7, 10, 12, 15], m7: [0, 3, 7, 10, 12, 15], m9: [0, 3, 7, 10, 14, 15],
    maj: [0, 4, 7, 11, 12, 16], maj7: [0, 4, 7, 11, 14, 16], maj9: [0, 4, 7, 11, 14, 18],
    '6': [0, 4, 7, 9, 12, 16], '69': [0, 4, 7, 9, 14, 16],
    '7': [0, 4, 7, 10, 12, 16], '9': [0, 4, 7, 10, 14, 16], '13': [0, 4, 7, 10, 14, 21],
    '7sus': [0, 5, 7, 10, 12, 17], sus: [0, 5, 7, 10, 12, 17]
  };
  const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function parseChord(sym) {
    let pc = NOTE_PC[sym[0]], i = 1;
    if (sym[1] === '#') { pc += 1; i = 2; } else if (sym[1] === 'b') { pc -= 1; i = 2; }
    pc = ((pc % 12) + 12) % 12;
    const iv = CHORDS[sym.slice(i)] || CHORDS.maj;
    return { pc: pc, v: iv.map(function (n) { return 60 + pc + n; }) };
  }
  const DEGREES = {
    major: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16],
    minor: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15]
  };

  // Drum kits: 16-step patterns. x = hit, X = accent, g = ghost, o = open hat,
  // t / T = high / low tom. 'stab' drives the FM brass chord stabs, 'fill'
  // plays on the last bar of every 8-bar section.
  const DRUM_KITS = {
    drive: { kick: 'x...x...x.x.x...', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.x.', open: '..............x.', clap: '................', ride: '................', stab: 'x.....x...x..x..', fill: '...........g..tt' },
    four: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', clap: '................', ride: '................', stab: 'x..x..x...x..x..', fill: '..........g...tt' },
    // Trance kits: four-on-the-floor kick, offbeat open hats, claps on 2 and 4.
    tintro: { kick: 'x...x...x...x...', snare: '................', hat: '..x...x...x...x.', open: '................', clap: '................', ride: '................', stab: '................', fill: '' },
    tbuild: { kick: 'x...x...x...x...', snare: '................', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', clap: '................', ride: '................', stab: '................', fill: '..............tt' },
    trance: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', clap: '....x.......x...', ride: '................', stab: '................', fill: '..............tt' },
    trancePeak: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', clap: '....x.......x...', ride: 'x...x...x...x...', stab: '..x...x...x...x.', fill: '......x...x.xttT' },
    tbreak: { kick: '................', snare: '................', hat: '..x...x...x...x.', open: '................', clap: '................', ride: '................', stab: '................', fill: '' }
  };
  Object.keys(DRUM_KITS).forEach(function (k) {
    const kit = DRUM_KITS[k];
    ['kick', 'snare', 'hat', 'open', 'clap', 'ride', 'stab', 'fill'].forEach(function (f) {
      if (kit[f] && kit[f].length !== 16) throw new Error('drum kit ' + k + '.' + f + ' has ' + kit[f].length + ' steps');
    });
  });

  function parseMotif(text, root, mode, shift) {
    const s = text.replace(/\s+/g, '');
    if (s.length !== 32) throw new Error('motif needs 32 steps, has ' + s.length + ': ' + text);
    const deg = DEGREES[mode] || DEGREES.major;
    const out = new Array(32);
    for (let i = 0; i < 32; i++) {
      const ch = s[i];
      if (ch === '-' || ch === '.') out[i] = 0;
      else if (ch === '=') out[i] = -1;
      else if (ch >= '0' && ch <= '9') out[i] = root + deg[ch.charCodeAt(0) - 48] + (shift || 0);
      else throw new Error('bad motif character "' + ch + '"');
    }
    return out;
  }
  // Bars of 16 tokens separated by '|'. '.' or '-' is a rest; numbers are
  // semitone offsets (bass, relative to the chord root) or chord-tone indexes (arp).
  function parseBars(text, kind) {
    const bars = text.split('|').map(function (bar) { return bar.trim().split(/\s+/).filter(Boolean); });
    bars.forEach(function (bar, i) {
      if (bar.length !== 16) throw new Error(kind + ' bar ' + (i + 1) + ' has ' + bar.length + ' steps');
    });
    return bars.map(function (bar) { return bar.map(function (tok) { return (tok === '.' || tok === '-') ? null : parseInt(tok, 10); }); });
  }

  // ---- long-form remix engine ----
  // The ten soundtrack pieces are extended remixes of the original hooks. Each
  // remix is built from 8-bar sections (40-44 sections = 8:25 to 10:12), so the
  // stage tracks last for a whole stage before the playlist moves on.
  //
  // A section token is "motifs|kit|harm|pad|shift|bassSet|arpSet|peak":
  //   motifs  = four motif keys (2 bars each = 8 bars)
  //   kit     = drum kit name, or one of the short aliases below
  //   harm    = 1 adds the lower harmony layer, pad = 1 adds the pad swell
  //   shift   = key lift in semitones (0 or 2)
  //   bassSet / arpSet pick the 2-bar bass or arpeggio pattern (0 or 1)
  //   peak    = "p" gives the peak lead doubles (peak kits do this too)
  const REMIX_KIT = { i: 'tintro', b: 'tbuild', g: 'trance', p: 'trancePeak', k: 'tbreak', f: 'four', d: 'drive' };
  const REMIX_PEAK_KIT = { trancePeak: 1 };
  function makeRemix(o) {
    const mode = o.mode || 'major';
    const sections = o.sections.map(function (line, si) {
      const p = String(line).split('|');
      const form = p[0];
      if (!form || form.length !== 4) throw new Error(o.name + ' section ' + si + ' needs 4 motif keys');
      for (let i = 0; i < 4; i++) if (!o.motifs[form[i]]) throw new Error(o.name + ' has no motif "' + form[i] + '"');
      const kit = REMIX_KIT[p[1]] || p[1];
      if (!DRUM_KITS[kit]) throw new Error(o.name + ' section ' + si + ' has no drum kit "' + p[1] + '"');
      const flag = (v, d) => v == null || v === '' ? d : (parseInt(v, 10) ? 1 : 0);
      return {
        form: form, kit: kit, harm: flag(p[2], 1), pad: flag(p[3], 0),
        shift: p[4] ? parseInt(p[4], 10) : 0,
        bassSet: p[5] ? parseInt(p[5], 10) : 0,
        arpSet: p[6] ? parseInt(p[6], 10) : 0,
        peak: p[7] === 'p' || !!REMIX_PEAK_KIT[kit]
      };
    });
    if (!sections.length) throw new Error(o.name + ' needs sections');
    const bars = sections.length * 8;
    const lead = new Array(bars * 16).fill(0);
    sections.forEach(function (sec, si) {
      for (let slot = 0; slot < 4; slot++) {
        const m = parseMotif(o.motifs[sec.form[slot]], o.root, mode, sec.shift);
        for (let k = 0; k < 32; k++) lead[si * 128 + slot * 32 + k] = m[k];
      }
    });
    const progNames = Array.isArray(o.prog) ? o.prog : String(o.prog).trim().split(/\s+/);
    const prog = progNames.map(function (c) { return parseChord(c); });
    if (prog.length !== 8) throw new Error(o.name + ' prog needs 8 chords, has ' + prog.length);
    const chords = new Array(bars);
    for (let b = 0; b < bars; b++) {
      const sec = sections[Math.floor(b / 8)], c = prog[b % 8], sh = sec.shift;
      chords[b] = { pc: ((c.pc + sh) % 12 + 12) % 12, v: c.v.map(function (n) { return n + sh; }) };
    }
    const bassSets = [parseBars(o.bass, 'bass'), parseBars(o.bass2 || o.bass, 'bass')];
    const arpSets = [parseBars(o.arp, 'arp'), parseBars(o.arp2 || o.arp, 'arp')];
    sections.forEach(function (sec, si) {
      if (!bassSets[sec.bassSet]) throw new Error(o.name + ' section ' + si + ' has no bass set ' + sec.bassSet);
      if (!arpSets[sec.arpSet]) throw new Error(o.name + ' section ' + si + ' has no arp set ' + sec.arpSet);
    });
    return {
      name: o.name, bpm: o.bpm, bars: bars, tone: o.tone || 'super', sub: !!o.sub,
      lead: lead, bassSets: bassSets, arpSets: arpSets,
      kits: sections.map(function (s) { return s.kit; }),
      harm: sections.map(function (s) { return s.harm; }),
      pad: sections.map(function (s) { return s.pad; }),
      peaks: sections.map(function (s) { return s.peak; }),
      secBass: sections.map(function (s) { return s.bassSet; }),
      secArp: sections.map(function (s) { return s.arpSet; }),
      arpGain: o.arpGain == null ? 0.03 : o.arpGain, arpOct: o.arpOct == null ? 12 : o.arpOct, arpTone: o.arpTone || 'saw',
      stabGain: o.stabGain == null ? 0.03 : o.stabGain, leadGain: o.leadGain == null ? 0.15 : o.leadGain,
      bassGain: o.bassGain == null ? 0.15 : o.bassGain,
      _chords: chords
    };
  }

  // Extra remix motifs (32-step strings: scale degrees, "-" rest, "=" hold).
  const RM = {
    roll: '4-4-5-7-4-4-5-8-4-4-5-7-8-7-5-4-',
    lift: '7=9=8=7=5=7=8=7=4=5=7=8=9=8=7=5=',
    arc: '0-4-7-8-9-8-7-4-0-4-7-8-9-7-5-4-',
    keys: '9===8===7===8===9===7===5===4===',
    steps: '2-3-4-5-7-8-9-8-7-5-4-3-2-4-5-7-',
    ring: '7===5===4===5===7===8===9===8===',
    wave: '0=2=4=5=7=8=7=5=4=2=0=2=4=5=7=9=',
    climb: '5-7-8-9-8-7-5-4-2-4-5-7-8-7-5-4-',
    sky: '9=======7=======8=======9=======',
    bell: '0===0===4===5===7===8===7===5==='
  };
  // Second bass/arp pattern sets: each is a two-bar cycle of 16 tokens per bar.
  const BASS_B = '0 . . 0 . . 0 . 0 . . 0 . . 12 . | 0 . . 0 . . 0 . 0 . 12 . 7 . 12 .';
  const BASS_C = '0 0 . 12 0 . 12 . 0 0 . 12 7 . 12 . | 0 0 . 12 0 . 12 . 0 12 . 7 0 . 12 .';
  const BASS_D = '0 0 12 0 0 12 0 12 0 0 12 0 7 12 10 12 | 0 0 12 0 0 12 0 12 0 0 12 0 7 12 7 12';
  const ARP_B = '0 2 4 1 3 5 2 4 3 5 1 3 4 2 0 2 | 0 3 1 4 2 5 3 4 2 5 1 4 3 2 0 1';
  const ARP_C = '0 1 2 3 4 5 4 3 2 1 0 2 1 3 2 4 | 5 4 3 2 1 0 1 2 3 4 5 4 3 2 1 0';
  const ARP_D = '0 2 1 4 3 5 4 2 0 3 2 5 4 3 2 1 | 0 1 3 2 5 4 3 2 1 0 4 3 2 4 3 5';
  const ARP_E = '0 3 2 5 4 3 2 1 0 2 1 4 3 2 1 0 | 1 4 3 2 5 4 3 2 1 3 2 5 4 3 2 1';

  // The uplifting trance soundtrack: ten long-form remixes. Every track keeps
  // its original hook motifs and key, and adds a new intro, main grooves, pad
  // breakdowns, build-ups, alternate bass/arp sets, two key-lifted peak drops,
  // a bridge and a closing section. Track order: 0 TITLE, 1..4 MAIN STAGES,
  // 5..8 BONUS STAGES, 9 ENDING.
  const SONGS = [
    // 0. TITLE: A minor, 140 bpm. 40 sections = 320 bars (9:09). Am F C G rises
    // into Bm G D A with a full supersaw hook, pad breakdowns and three peaks.
    makeRemix({
      name: 'SOLAR IGNITION', bpm: 140, root: 57, mode: 'minor', tone: 'super', sub: true,
      prog: 'Am F C G Am F C G',
      motifs: {
        a: '4===5===4===2===0===2===4===5===', b: '7===8===7===5===4===5===4===2===',
        c: '0-2-4-5-7-5-4-2-0-2-4-5-7-8-7-5-', d: '4-5-7-8-9-8-7-5-4-5-7-8-7-5-4-2-',
        e: '7=======5=======4=======2=======', f: '0=======2=======4=======5=======',
        g: '7=9=8=7=5=7=8=7=4=5=7=8=9=8=7=5=', h: '9===8===7===8===9===7===5===4===',
        i: RM.roll, j: RM.keys
      },
      sections: [
        'aaaa|i|0|1|0', 'aiai|i|0|1|0|0|1',
        'abab|b|0|1|0', 'abci|b|1|0|0|0|1',
        'cdcd|g|1|0|0|0|1', 'cdab|g|1|0|0|1|1',
        'eefe|g|0|0|0|0|0', 'ghgh|g|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'eefe|k|0|1|0',
        'igig|b|0|1|0|0|1', 'igig|b|1|0|0|1|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdcd|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eiei|g|1|0|2|0|1',
        'eefe|k|0|1|0', 'fefe|k|0|1|0|0|1',
        'jjii|b|0|1|2', 'jjii|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'cdgh|p|1|0|2|1|1', 'abab|p|1|0|2|1|1',
        'eiei|f|1|1|0|0|1', 'fefe|f|1|1|0|0|1',
        'jeje|k|0|1|2|0|1', 'jjjj|k|0|1|2',
        'jiji|b|0|1|2', 'jiji|b|1|0|2|0|1',
        'abcd|p|1|0|2|1|1', 'ghgh|p|1|0|2|1|1',
        'iijj|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdef|g|1|0|2|0|1', 'ghij|g|1|0|2|1|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . . 0 . | . . 0 . . . 0 . . . 0 . . 12 0 .', bass2: BASS_B,
      arp: '0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_B,
      arpGain: 0.033, arpOct: 12, arpTone: 'saw', stabGain: 0.032, bassGain: 0.15, leadGain: 0.16
    }),
    // 1. CORAL BAY 19: E minor, 142 bpm. 40 sections = 320 bars (9:01). Em C G D
    // lifts to F#m D A E; the fastest, brightest drive with three peak drops.
    makeRemix({
      name: 'NEON VELOCITY', bpm: 142, root: 64, mode: 'minor', tone: 'super', sub: true,
      prog: 'Em C G D Em C G D',
      motifs: {
        a: '4===7===8===7===5===4===5===7===', b: '7===9===8===7===5===7===8===7===',
        c: '0-2-4-5-7-5-4-2-0-2-4-5-7-8-7-5-', d: '2-4-5-7-8-7-5-4-2-4-5-7-8-9-8-7-',
        e: '7=======8=======9=======8=======', f: '0=======2=======4=======7=======',
        g: '7=9=8=7=5=7=8=7=4=5=7=8=9=8=7=5=', h: '9===8===7===8===9===8===7===5===',
        i: RM.wave, j: RM.keys
      },
      sections: [
        'aaaa|i|0|0|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|1|0|0|0|1', 'acac|b|1|0|0|0|1',
        'cdcd|g|1|0|0|1|1', 'cdab|g|1|0|0|1|1',
        'eefe|g|1|0|0|0|1', 'ghgh|g|1|0|0|1|1',
        'efef|k|0|1|0|0|1', 'eiei|k|0|1|0|0|1',
        'igig|b|0|1|0|0|1', 'ijij|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'abcd|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eefe|g|0|0|2|0|0',
        'fefe|k|0|1|2|0|1', 'fefe|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'eiei|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . . 0 . . 7 12 .', bass2: BASS_D,
      arp: '0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3 | 0 1 2 3 4 5 4 3 2 1 0 1 2 3 4 5', arp2: ARP_C,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.033, bassGain: 0.15, leadGain: 0.16
    }),
    // 2. SUNSET COAST: G major, 146 bpm. 40 sections = 320 bars (8:46). G D Em C
    // lifts to A E F#m D with saw-pluck arps and a sunny rolling groove.
    makeRemix({
      name: 'TURBO SHORE', bpm: 146, root: 67, mode: 'major', tone: 'super', sub: true,
      prog: 'G D Em C G D Em C',
      motifs: {
        a: '4-5-7-8-7-5-4-2-0-2-4-5-7-5-4-2-', b: '7===8===9===8===7===5===4===5===',
        c: '0===2===4===5===7===8===7===5===', d: '2-4-5-7-8-7-5-4-2-4-5-7-9-8-7-5-',
        e: '9===8===7===8===9===7===8===9===', f: '7=======8=======9=======8=======',
        g: '7=8=9=8=7=5=7=8=9=8=7=5=4=5=7=8=', h: '9===7===8===9===7===5===4===2===',
        i: RM.wave, j: RM.sky
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aabb|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abac|b|1|0|0|0|1',
        'cdcd|g|1|0|0|0|1', 'abgh|g|1|0|0|1|1',
        'eefe|g|1|0|0|0|1', 'ghgh|g|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'eefe|k|0|1|0',
        'igig|b|0|1|0|0|1', 'igig|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdab|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'jiji|k|0|1|2|0|1', 'jjjj|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'cdgh|p|1|0|2|1|1', 'abab|p|1|0|2|1|1',
        'eiei|f|1|1|0|0|1', 'fefe|f|1|1|0|0|1',
        'fefe|k|0|1|0|0|1', 'eefe|k|0|1|2|0|1',
        'ijij|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'iijj|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdcd|g|1|0|2|0|1', 'ghij|g|1|0|2|1|1',
        'eiei|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . 0 . 12 . 7 12 .', bass2: BASS_C,
      arp: '0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_E,
      arpGain: 0.034, arpOct: 12, arpTone: 'pluck', stabGain: 0.032, bassGain: 0.15, leadGain: 0.16
    }),
    // 3. SKYWAY 19: B minor, 144 bpm. 40 sections = 320 bars (8:53). Bm G D A
    // rises to C#m A E B, with long pad breakdowns and a soaring peak lead.
    makeRemix({
      name: 'MIDNIGHT SIGNAL', bpm: 144, root: 59, mode: 'minor', tone: 'super', sub: true,
      prog: 'Bm G D A Bm G D A',
      motifs: {
        a: '4===5===7===8===9===8===7===5===', b: '7===8===9===8===7===5===4===2===',
        c: '0-2-4-5-7-5-4-2-0-2-4-5-7-8-9-8-', d: '4-5-7-8-7-5-4-5-7-8-9-8-7-5-4-2-',
        e: '9=======8=======7=======5=======', f: '0=======2=======4=======7=======',
        g: '7=8=9=8=7=5=7=8=9=8=7=5=4=5=7=5=', h: '9===8===9===7===8===9===8===7===',
        i: RM.arc, j: RM.ring
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abci|b|1|0|0|0|1',
        'eefe|g|1|0|0|0|1', 'cdcd|g|1|0|0|1|1',
        'ghgh|g|1|0|0|1|1', 'efee|g|1|0|0|0|1',
        'eiei|k|0|1|0|0|1', 'ijij|k|0|1|0|0|1',
        'ijij|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'abcd|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eefe|g|0|0|2|0|0',
        'fefe|k|0|1|2|0|1', 'fefe|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'fefe|f|1|1|0|0|1', 'eiei|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . . 0 . | . . 0 . . . 0 . . . 0 . . 12 0 .', bass2: BASS_B,
      arp: '0 1 2 3 4 5 4 3 2 1 0 1 2 3 4 5 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_D,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.032, bassGain: 0.15, leadGain: 0.16
    }),
    // 4. NEON TEMPEST: F# minor, 150 bpm. 40 sections = 320 bars (8:32). F#m D
    // A E lifts to G#m E B F# with fast 16th hooks and a storming final peak.
    makeRemix({
      name: 'STORM RUNNER', bpm: 150, root: 66, mode: 'minor', tone: 'super', sub: true,
      prog: 'F#m D A E F#m D A E',
      motifs: {
        a: '4===7===8===7===5===4===5===7===', b: '7===8===9===8===7===5===7===8===',
        c: '0-2-4-4-5-4-2-0-0-2-4-5-7-5-4-2-', d: '2-4-5-7-8-7-5-4-2-4-5-7-8-9-8-7-',
        e: '7-7-8-7-5-7-8-7-4-5-7-8-9-8-7-5-', f: '9-8-7-5-8-7-5-4-7-5-4-2-5-4-2-0-',
        g: '7=9=8=7=5=7=8=7=4=5=7=8=9=8=7=5=', h: '9===7===8===9===8===7===5===7===',
        i: RM.roll, j: RM.keys
      },
      sections: [
        'aaaa|i|0|0|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|1|0|0|0|1', 'acac|b|1|0|0|0|1',
        'cdcd|g|1|0|0|1|1', 'abgh|g|1|0|0|1|1',
        'eefe|g|1|0|0|0|1', 'ghgh|g|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'eefe|k|0|1|0',
        'igig|b|0|1|0|0|1', 'ijij|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdab|p|1|0|0|1|1', 'abcd|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'jiji|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'efef|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'ijij|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . . 0 . . 7 12 .', bass2: BASS_D,
      arp: '0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3 | 0 1 2 3 4 5 4 3 2 1 0 1 2 3 4 5', arp2: ARP_C,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.033, bassGain: 0.155, leadGain: 0.16
    }),
    // 5. BONUS 1 - RED MESA: D minor, 150 bpm. 40 sections = 320 bars (8:32).
    // Dm Bb F C lifts to Em C G D with a driving canyon groove, a drive-kit
    // alternate section and three peaks.
    makeRemix({
      name: 'CANYON FIRE', bpm: 150, root: 62, mode: 'minor', tone: 'super', sub: true,
      prog: 'Dm Bb F C Dm Bb F C',
      motifs: {
        a: '0===3===4===7===6===4===3===4===', b: '7===8===9===8===7===5===4===2===',
        c: '4-5-7-8-7-5-4-3-0-2-3-4-7-5-4-3-', d: '2-3-4-5-7-5-4-3-2-3-4-5-7-8-7-5-',
        e: '7=======9=======8=======7=======', f: '4=======5=======7=======8=======',
        g: '7=8=9=8=7=5=7=8=9=8=7=5=4=5=7=8=', h: '9===8===7===8===9===8===7===5===',
        i: RM.lift, j: RM.sky
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aabb|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abac|b|1|0|0|0|1',
        'cdcd|g|1|0|0|1|1', 'abgh|g|1|0|0|1|1',
        'eefe|g|1|0|0|0|1', 'ghgh|g|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'ijij|k|0|1|0|0|1',
        'jiji|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdab|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|d|1|0|2|0|1', 'eief|d|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'fefe|k|0|1|2',
        'ijij|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'efef|f|1|1|0|0|1', 'eiei|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jjii|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . 0 . 12 . 7 12 .', bass2: BASS_C,
      arp: '0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_B,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.033, bassGain: 0.155, leadGain: 0.16
    }),
    // 6. BONUS 2 - DUSK HARBOR: G minor, 146 bpm. 40 sections = 320 bars (8:46).
    // Gm Eb Bb F lifts to Am F C G with warm pad breakdowns and pluck arps.
    makeRemix({
      name: 'HARBOR LIGHTS', bpm: 146, root: 67, mode: 'minor', tone: 'super', sub: true,
      prog: 'Gm Eb Bb F Gm Eb Bb F',
      motifs: {
        a: '0===4===5===4===3===5===4===2===', b: '7===8===7===5===4===5===3===4===',
        c: '7-8-7-5-4-5-3-4-2-4-3-2-0-2-4-3-', d: '0-2-3-4-5-7-5-4-3-2-0-4-5-4-3-2-',
        e: '7=======5=======4=======3=======', f: '0=======2=======4=======5=======',
        g: '7-7-8-7-5-7-4-5-7-7-8-9-8-7-5-4-', h: '4-5-7-5-4-3-4-2-0-2-3-4-5-4-3-2-',
        i: RM.ring, j: RM.bell
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abci|b|1|0|0|0|1',
        'eefe|g|1|0|0|0|1', 'cdcd|g|1|0|0|1|1',
        'ghgh|g|1|0|0|1|1', 'efee|g|1|0|0|0|1',
        'eiei|k|0|1|0|0|1', 'jiji|k|0|1|0|0|1',
        'ijij|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'abcd|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'jjjj|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'fefe|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . . 0 . | . . 0 . . . 0 . . . 0 . . 12 0 .', bass2: BASS_B,
      arp: '0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3 | 0 1 2 3 4 5 4 3 2 1 0 1 2 3 4 5', arp2: ARP_E,
      arpGain: 0.034, arpOct: 12, arpTone: 'pluck', stabGain: 0.032, bassGain: 0.15, leadGain: 0.16
    }),
    // 7. BONUS 3 - GOLD RIDGE: D major, 148 bpm. 40 sections = 320 bars (8:39).
    // D A Bm G lifts to E B C#m A with clap backbeats and soaring supersaw hooks.
    makeRemix({
      name: 'GOLDEN HORIZON', bpm: 148, root: 62, mode: 'major', tone: 'super', sub: true,
      prog: 'D A Bm G D A Bm G',
      motifs: {
        a: '4===5===7===8===7===5===4===2===', b: '7===9===8===7===5===7===8===7===',
        c: '0-2-4-5-7-5-4-2-0-2-4-5-7-8-7-5-', d: '2-4-5-7-8-7-5-4-2-4-5-7-8-9-8-7-',
        e: '7=======8=======9=======8=======', f: '0=======4=======5=======7=======',
        g: '7=8=9=8=7=5=7=8=9=8=7=5=4=5=7=8=', h: '9===8===7===8===9===7===8===7===',
        i: RM.wave, j: RM.sky
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aabb|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abac|b|1|0|0|0|1',
        'cdcd|g|1|0|0|1|1', 'abgh|g|1|0|0|1|1',
        'eefe|g|1|0|0|0|1', 'ghgh|g|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'eefe|k|0|1|0',
        'igig|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdab|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'fefe|k|0|1|2',
        'ijij|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'eiei|f|1|1|0|0|1', 'fefe|f|1|1|0|0|1',
        'fefe|k|0|1|0|0|1', 'eefe|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . 0 . 12 . 7 12 .', bass2: BASS_C,
      arp: '0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_D,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.033, bassGain: 0.15, leadGain: 0.165
    }),
    // 8. BONUS 4 - STORM COAST: C minor, 152 bpm. 40 sections = 320 bars (8:25).
    // Cm Ab Eb Bb lifts to Dm Bb F C with driving 16th hooks and a big peak.
    makeRemix({
      name: 'THUNDERBOLT', bpm: 152, root: 60, mode: 'minor', tone: 'super', sub: true,
      prog: 'Cm Ab Eb Bb Cm Ab Eb Bb',
      motifs: {
        a: '4===7===8===7===5===4===5===7===', b: '7===9===8===7===5===7===8===7===',
        c: '0-2-4-5-7-5-4-2-0-2-4-5-7-8-7-5-', d: '2-4-5-7-8-7-5-4-2-4-5-7-8-9-8-7-',
        e: '9===8===7===8===9===8===7===5===', f: '7=======8=======9=======8=======',
        g: '7-7-8-7-5-7-8-7-4-5-7-8-9-8-7-5-', h: '9-8-7-5-4-5-7-8-9-8-7-5-4-3-2-4-',
        i: RM.climb, j: RM.keys
      },
      sections: [
        'aaaa|i|0|0|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|1|0|0|0|1', 'acac|b|1|0|0|0|1',
        'cdcd|g|1|0|0|1|1', 'abgh|g|1|0|0|1|1',
        'eefe|g|1|0|0|0|1', 'ghgh|g|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'ijij|k|0|1|0|0|1',
        'igig|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdab|p|1|0|0|1|1', 'abcd|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'jiji|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'efef|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'ijij|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . . 0 . . 7 12 .', bass2: BASS_D,
      arp: '0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3 | 0 1 2 3 4 5 4 3 2 1 0 1 2 3 4 5', arp2: ARP_C,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.033, bassGain: 0.155, leadGain: 0.16
    }),
    // 9. ENDING: C major, 138 bpm. 44 sections = 352 bars (10:12). C G Am F
    // lifts to D A Bm G for the long finale: an extra peak, a final groove and
    // a soft pad outro.
    makeRemix({
      name: 'DAWN BREAKER', bpm: 138, root: 60, mode: 'major', tone: 'super', sub: true,
      prog: 'C G Am F C G Am F',
      motifs: {
        a: '0===4===5===4===2===4===5===7===', b: '7===9===8===7===5===7===8===7===',
        c: '4===5===7===5===4===2===4===5===', d: '9===8===7===5===7===8===9===8===',
        e: '7=======9=======5=======4=======', f: '2=======4=======5=======7=======',
        g: '7=9=8=7=9=8=7=5=7=8=9=8=7=5=4=5=', h: '9===8===9===7===8===9===8===7===',
        i: RM.bell, j: RM.ring
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abci|b|1|0|0|0|1',
        'eefe|g|1|0|0|0|1', 'cdcd|g|1|0|0|1|1',
        'ghgh|g|1|0|0|1|1', 'efee|g|1|0|0|0|1',
        'eiei|k|0|1|0|0|1', 'ijij|k|0|1|0|0|1',
        'igig|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'abcd|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'jjjj|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'fefe|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|g|1|0|2|0|1', 'cdef|g|1|0|2|1|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . . 0 . | . . 0 . . . 0 . . . 0 . . 12 0 .', bass2: BASS_B,
      arp: '0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_E,
      arpGain: 0.032, arpOct: 12, arpTone: 'saw', stabGain: 0.03, bassGain: 0.15, leadGain: 0.17
    }),
    // 10. TIME TRAVEL - PAST: D major, 132 bpm. 40 sections = 320 bars (9:42).
    // D Bm G A lifts to E C#m A B: a warm sunset synthwave for the old world,
    // with four-on-the-floor and drive kits, plush pads and pluck arps.
    makeRemix({
      name: 'GOLDEN HOUR', bpm: 132, root: 62, mode: 'major', tone: 'super', sub: true,
      prog: 'D Bm G A D Bm G A',
      motifs: {
        a: '7-8-7-5-4-5-7-8-9-8-7-5-4-2-4-5-', b: '4===5===7===8===7===5===4===2===',
        c: '0-4-7-8-7-4-0-4-7-9-8-7-5-4-2-0-', d: '9-8-7-8-9-7-5-7-8-9-8-7-5-4-5-7-',
        e: '7=======9=======8=======7=======', f: '4=======5=======7=======8=======',
        g: '7-8-9-8-7-5-7-8-9-8-7-5-4-5-7-8-', h: '9===7===8===9===7===5===4===2===',
        i: RM.wave, j: RM.bell
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abci|b|1|0|0|0|1',
        'cdcd|f|1|0|0|1|1', 'cdab|f|1|0|0|1|1',
        'efef|d|1|0|0|0|1', 'ghgh|d|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'eefe|k|0|1|0',
        'igig|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|d|1|0|0|1|1', 'ghij|d|1|0|0|1|1',
        'abcd|d|1|0|0|1|1', 'abgh|d|1|0|0|1|1',
        'cdcd|f|1|0|2|0|1', 'eief|f|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'fefe|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|d|1|0|2|1|1', 'cdcd|d|1|0|2|1|1',
        'ghij|d|1|0|2|1|1', 'abcd|d|1|0|2|1|1',
        'efef|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|d|1|0|2|1|1', 'ghij|d|1|0|2|1|1',
        'abcd|d|1|0|2|1|1', 'abgh|d|1|0|2|1|1',
        'cdgh|f|1|0|2|1|1', 'eief|f|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . 0 . . . . 0 . . 12 0 . | . . 0 . . 0 . . . . 0 . 12 7 0 .', bass2: BASS_B,
      arp: '0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_B,
      arpGain: 0.035, arpOct: 12, arpTone: 'pluck', stabGain: 0.031, bassGain: 0.155, leadGain: 0.165
    }),
    // 11. TIME TRAVEL - GOOD FUTURE: E major, 146 bpm. 40 sections = 320 bars
    // (8:46). E B C#m A lifts to F# C# D#m B: the brightest trance in the set,
    // with soaring supersaw peaks, sky-high plucks and glassy pads.
    makeRemix({
      name: 'CRYSTAL PARADISE', bpm: 146, root: 64, mode: 'major', tone: 'super', sub: true,
      prog: 'E B C#m A E B C#m A',
      motifs: {
        a: '4===5===7===9===8===7===5===4===', b: '7-9-8-7-9-8-7-5-7-8-9-8-7-5-4-5-',
        c: '0-4-7-8-9-8-7-4-0-4-7-8-9-7-5-4-', d: '9===8===7===8===9===8===7===5===',
        e: '9=======8=======7=======5=======', f: '4=======7=======9=======8=======',
        g: '7=9=8=7=5=7=8=9=8=7=5=4=5=7=8=9=', h: '9===9===8===8===7===7===5===5===',
        i: RM.sky, j: RM.ring
      },
      sections: [
        'aaaa|i|0|1|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|0|1|0|0|1', 'abci|b|1|0|0|0|1',
        'cdcd|g|1|0|0|1|1', 'cdab|g|1|0|0|1|1',
        'efef|g|1|0|0|0|1', 'ghgh|g|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'eefe|k|0|1|0',
        'igig|b|0|1|0|0|1', 'igig|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdab|p|1|0|0|1|1', 'abgh|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'fefe|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abcd|p|1|0|2|1|1',
        'efef|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . . 0 . . 7 12 .', bass2: BASS_C,
      arp: '0 1 2 3 4 5 4 3 0 1 2 3 4 5 4 3 | 0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3', arp2: ARP_E,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.033, bassGain: 0.156, leadGain: 0.164
    }),
    // 12. TIME TRAVEL - BAD FUTURE: D minor, 152 bpm. 40 sections = 320 bars
    // (8:25). Dm Bb Gm A lifts to Em C Am B: a hard, fast drive with FM square
    // leads, drive kits and storming peaks for the ruined world.
    makeRemix({
      name: 'IRON ECLIPSE', bpm: 152, root: 62, mode: 'minor', tone: 'sq', sub: true,
      prog: 'Dm Bb Gm A Dm Bb Gm A',
      motifs: {
        a: '0===3===5===4===3===5===4===2===', b: '7-8-7-5-4-5-3-4-2-4-3-2-0-2-4-3-',
        c: RM.lift, d: '0-3-5-7-8-7-5-3-0-3-5-7-8-9-8-7-',
        e: '4===5===7===6===5===4===3===4===', f: '7=======8=======9=======8=======',
        g: '7=7=8=7=5=7=4=5=7=7=8=9=8=7=5=4=', h: '9===8===7===8===9===7===5===4===',
        i: RM.climb, j: RM.keys
      },
      sections: [
        'aaaa|i|0|0|0|0|1', 'aiai|i|0|1|0|0|1',
        'abab|b|1|0|0|0|1', 'abci|b|1|0|0|0|1',
        'cdcd|d|1|0|0|1|1', 'abgh|d|1|0|0|1|1',
        'efef|d|1|0|0|0|1', 'ghgh|d|1|0|0|1|1',
        'eiei|k|0|1|0|0|1', 'eefe|k|0|1|0',
        'igig|b|0|1|0|0|1', 'jiji|b|1|0|0|0|1',
        'iijj|p|1|0|0|1|1', 'ghij|p|1|0|0|1|1',
        'cdab|p|1|0|0|1|1', 'abcd|p|1|0|0|1|1',
        'cdcd|g|1|0|2|0|1', 'eief|g|1|0|2|0|1',
        'fefe|k|0|1|2|0|1', 'jiji|k|0|1|2',
        'jiji|b|0|1|2|0|1', 'jiji|b|1|0|2|0|1',
        'iigh|p|1|0|2|1|1', 'cdcd|p|1|0|2|1|1',
        'ghij|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'efef|f|1|1|0|0|1', 'ghgh|f|1|1|0|0|1',
        'eefe|k|0|1|0', 'jeje|k|0|1|2|0|1',
        'jiji|b|0|1|2|0|1', 'ijij|b|1|0|2|0|1',
        'iijj|p|1|0|2|1|1', 'ghij|p|1|0|2|1|1',
        'abcd|p|1|0|2|1|1', 'abgh|p|1|0|2|1|1',
        'cdgh|g|1|0|2|1|1', 'eief|g|1|0|2|0|1',
        'ijij|k|0|1|2|0|1', 'eefe|k|0|1|2'
      ],
      bass: '. . 0 . . . 0 . . . 0 . . 0 12 . | . . 0 . . . 0 . . 0 . 12 . 7 12 .', bass2: BASS_D,
      arp: '0 2 1 3 2 4 3 5 4 3 2 1 0 2 1 3 | 0 1 2 3 4 5 4 3 2 1 0 1 2 3 4 5', arp2: ARP_C,
      arpGain: 0.034, arpOct: 12, arpTone: 'saw', stabGain: 0.035, bassGain: 0.16, leadGain: 0.154
    })
  ];

  class ChipAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.paused = false;
      this.musicPlaying = false;
      this.timer = null;
      this.step = 0;
      this.nextNoteTime = 0;
      this.song = null;
      this.songIndex = 0;
      this.playlist = [];
      this.playlistPos = 0;
      this.trackCount = SONGS.length;   // 13: TITLE, 4 MAIN, 4 BONUS, ENDING, PAST, GOOD FUTURE, BAD FUTURE
      this.endingTrack = 9;
      this.eraTracks = { past: 10, good: 11, bad: 12 };   // time-travel themes
      this.leadBus = null;
      this.padBus = null;
      this.delay = null;
      this.engineOsc = [];
      this.engineFilter = null;
      this.engineGain = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.limiter = null;
      this.noiseBuf = null;
      this.sirenOsc = null;
      this.sirenGain = null;
      this.sirenFilter = null;
      this.ambGain = null; this.ambHiss = null; this.ambWind = null; this.tireNoise = null;
      this.musicSlider = 0.8; this.sfxSlider = 0.8; this.turboLayer = false;
      // Bus levels. A gentle limiter after the master catches crash + music peaks.
      this.masterVol = 0.9;
      this.musicVol = 0.84;
      this.sfxVol = 1.0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended' && !this.muted) this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch (e) {
        this.ctx = null;
        return;
      }
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.masterVol;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.knee.value = 9;
      limiter.ratio.value = 10;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.16;
      this.master.connect(limiter);
      limiter.connect(ctx.destination);
      this.limiter = limiter;

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicVol * this.musicSlider;
      this.musicGain.connect(this.master);

      // Lead echo: leadBus -> dotted-8th delay -> warm feedback loop -> music bus.
      this.leadBus = ctx.createGain();
      this.leadBus.gain.value = 1;
      this.leadBus.connect(this.musicGain);
      this.delay = ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.3;
      const dfilt = ctx.createBiquadFilter();
      dfilt.type = 'lowpass';
      dfilt.frequency.value = 2400;
      const dfb = ctx.createGain();
      dfb.gain.value = 0.3;
      const dsend = ctx.createGain();
      dsend.gain.value = 0.3;
      this.leadBus.connect(dsend);
      dsend.connect(this.delay);
      this.delay.connect(dfilt);
      dfilt.connect(dfb);
      dfb.connect(this.delay);
      dfilt.connect(this.musicGain);

      // Warm low-passed bus for the ambient jungle pads.
      this.padBus = ctx.createBiquadFilter();
      this.padBus.type = 'lowpass';
      this.padBus.frequency.value = 1700;
      this.padBus.Q.value = 0.5;
      this.padBus.connect(this.musicGain);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol * this.sfxSlider;
      this.sfxGain.connect(this.master);

      // Shared white-noise buffer for drums and crashes.
      const len = Math.floor(ctx.sampleRate * 0.6);
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      // Weather sound beds and tire noise: looping noise through filters on the SFX bus.
      const alen = Math.floor(ctx.sampleRate * 2.2);
      const ambBuf = ctx.createBuffer(1, alen, ctx.sampleRate);
      const adata = ambBuf.getChannelData(0);
      for (let i = 0; i < alen; i++) adata[i] = Math.random() * 2 - 1;
      this.ambGain = ctx.createGain(); this.ambGain.gain.value = 1; this.ambGain.connect(this.sfxGain);
      const mkLoop = (type, freq, q) => {
        const src = ctx.createBufferSource(); src.buffer = ambBuf; src.loop = true;
        const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = ctx.createGain(); g.gain.value = 0;
        src.connect(f); f.connect(g); g.connect(this.ambGain);
        src.start();
        return { f: f, g: g };
      };
      this.ambHiss = mkLoop('highpass', 1600, 0.4);
      this.ambWind = mkLoop('lowpass', 340, 0.9);
      this.tireNoise = mkLoop('bandpass', 2100, 1.3);

      // Engine drone: two detuned oscillators through a low-pass filter.
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 360;
      filt.Q.value = 1.6;
      filt.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineFilter = filt;
      for (let i = 0; i < 2; i++) {
        const o = ctx.createOscillator();
        o.type = i === 0 ? 'sawtooth' : 'square';
        o.frequency.value = 55 + i * 2;
        o.detune.value = i === 0 ? -5 : 7;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.55 : 0.22;
        o.connect(g);
        g.connect(filt);
        o.start();
        this.engineOsc.push(o);
      }

      // Police siren: a two-tone square wave behind a low-pass filter. The game
      // raises its volume when a cruiser is near and drops it to zero otherwise.
      this.sirenGain = ctx.createGain();
      this.sirenGain.gain.value = 0;
      const sfilt = ctx.createBiquadFilter();
      sfilt.type = 'lowpass';
      sfilt.frequency.value = 1700;
      sfilt.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxGain);
      this.sirenFilter = sfilt;
      const so = ctx.createOscillator();
      so.type = 'square';
      so.frequency.value = 700;
      so.connect(sfilt);
      so.start();
      this.sirenOsc = so;
    }

    ensure() {
      if (!this.ctx) this.init();
      if (this.ctx && this.ctx.state === 'suspended' && !this.muted) this.ctx.resume();
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.ctx && this.master) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, this.ctx.currentTime, 0.02);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    setPaused(p) {
      this.paused = !!p;
      if (this.ctx && this.musicGain) {
        this.musicGain.gain.setTargetAtTime(this.paused ? 0 : this.musicVol * this.musicSlider, this.ctx.currentTime, 0.03);
      }
    }

    // Player volume sliders, 0..1 each (options panel). Stored before the audio
    // context starts and applied straight away when it already exists.
    setVolumes(m, s) {
      this.musicSlider = Math.max(0, Math.min(1, m));
      this.sfxSlider = Math.max(0, Math.min(1, s));
      if (this.ctx) {
        const now = this.ctx.currentTime;
        if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.paused || this.muted ? 0 : this.musicVol * this.musicSlider, now, 0.03);
        if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(this.sfxVol * this.sfxSlider, now, 0.03);
      }
    }

    // ---------- low-level voices ----------
    voice(midi, when, dur, o) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      o = o || {};
      const f = mtof(midi);
      const osc = ctx.createOscillator();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(f, when);
      if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(mtof(o.slideTo), when + dur);
      if (o.detune) osc.detune.setValueAtTime(o.detune, when);

      const g = ctx.createGain();
      const gain = o.gain == null ? 0.08 : o.gain;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(gain, when + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(o.cutoff || 5200, when);
      if (o.cutoffTo) filt.frequency.exponentialRampToValueAtTime(o.cutoffTo, when + dur);

      osc.connect(g);
      g.connect(filt);
      const dest = o.bus || this.musicGain;
      if (o.pan && ctx.createStereoPanner) {
        const pn = ctx.createStereoPanner();
        pn.pan.value = o.pan;
        filt.connect(pn);
        pn.connect(dest);
      } else {
        filt.connect(dest);
      }

      if (o.fm) {
        const mod = ctx.createOscillator();
        mod.type = 'square';
        mod.frequency.setValueAtTime(f * (o.ratio || 2), when);
        const mg = ctx.createGain();
        mg.gain.setValueAtTime(f * (o.index || 1.2), when);
        mg.gain.exponentialRampToValueAtTime(f * 0.04, when + dur);
        mod.connect(mg);
        mg.connect(osc.frequency);
        mod.start(when);
        mod.stop(when + dur + 0.03);
      }
      if (o.vibrato) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 6.2;
        const lg = ctx.createGain();
        lg.gain.value = f * 0.007;
        lfo.connect(lg);
        lg.connect(osc.frequency);
        lfo.start(when);
        lfo.stop(when + dur + 0.03);
      }
      osc.start(when);
      osc.stop(when + dur + 0.04);
    }

    noise(when, dur, gain, type, freq, bus, freqTo) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = type || 'highpass';
      f.frequency.setValueAtTime(freq || 3000, when);
      if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, when + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(f);
      f.connect(g);
      g.connect(bus || this.musicGain);
      src.start(when, Math.random() * 0.2);
      src.stop(when + dur + 0.02);
    }

    sweep(fromMidi, toMidi, dur, o) {
      if (!this.ctx) return;
      o = o || {};
      const ctx = this.ctx;
      const when = ctx.currentTime + 0.005;
      const f0 = mtof(fromMidi), f1 = mtof(toMidi);
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sawtooth';
      osc.frequency.setValueAtTime(f0, when);
      osc.frequency.exponentialRampToValueAtTime(f1, when + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(o.gain == null ? 0.12 : o.gain, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(o.cutoff || 1800, when);
      filt.frequency.exponentialRampToValueAtTime(o.cutoffTo || 4200, when + dur);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(when);
      osc.stop(when + dur + 0.03);
    }
    // ---------- music ----------
    // Playlist: the requested track plays first, then every other song in order,
    // wrapping around, so all songs play before any song repeats.
    buildPlaylist(trackIdx) {
      const n = SONGS.length;
      const idx = (((trackIdx | 0) % n) + n) % n;
      this.playlist = [];
      for (let k = 0; k < n; k++) this.playlist.push((idx + k) % n);
      this.playlistPos = 0;
    }

    loadPlaylistTrack(idx) {
      this.songIndex = idx;
      this.song = SONGS[idx];
      this.step = 0;
      if (this.delay && this.ctx) {
        this.delay.delayTime.setTargetAtTime(Math.min(0.9, (60 / this.song.bpm) * 0.75), this.ctx.currentTime + 0.05, 0.04);
      }
    }

    // Start a playlist at trackIdx (0 title, 1..4 main, 5..8 bonus, 9 ending).
    startMusic(trackIdx) {
      this.ensure();
      if (!this.ctx) return;
      this.buildPlaylist(trackIdx);
      this.loadPlaylistTrack(this.playlist[0]);
      const now = this.ctx.currentTime;
      this.nextNoteTime = now + 0.08;
      this.musicPlaying = true;
      this.paused = false;
      if (this.delay) this.delay.delayTime.setValueAtTime(Math.min(0.9, (60 / this.song.bpm) * 0.75), now);
      this.musicGain.gain.setTargetAtTime(this.musicVol * this.musicSlider, now, 0.03);
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(() => this.scheduler(), 25);
      this.scheduler();
    }

    stopMusic() {
      this.musicPlaying = false;
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    }

    scheduler() {
      if (!this.ctx || !this.musicPlaying || this.muted || !this.song) return;
      const now = this.ctx.currentTime;
      if (this.nextNoteTime < now - 0.25) this.nextNoteTime = now + 0.06;
      const SONG_STEPS = this.song.bars * 16;
      while (this.nextNoteTime < now + 0.14) {
        if (this.step >= SONG_STEPS) {
          // End of the song: move to the next playlist track without a gap.
          this.playlistPos = (this.playlistPos + 1) % this.playlist.length;
          this.loadPlaylistTrack(this.playlist[this.playlistPos]);
        }
        const stepDur = 60 / this.song.bpm / 4;
        if (!this.paused) this.scheduleStep(this.step, this.nextNoteTime, stepDur);
        this.nextNoteTime += stepDur;
        this.step++;
      }
    }

    scheduleStep(globalStep, t, sd) {
      const song = this.song;
      if (!song) return;
      const bars = song.bars;
      const bar = Math.floor(globalStep / 16) % bars;
      const st = globalStep % 16;
      const sec = Math.floor(bar / 8) % song.kits.length;
      const ch = song._chords[bar % song._chords.length];
      const v = ch.v, pc = ch.pc;
      const kit = DRUM_KITS[song.kits[sec]] || DRUM_KITS.drive;
      const peak = !!song.peaks[sec];
      const calm = song.kits[sec] === 'tbreak';

      // ---- drums ----
      const kc = kit.kick[st];
      if (kc === 'x') this.kick(t, (st === 0 || st === 8) ? 0.27 : 0.21);
      else if (kc === 'X') this.kick(t, 0.30);
      const sc = kit.snare[st];
      if (sc === 'x' || sc === 'X') this.snare(t, sc === 'X' ? 0.20 : ((st === 4 || st === 12) ? 0.17 : 0.10), peak || sec === 1);
      else if (sc === 'g') this.snare(t, 0.055, false);
      const hc = kit.hat[st];
      if (hc === 'x') this.hat(t, st % 4 === 0 ? 0.052 : 0.036, false);
      else if (hc === 'o') this.hat(t, 0.05, true);
      if (kit.open && (kit.open[st] === 'x' || kit.open[st] === 'o')) this.hat(t, 0.055, true);
      if (kit.clap && kit.clap[st] === 'x') this.clap(t, 0.065);
      if (kit.ride && kit.ride[st] === 'x') this.ride(t, st % 4 === 0 ? 0.045 : 0.032);
      // build-up fills at the end of every 8-bar section, then a crash on the next
      if (bar % 8 === 7 && kit.fill) {
        const fc = kit.fill[st];
        if (fc === 'x') this.snare(t, 0.16, false);
        else if (fc === 'g') this.snare(t, 0.06, false);
        else if (fc === 't') this.tom(t, 0.20, 175);
        else if (fc === 'T') this.tom(t, 0.24, 125);
      }
      if (bar % 8 === 0 && st === 0) this.crash(t, 0.11);
      if (bar % 8 === 7 && st === 8) this.riser(t, sd * 8, calm ? 0.04 : 0.06);

      // ---- FM synth bass: accents on the beat, a longer gate on the 7th step ----
      const bassArr = song.bassSets[song.secBass[sec]];
      const bp = bassArr[bar % bassArr.length];
      const bn = bp[st];
      if (bn != null) {
        const note = 36 + pc + bn;
        const acc = (st % 4 === 0) ? 1 : 0.84;
        const gate = sd * (st % 8 === 6 ? 1.6 : 0.92);
        this.bass(note, t, gate, song.bassGain * acc);
        if (song.sub) this.sub(note - 12, t, sd * 1.8, 0.08 * acc);
      }

      // ---- 16th-note chord-tone arpeggio through the echo bus ----
      const arpArr = song.arpSets[song.secArp[sec]];
      const ap = arpArr[bar % arpArr.length];
      const ai = ap[st];
      if (ai != null) {
        const an = v[ai % v.length] + 12 * Math.floor(ai / v.length) + song.arpOct;
        const ag = song.arpGain * (calm ? 1.15 : peak ? 1.1 : 1) * (st % 4 === 0 ? 1.12 : 0.9);
        if (song.arpTone === 'pluck') this.pluck(an, t, sd * 1.5, ag, st % 2 ? -0.35 : 0.35);
        else this.sawArp(an, t, sd * 1.5, ag, st % 2 ? -0.35 : 0.35);
      }

      // ---- FM brass chord stabs ----
      if (kit.stab && kit.stab[st] === 'x') {
        const g = song.stabGain * (peak ? 1.25 : 1) * (calm ? 0.7 : 1);
        const d = (st === 0 || st === 8) ? sd * 2.2 : sd * 1.3;
        this.brass(v[0], t, d, g, -0.28);
        this.brass(v[2], t, d, g * 0.85, 0.28);
        this.brass(v[3], t, d, g * 0.8, 0.1);
      }

      // ---- pad swell in breakdowns ----
      if (song.pad[sec] && st === 0) {
        const dur = sd * 16 * 1.05;
        this.pad(v[0], t, dur, 0.022);
        this.pad(v[1] + 12, t, dur, 0.015);
        this.pad(v[2] + 12, t, dur, 0.013);
        this.pad(v[3] + 12, t, dur, 0.012);
      }

      // ---- lead melody: 16th grid, '=' holds a note, octave double in big parts ----
      const li = bar * 16 + st;
      const ln = song.lead[li];
      if (ln > 0) {
        let len = 1;
        while (li + len < song.lead.length && song.lead[li + len] === -1) len++;
        const ld = sd * (len > 1 ? len * 0.97 : 1.9);
        const lg = song.leadGain * (calm ? 0.82 : 1);
        this.lead(ln, t, ld, lg, 0, song.tone);
        if (song.harm[sec]) this.lead(ln - 12, t, ld * 0.94, 0.05, -0.25, song.tone);
        if (peak) this.lead(ln + 12, t, ld * 0.9, 0.045, 0.25, song.tone);
      }

      // ---- turbo layer: octave lead, shimmer arp and extra hats while the rocket burns ----
      if (this.turboLayer) {
        if (ln > 0) this.lead(ln + 12, t, sd * 1.5, 0.07, 0, 'sq');
        this.sawArp(v[(st * 3) % v.length] + 24, t, sd * 1.2, 0.045, 0);
        if (st % 2 === 1) this.hat(t, 0.034, false);
      }
    }

    // Slow, lush pad voice: two detuned saws and a triangle through a warm
    // low-pass bus, with a soft swell in and a long fade out.
    pad(midi, t, dur, gain) {
      if (!this.ctx) return;
      const ctx = this.ctx, f = mtof(midi);
      const harm = [[-9, 'sawtooth', 0.45], [9, 'sawtooth', 0.45], [0, 'triangle', 0.6]];
      for (const [det, type, w] of harm) {
        const o = ctx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f, t); o.detune.setValueAtTime(det, t);
        const g = ctx.createGain();
        const peak = gain * w;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + Math.min(0.32, dur * 0.3));
        g.gain.setValueAtTime(peak, t + dur * 0.68);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.padBus || this.musicGain);
        o.start(t); o.stop(t + dur + 0.05);
      }
    }

    // Deep sub bass: a clean sine with a quiet second harmonic so the line
    // still reads on small speakers.
    sub(midi, t, dur, gain) {
      if (!this.ctx) return;
      const ctx = this.ctx, f = mtof(Math.max(24, midi));
      for (const [mult, type, w] of [[1, 'sine', 1], [2, 'triangle', 0.2]]) {
        const o = ctx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f * mult, t);
        const g = ctx.createGain();
        const peak = gain * w;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.02);
        g.gain.setValueAtTime(peak, t + Math.max(0.04, dur - 0.07));
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.musicGain);
        o.start(t); o.stop(t + dur + 0.03);
      }
    }

    bass(midi, t, dur, gain) {
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain, cutoff: 1300, cutoffTo: 230, fm: true, ratio: 1, index: 2.2 });
      this.voice(midi, t, dur * 0.85, { type: 'square', gain: gain * 0.35, cutoff: 900, cutoffTo: 200, detune: 5 });
    }
    // Short detuned saw arp voice with a bright filter snap.
    sawArp(midi, t, dur, gain, pan) {
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain, cutoff: 4600, cutoffTo: 1300, detune: -6, bus: this.leadBus, pan: pan || 0 });
      this.voice(midi + 12, t, dur * 0.55, { type: 'square', gain: gain * 0.32, cutoff: 5600, cutoffTo: 2000, bus: this.leadBus, pan: -(pan || 0) });
    }
    // Short FM pluck arp voice (bouncy songs).
    pluck(midi, t, dur, gain, pan) {
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain, cutoff: 5200, cutoffTo: 1400, fm: true, ratio: 2, index: 0.8, bus: this.leadBus, pan: pan || 0 });
      this.voice(midi + 12, t, dur * 0.5, { type: 'square', gain: gain * 0.3, cutoff: 6400, cutoffTo: 2200, bus: this.leadBus, pan: -(pan || 0) });
    }
    // Lead voice in two flavours: 'super' wide trance supersaw, and the square
    // flavour for the turbo layer. Both feed the dotted-8th echo bus.
    lead(midi, t, dur, gain, pan, tone) {
      const p = pan || 0;
      if (tone === 'super') {
        // Trance supersaw: three detuned saws spread across the stereo field
        // plus a square for bite.
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.6, cutoff: 6800, cutoffTo: 4200, detune: -12, vibrato: true, bus: this.leadBus, pan: p - 0.3 });
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.6, cutoff: 6600, cutoffTo: 4200, detune: 11, bus: this.leadBus, pan: p + 0.3 });
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.5, cutoff: 5400, cutoffTo: 3400, detune: 0, bus: this.leadBus, pan: p });
        this.voice(midi, t, dur * 0.95, { type: 'square', gain: gain * 0.28, cutoff: 4200, cutoffTo: 2800, bus: this.leadBus, pan: -p });
      } else {
        this.voice(midi, t, dur, { type: 'square', gain: gain, cutoff: 5400, cutoffTo: 3000, fm: true, ratio: 2.005, index: 0.95, vibrato: true, bus: this.leadBus, pan: p });
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.4, cutoff: 3600, cutoffTo: 2200, detune: 6, bus: this.leadBus, pan: -p * 0.7 });
      }
    }
    // FM brass stab: two detuned saws with a fast filter snap.
    brass(midi, t, dur, gain, pan) {
      const p = pan || 0;
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain, cutoff: 3200, cutoffTo: 900, detune: -5, fm: true, ratio: 1, index: 0.7, pan: p });
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.6, cutoff: 2800, cutoffTo: 800, detune: 7, pan: -p });
    }
    // Hand clap on the backbeat: two short band-passed noise bursts.
    clap(t, gain) {
      this.noise(t, 0.09, gain, 'bandpass', 1500);
      this.noise(t + 0.012, 0.11, gain * 0.7, 'bandpass', 1900);
    }
    // Ride cymbal tick.
    ride(t, gain) {
      this.noise(t, 0.06, gain, 'highpass', 5600);
    }
    // Section riser: band-passed noise sweeping up into the next part.
    riser(t, dur, gain) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5200, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
      src.connect(f); f.connect(g); g.connect(this.musicGain);
      src.start(t, Math.random() * 0.1); src.stop(t + dur + 0.05);
    }
    hat(t, gain, open) {
      this.noise(t, open ? 0.16 : 0.03, gain, 'highpass', open ? 6200 : 8200);
    }
    crash(t, gain) {
      this.noise(t, 0.7, gain, 'highpass', 4800);
    }
    tom(t, gain, freq) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq || 160, t);
      o.frequency.exponentialRampToValueAtTime((freq || 160) * 0.55, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g); g.connect(this.musicGain);
      o.start(t); o.stop(t + 0.19);
    }

    kick(t, gain) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(155, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.13);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g);
      g.connect(this.musicGain);
      o.start(t);
      o.stop(t + 0.18);
      // tiny beater click so the kick cuts through the mix on small speakers
      this.noise(t, 0.012, gain * 0.1, 'highpass', 1800);
    }

    snare(t, gain, gated) {
      if (!this.ctx) return;
      this.noise(t, gated ? 0.22 : 0.13, gain, 'bandpass', 1900);
      if (gated) this.noise(t + 0.01, 0.24, gain * 0.32, 'highpass', 3400);
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain * 0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g);
      g.connect(this.musicGain);
      o.start(t);
      o.stop(t + 0.12);
    }

    // ---------- sound effects ----------
    sfxStart() { this.sfxNotes([[69, 0, .1], [72, .11, .1], [76, .22, .1], [81, .33, .24]], 'square', .2, { cutoff: 4000, index: 0.5 }); }
    sfxTurbo() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + 0.005;
      // Low thump + filtered whoosh + noise blast: a rocket burst, not a high squeal.
      this.sweep(38, 28, 0.34, { type: 'sine', gain: 0.26, cutoff: 500, cutoffTo: 180 });
      this.sweep(45, 80, 0.65, { type: 'sawtooth', gain: 0.16, cutoff: 650, cutoffTo: 3200 });
      this.noise(now, 0.58, 0.11, 'bandpass', 1400, this.sfxGain);
    }
    sfxPass() { this.sfxNotes([[84, 0, .05], [88, .05, .08]], 'square', .16, { cutoff: 3600, index: 0.3 }); }
    sfxWarn() { this.sfxNotes([[86, 0, .085], [86, .16, .085]], 'square', .2, { cutoff: 3600, index: 0.35 }); }
    sfxJump() { if (this.ctx) this.sweep(48, 82, 0.32, { type: 'square', gain: 0.18, cutoff: 1300, cutoffTo: 3600 }); }
    // Rolling thunder for the storm weather: four low noise rumbles and a falling sub.
    // Kept a little under the music so it rumbles without burying the engine and siren.
    sfxThunder() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.noise(now, 0.42, 0.36, 'lowpass', 150, this.sfxGain);
      this.noise(now + 0.22, 0.4, 0.26, 'lowpass', 120, this.sfxGain);
      this.noise(now + 0.46, 0.4, 0.17, 'lowpass', 95, this.sfxGain);
      this.noise(now + 0.72, 0.4, 0.10, 'lowpass', 80, this.sfxGain);
      this.sweep(36, 21, 1.15, { type: 'sine', gain: 0.23, cutoff: 320, cutoffTo: 80 });
    }
    sfxLand() { if (this.ctx) { this.noise(this.ctx.currentTime, 0.14, 0.24, 'lowpass', 380, this.sfxGain); this.sweep(38, 28, 0.17, { type: 'sine', gain: 0.26 }); } }
    sfxCrash() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.noise(now, 0.5, 0.42, 'lowpass', 1200, this.sfxGain);
      this.sweep(55, 24, 0.55, { type: 'sawtooth', gain: 0.26, cutoff: 2400, cutoffTo: 300 });
      this.sfxNotes([[50, 0.02, .08], [45, 0.1, .12]], 'square', .12, { cutoff: 3000, index: 0.5 });
    }
    sfxStageClear() { this.sfxNotes([[72, 0, .12], [76, .12, .12], [79, .24, .12], [84, .36, .15], [88, .52, .36]], 'square', .22, { cutoff: 4200, index: 0.45 }); }
    sfxGameOver() { this.sfxNotes([[69, 0, .22], [65, .24, .22], [62, .48, .22], [57, .72, .52]], 'sawtooth', .25, { cutoff: 2400, index: 0.45 }); }
    sfxWin() {
      this.sfxNotes([[72, 0, .12], [76, .12, .12], [79, .24, .12], [84, .36, .12], [88, .48, .12], [91, .6, .15], [96, 0.78, .72]], 'square', .22, { cutoff: 3800, index: 0.35 });
      this.sfxNotes([[48, 0, .5], [53, .5, .5], [60, 1.0, .5]], 'sawtooth', .14, { cutoff: 900, index: 0.4 });
    }
    // Near-miss whoosh: a band-passed noise sweep that rises and falls past the car.
    // It has to read clearly over the music, so it is the loudest short noise effect.
    sfxWhoosh(oncoming) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.noise(now, 0.3, 0.72, 'bandpass', oncoming ? 1100 : 700, this.sfxGain, oncoming ? 2600 : 3400);
      this.sweep(oncoming ? 64 : 52, oncoming ? 46 : 38, 0.24, { type: 'triangle', gain: 0.20, cutoff: 1400, cutoffTo: 600 });
    }
    // Two-beep horn from a car the player cuts off.
    sfxHorn() {
      this.sfxNotes([[60, 0, .13], [64, 0, .13], [60, .19, .17], [64, .19, .17]], 'square', .115, { cutoff: 1700, index: 0.5, ratio: 1.5 });
    }
    // Checkpoint cleared: a bright rising three-note chime.
    sfxCheckpoint() { this.sfxNotes([[76, 0, .07], [81, .07, .07], [88, .14, .22]], 'square', .22, { cutoff: 4800, index: 0.3 }); }
    // Time pickup: a short sparkle.
    sfxPickup() { this.sfxNotes([[84, 0, .05], [88, .05, .05], [91, .1, .12]], 'square', .19, { cutoff: 4600, index: 0.3 }); }
    // Time card taken: a bright three-note chime that says the gate is armed.
    sfxCard() { this.sfxNotes([[79, 0, .06], [86, .06, .06], [91, .12, .16]], 'triangle', .24, { cutoff: 5200, fm: false }); }
    // Time gate jump: a low boom, a rising whoosh and a bright arpeggio.
    sfxTimeWarp() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + 0.005;
      this.sweep(38, 26, 0.42, { type: 'sine', gain: 0.28, cutoff: 420, cutoffTo: 140 });
      this.sweep(57, 93, 0.55, { type: 'sawtooth', gain: 0.15, cutoff: 700, cutoffTo: 5200 });
      this.noise(now, 0.5, 0.12, 'bandpass', 900, this.sfxGain, 3600);
      this.sfxNotes([[76, 0.04, .07], [81, 0.11, .07], [85, 0.18, .07], [88, 0.25, .07], [93, 0.32, .3]], 'square', .18, { cutoff: 5000, index: 0.3 });
    }
    // Taunt key: a rising slide then a falling slide, like a shouted "yee-haw".
    sfxYeehaw() {
      if (!this.ctx) return;
      this.sweep(74, 83, 0.15, { type: 'square', gain: 0.17, cutoff: 3600 });
      this.sweep(84, 67, 0.3, { type: 'square', gain: 0.17, cutoff: 3200 });
    }
    // Short pre-stage track jingle, one flavour per music track: root arpeggio up.
    sfxJingle(trackIdx) {
      const roots = [57, 64, 67, 59, 66, 62, 67, 62, 60, 60, 62, 64, 62];   // one root per track: title, main 1..4, bonus 1..4, ending, past, good, bad
      const r = roots[(((trackIdx | 0) % roots.length) + roots.length) % roots.length];
      const seq = [r, r + 4, r + 7, r + 12, r + 7, r + 12, r + 16, r + 19];
      const list = seq.map((n, k) => [n, k * 0.085, k === 7 ? 0.34 : 0.08]);
      list.push([r - 12, 0, 0.62], [r, 0, 0.62], [r + 7, 0, 0.62]);
      this.sfxNotes(list, 'square', .17, { cutoff: 4200, index: 0.35 });
    }
    // Police chase start: a four-note alarm.
    sfxChase() { this.sfxNotes([[76, 0, .09], [79, .1, .09], [76, .2, .09], [79, .3, .16]], 'square', .20, { cutoff: 3200 }); }
    sfxEscaped() { this.sfxNotes([[72, 0, .08], [76, .08, .08], [79, .16, .08], [84, .24, .24]], 'square', .22, { cutoff: 4000, index: 0.4 }); }
    // Water spray splash.
    sfxSplash() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.noise(now, 0.5, 0.5, 'lowpass', 1400, this.sfxGain, 380);
      this.noise(now + 0.02, 0.3, 0.25, 'bandpass', 2400, this.sfxGain, 700);
    }
    // Black ice slip.
    sfxIce() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.noise(now, 0.32, 0.36, 'bandpass', 2600, this.sfxGain, 900);
      this.sweep(74, 56, 0.28, { type: 'triangle', gain: 0.18, cutoff: 2400, cutoffTo: 700 });
    }
    sfxNotes(list, type, gain, o) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + 0.02;
      o = o || {};
      const fm = o.fm != null ? o.fm : (type !== 'sine' && type !== 'triangle');
      for (const n of list) {
        this.voice(n[0], now + n[1], n[2], {
          type: type || 'square', gain: gain || 0.09, cutoff: o.cutoff || 5200, cutoffTo: o.cutoffTo || 0,
          fm: fm, index: o.index != null ? o.index : 0.9, ratio: o.ratio || 2, bus: this.sfxGain
        });
      }
    }

    // Weather sound bed: hiss (rain, hail) and wind (snow, fog, dust, storm) with a slow swell.
    updateAmbience(layers, on, t) {
      if (!this.ctx || !this.ambHiss) return;
      // [hiss gain, wind gain, hiss cutoff, wind cutoff]. Every bed is set to sit
      // roughly 5-8 dB under the music, so rain, snow, storm, fog and dust all read
      // on the same footing instead of only the loud two being audible.
      const AMB = {
        rain: [0.045, 0.02, 1800, 380], storm: [0.062, 0.048, 1900, 260], snow: [0.012, 0.20, 2600, 520],
        fog: [0, 0.24, 1600, 300], dust: [0.018, 0.13, 2200, 340], leaves: [0.04, 0.06, 2400, 420], glow: [0, 0.09, 1500, 280]
      };
      let hiss = 0, wind = 0, hf = 0, wf = 0, sw = 0;
      for (const l of (layers || [])) {
        const m = AMB[l[0]]; if (!m) continue;
        const a = Math.max(0, Math.min(1, l[1]));
        hiss += m[0] * a; wind += m[1] * a; hf += m[2] * a; wf += m[3] * a; sw += a;
      }
      if (sw > 0) { hf /= sw; wf /= sw; }
      const live = on && !this.paused && !this.muted;
      const now = this.ctx.currentTime;
      const wob = 0.82 + 0.18 * Math.sin((t || 0) * 1.7);
      const swell = 0.86 + 0.14 * Math.sin((t || 0) * 0.43 + 1.1);
      this.ambHiss.g.gain.setTargetAtTime(live ? hiss : 0, now, 0.25);
      this.ambWind.g.gain.setTargetAtTime(live ? wind * wob * swell : 0, now, 0.3);
      if (sw > 0) {
        this.ambHiss.f.frequency.setTargetAtTime(hf, now, 0.4);
        this.ambWind.f.frequency.setTargetAtTime(wf * (0.9 + 0.1 * wob), now, 0.4);
      }
    }
    // Tire squeal on hard turns and on ice. level: 0..1
    setTire(level, on) {
      if (!this.ctx || !this.tireNoise) return;
      const now = this.ctx.currentTime;
      const lv = Math.max(0, Math.min(1, level || 0));
      const live = on && !this.paused && !this.muted;
      this.tireNoise.g.gain.setTargetAtTime(live ? lv * 0.10 : 0, now, 0.06);
      this.tireNoise.f.frequency.setTargetAtTime(1500 + lv * 1000, now, 0.08);
    }
    // Turbo layer flag read by the music scheduler.
    setTurbo(on) { this.turboLayer = !!on; }

    updateEngine(speedPct, turbo, offRoad, on) {
      if (!this.ctx || !this.engineOsc.length) return;
      const now = this.ctx.currentTime;
      const pct = Math.max(0, Math.min(1.25, speedPct));
      let vol = on && !this.paused && !this.muted ? 0.028 + pct * 0.068 + (turbo ? 0.032 : 0) : 0;
      if (offRoad) vol *= 1.25;
      this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
      const f = 46 + pct * 142 + (turbo ? 54 : 0) + (offRoad ? Math.sin(now * 38) * 8 : 0);
      this.engineOsc[0].frequency.setTargetAtTime(f, now, 0.04);
      this.engineOsc[1].frequency.setTargetAtTime(f * 2.005, now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(280 + pct * 950 + (turbo ? 650 : 0), now, 0.07);
    }

    // amt: 0..1 proximity of the nearest police cruiser; t: game time in seconds.
    updateSiren(amt, t) {
      if (!this.ctx || !this.sirenOsc) return;
      const now = this.ctx.currentTime;
      const a = Math.max(0, Math.min(1, amt || 0));
      const vol = a > 0.01 && !this.paused && !this.muted ? 0.008 + a * 0.032 : 0;
      this.sirenGain.gain.setTargetAtTime(vol, now, 0.08);
      // hi-lo wail, about 0.9 s per cycle
      const ph = ((t || 0) * 1.15) % 1;
      const f = ph < 0.5 ? 800 : 590;
      this.sirenOsc.frequency.setTargetAtTime(f, now, 0.025);
      this.sirenFilter.frequency.setTargetAtTime(1300 + a * 900, now, 0.08);
    }
  }

  window.ChipAudio = ChipAudio;
})();
