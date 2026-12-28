/* SOLAR RUN 2019 — Solar Drive soundtrack and sound effects (Web Audio). */
(function () {
  'use strict';

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // Next chord tones above a melody note: n = 1 is the next tone, n = 2 the one
  // after. Used by the brass fanfare answer (the second-melody layer).
  function chordStep(v, m, n) {
    let cur = m;
    for (let k = 0; k < n; k++) {
      let best = Infinity;
      for (let i = 0; i < v.length; i++) {
        const c = v[i] + 12 * Math.ceil((cur + 1 - v[i]) / 12);
        if (c > cur && c < best) best = c;
      }
      cur = best;
    }
    return cur;
  }

  // ---------- Solar Drive: our own genre, grown from the OutRun 2019 study ----------
  // V3.85: the thirteen songs are brand-new compositions written for this game.
  // OutRun 2019 (Mega Drive, 1993) was only a study for feel; no melody, chord
  // progression or score data from it is used. The arrangement follows what we
  // learned from that study:
  //   - Drums: kick on 1 and 3 with 16th pushes, snare on 2 and 4 or on the
  //     offbeat 8ths, tom fills, light hats.
  //   - Bass: FM bass on the title and the ending, slap bass on the stage themes.
  //   - A 16th-note chord arpeggio runs all the time; the lead bus echoes it an
  //     8th note later through a warm feedback loop.
  //   - Melody: one lead voice per song (FM square, detuned saw, brass-style
  //     'harsh' or our wide supersaw). Long notes get a lower brass fanfare
  //     answer on the chord (the second-melody layer). Breakdowns hand the tune
  //     to a solo saw voice over the pad swell; strings carry the chord bed in
  //     every section, and a brass chord call opens each section.
  //   - V3.86 fanfare direction: the FM bell, pluck and flute layers are gone
  //     (no xylophone-like timbres anywhere), every 16th arp uses the saw
  //     voice, peaks double the hook with brass an octave below, and the
  //     title and HIGH COUNTRY use the brass-style lead.
  //   - V3.86 SEGA sound pass: the music bus runs through a soft-clip WaveShaper
  //     (tanh drive, 2x oversampling) for YM2612 grit; voices are brighter (higher
  //     cutoffs and FM index, an FM square layer in the saw lead); kick, snare,
  //     hats and crash are punchier; sound effects are FM saw hits with noise and
  //     sub thumps instead of square beeps.
  //   - V3.87 composition: each song is built from 8-bar parts, and each part has
  //     its own chord progression, bass line, arpeggio set and drum kit (intro,
  //     verse, pre-chorus, chorus, bridge, solo, lifted final chorus, outro).
  //     Every track has its own form and length: 15 to 27 parts (3:43 to 5:55).
  //     Bridges (progs b / b2) and final choruses (prog f) have their own richer
  //     progressions: seventh and ninth chords (7, 9, 13, maj7, m7, m9), longer
  //     root paths. Chords are triads, sevenths and ninths; the melody sits
  //     diatonically on top. A second melody (counterTone / counterGain) plays a
  //     diatonic harmony line, mostly a third below the lead, on the long notes of
  //     the chorus, solo and final-chorus hooks: the "Melody 2" layer of the Mega
  //     Drive racing scores. The three time-travel themes (10-12) are three
  //     era mixes of one original theme, SOLAR RUN: OLD SUN is the slow, stripped
  //     PAST mix, LUMINA the bright, full GOOD FUTURE mix, BLACK SUN the fast,
  //     minor BAD FUTURE mix (the Sonic CD Past / Good Future / Bad Future idea).
  //   - Two-semitone key lift for the final chorus of every song.
  // There is also a separate four-bar boot splash fanfare (startSplash) in D
  // major, 155 bpm = 6.19 s, timed to the two boot cards.
  // Track order: 0 TITLE, 1..4 MAIN STAGES, 5..8 BONUS STAGES, 9 ENDING,
  // 10..12 TIME TRAVEL (PAST, GOOD FUTURE, BAD FUTURE).
  // A motif is two bars of a 16th-note lead line in scale degrees of the song
  // key: 0 = root, 1 = 2nd, 2 = 3rd, 3 = 4th, 4 = 5th, 5 = 6th, 6 = 7th,
  // 7 = octave, 8 = 9th, 9 = 10th; '-' = rest; '=' holds the previous note.
  // Chord voicings as semitone offsets from the root. A plain 'm' uses the m7
  // voicing (minor 7th included), as it has since V3.85.
  const CHORDS = {
    m: [0, 3, 7, 10, 12, 15], m7: [0, 3, 7, 10, 12, 15], m9: [0, 3, 7, 10, 14, 15],
    maj: [0, 4, 7, 11, 12, 16], maj7: [0, 4, 7, 11, 14, 16], maj9: [0, 4, 7, 11, 14, 18],
    '6': [0, 4, 7, 9, 12, 16], '69': [0, 4, 7, 9, 14, 16],
    '7': [0, 4, 7, 10, 12, 16], '9': [0, 4, 7, 10, 14, 16], '13': [0, 4, 7, 10, 14, 21],
    '7sus': [0, 5, 7, 10, 12, 17], sus: [0, 5, 7, 10, 12, 17]
  };
  const NOTE_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function parseChord(sym) {
    if (!(sym[0] in NOTE_PC)) throw new Error('unknown chord "' + sym + '"');
    let pc = NOTE_PC[sym[0]], i = 1;
    if (sym[1] === '#') { pc += 1; i = 2; } else if (sym[1] === 'b') { pc -= 1; i = 2; }
    pc = ((pc % 12) + 12) % 12;
    const iv = CHORDS[sym.slice(i) || 'maj'];
    if (!iv) throw new Error('unknown chord "' + sym + '"');
    return { pc: pc, v: iv.map(function (n) { return 60 + pc + n; }) };
  }
  const DEGREES = {
    major: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16],
    minor: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15]
  };

  // Drum kits: 16-step patterns. x = hit, X = accent, g = ghost, o = open hat,
  // t / T = high / low tom. 'stab' drives the FM brass chord stabs, 'fill'
  // plays on the last bar of every 8-bar section. The kits follow our own
  // Solar Drive grid: a kick on 1 and 3 with 16th pushes, snare on 2 and 4 or
  // on the offbeat 8ths, tom fills and light hats.
  const DRUM_KITS = {
    solarIntro: { kick: 'x...x...x...x...', snare: '................', hat: '..x...x...x...x.', open: '................', clap: '................', ride: '................', stab: '................', fill: '' },
    solarBuild: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '................', clap: '................', ride: '................', stab: '..x...x...x...x.', fill: '..........g..ttT' },
    // Driving groove: kick 1, 3 and two 16th pushes, snare on the offbeat 8ths.
    solarDrive: { kick: 'x...x...x..x.x..', snare: '..x...x...x...x.', hat: '................', open: '................', clap: '................', ride: '................', stab: '..x...x...x...x.', fill: '..............tt' },
    // Peak drop: syncopated kick, gated snare on 2 and 4, 16th hats, open hats.
    solarPeak: { kick: 'x.x...x.x.x...x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', clap: '................', ride: '................', stab: '..x...x...x...x.', fill: '......x...x.xttT' },
    // Breakdown: no kick or snare; offbeat hats, the pad and the arp carry on.
    solarBreak: { kick: '................', snare: '................', hat: '..x...x...x...x.', open: '................', clap: '................', ride: '................', stab: '................', fill: '' },
    // Four-on-the-floor drive with snare on 2 and 4, for the fast themes.
    solarFour: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', clap: '................', ride: '................', stab: '................', fill: '..............tt' },
    // Funk groove: busier syncopated kick, offbeat snare, brass stab accents.
    solarFunk: { kick: 'x..x.x..x...x...', snare: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.', open: '................', clap: '................', ride: '................', stab: 'x.....x...x..x..', fill: '......x...x.xttT' },
    // V3.87 kits.
    // Half-time ballad groove for the PAST era mix: soft kick, rim-like snare, ghost clap.
    solarHalf: { kick: 'x.......x.......', snare: '........x.......', hat: '..x...x...x...x.', open: '................', clap: '........x.......', ride: '................', stab: '................', fill: '................' },
    // Solo section: rolling kick, 16th hats and a ride tick, no brass.
    solarSolo: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '................', clap: '................', ride: 'x.x.x.x.x.x.x.x.', stab: '................', fill: '..............tt' },
    // Four-on-the-floor with offbeat open hats and a clap layer: the chorus kit.
    solarStamp: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.', clap: '....x.......x...', ride: '................', stab: '..x...x...x...x.', fill: '......x...x.xttT' }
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

  // ---- long-form song engine ----
  // Each song is built from 8-bar sections (15 to 27 sections, 3:43 to 5:55)
  // and has its own form; when a track ends the playlist moves on.
  //
  // A section token is:
  //   "motifs|kit|harm|pad|shift|bassSet|arpSet|peak|progKey|counterForm"
  //   motifs      = four motif keys (2 bars each = 8 bars)
  //   kit         = drum kit name, or one of the short aliases below
  //   harm        = 1 adds the lower harmony layer, pad = 1 adds the pad swell
  //   shift       = key lift in semitones (0 or 2)
  //   bassSet / arpSet pick the 2-bar bass or arpeggio pattern (any index)
  //   peak        = "p" gives the peak lead doubles (peak kits do this too)
  //   progKey     = which 8-bar chord progression (from `progs`) this part uses
  //   counterForm = four motif keys for the second melody, or "-" for none
  // Aliases, in order: intro, build, groove, peak, breakdown, four-on-the-floor,
  // funk, half-time, solo, stamp. A song can swap any alias for another kit with
  // its own `kits` table.
  const REMIX_KIT = { i: 'solarIntro', b: 'solarBuild', g: 'solarDrive', p: 'solarPeak', k: 'solarBreak', f: 'solarFour', d: 'solarFunk', h: 'solarHalf', s: 'solarSolo', t: 'solarStamp' };
  const REMIX_PEAK_KIT = { solarPeak: 1 };
  function makeRemix(o) {
    const mode = o.mode || 'major';
    // Chord progressions: named 8-bar progressions (o.progs) or the legacy o.prog.
    // Every section picks one with its progKey, so each part can change harmony.
    const progSrc = o.progs || { main: o.prog };
    const progSets = {};
    Object.keys(progSrc).forEach(function (k) {
      const names = Array.isArray(progSrc[k]) ? progSrc[k] : String(progSrc[k]).trim().split(/\s+/);
      if (names.length !== 8) throw new Error(o.name + ' prog ' + k + ' needs 8 chords, has ' + names.length);
      progSets[k] = names.map(function (c) { return parseChord(c); });
    });
    const progKeys = Object.keys(progSets);
    const sections = o.sections.map(function (line, si) {
      const p = String(line).split('|');
      const form = p[0];
      if (!form || form.length !== 4) throw new Error(o.name + ' section ' + si + ' needs 4 motif keys');
      for (let i = 0; i < 4; i++) if (!o.motifs[form[i]]) throw new Error(o.name + ' has no motif "' + form[i] + '"');
      const kit = (o.kits && o.kits[p[1]]) || REMIX_KIT[p[1]] || p[1];
      if (!DRUM_KITS[kit]) throw new Error(o.name + ' section ' + si + ' has no drum kit "' + p[1] + '"');
      const flag = (v, d) => v == null || v === '' ? d : (parseInt(v, 10) ? 1 : 0);
      const progKey = p[8] && p[8] !== '' ? p[8] : progKeys[0];
      if (!progSets[progKey]) throw new Error(o.name + ' section ' + si + ' has no prog "' + progKey + '"');
      const ctr = p[9] && p[9] !== '-' ? p[9] : '';
      if (ctr) {
        if (ctr.length !== 4) throw new Error(o.name + ' section ' + si + ' counter form needs 4 motif keys');
        for (let i = 0; i < 4; i++) if (!o.motifs[ctr[i]]) throw new Error(o.name + ' has no counter motif "' + ctr[i] + '"');
      }
      return {
        form: form, kit: kit, harm: flag(p[2], 1), pad: flag(p[3], 0),
        shift: p[4] ? parseInt(p[4], 10) : 0,
        bassSet: p[5] ? parseInt(p[5], 10) : 0,
        arpSet: p[6] ? parseInt(p[6], 10) : 0,
        peak: p[7] === 'p' || !!REMIX_PEAK_KIT[kit],
        progKey: progKey, counter: ctr
      };
    });
    if (!sections.length) throw new Error(o.name + ' needs sections');
    const bars = sections.length * 8;
    const lead = new Array(bars * 16).fill(0);
    const counter = new Array(bars * 16).fill(0);
    sections.forEach(function (sec, si) {
      for (let slot = 0; slot < 4; slot++) {
        const m = parseMotif(o.motifs[sec.form[slot]], o.root, mode, sec.shift);
        for (let k = 0; k < 32; k++) lead[si * 128 + slot * 32 + k] = m[k];
        if (sec.counter) {
          const cm = parseMotif(o.motifs[sec.counter[slot]], o.root, mode, sec.shift);
          for (let k = 0; k < 32; k++) counter[si * 128 + slot * 32 + k] = cm[k];
        }
      }
    });
    const chords = new Array(bars);
    for (let b = 0; b < bars; b++) {
      const sec = sections[Math.floor(b / 8)], pg = progSets[sec.progKey], c = pg[b % 8], sh = sec.shift;
      chords[b] = { pc: ((c.pc + sh) % 12 + 12) % 12, v: c.v.map(function (n) { return n + sh; }) };
    }
    const bassSrc = o.bassSets || [o.bass, o.bass2 || o.bass];
    const arpSrc = o.arpSets || [o.arp, o.arp2 || o.arp];
    const bassSets = bassSrc.map(function (t) { return parseBars(t, 'bass'); });
    const arpSets = arpSrc.map(function (t) { return parseBars(t, 'arp'); });
    const kits = [], harm = [], pad = [], peaks = [], secBass = [], secArp = [];
    sections.forEach(function (sec, si) {
      if (!bassSets[sec.bassSet]) throw new Error(o.name + ' section ' + si + ' has no bass set ' + sec.bassSet);
      if (!arpSets[sec.arpSet]) throw new Error(o.name + ' section ' + si + ' has no arp set ' + sec.arpSet);
      kits.push(sec.kit); harm.push(sec.harm); pad.push(sec.pad);
      peaks.push(sec.peak); secBass.push(sec.bassSet); secArp.push(sec.arpSet);
    });
    return {
      name: o.name, bpm: o.bpm, bars: bars, tone: o.tone || 'sq', sub: !!o.sub, slap: !!o.slap,
      lead: lead, counter: counter, bassSets: bassSets, arpSets: arpSets,
      kits: kits, harm: harm, pad: pad, peaks: peaks, secBass: secBass, secArp: secArp,
      arpGain: o.arpGain == null ? 0.03 : o.arpGain, arpOct: o.arpOct == null ? 12 : o.arpOct,
      stabGain: o.stabGain == null ? 0.03 : o.stabGain, leadGain: o.leadGain == null ? 0.15 : o.leadGain,
      bassGain: o.bassGain == null ? 0.15 : o.bassGain,
      counterTone: o.counterTone || 'sq', counterGain: o.counterGain == null ? 0.075 : o.counterGain,
      _chords: chords
    };
  }

  // Bass and arpeggio pattern sets. Each is a two-bar cycle of 16 tokens per bar:
  // bass values are semitone offsets from the chord root; arp values are chord-tone
  // indexes (0..5). V3.87 adds octave pumps, walking lines, half-time roots,
  // syncopated funk bass, a disco octave, shimmer and trance arps and a sparse
  // ballad arp.
  const BASS_1 = '0 . 0 . 0 . 12 . 0 . 0 . 12 . 0 . | 0 . 0 . 0 . 12 . 0 . 7 . 12 . 0 .';
  const BASS_2 = '0 . . 0 . 0 12 . 0 . . 0 . 12 0 . | 0 . . 0 . 0 12 . 0 . 7 . 12 . 12 .';
  const BASS_3 = '. . 0 . . . 0 . . . 0 . . . 12 . | . . 0 . . . 0 . . . 0 . 12 . 7 .';
  const BASS_4 = '0 . 0 . 0 . 12 . 0 . 0 . 12 . 7 . | 0 . 0 . 0 . 12 . 0 . 7 . 12 . 7 .';
  const BASS_5 = '0 12 0 12 0 12 0 12 0 12 0 12 0 12 7 12 | 0 12 0 12 0 12 0 12 0 12 0 12 7 12 7 12';
  const BASS_6 = '0 . . 0 . . 12 . 0 . 7 . 0 . 12 . | 0 . . 0 . . 12 . 0 . 10 . 12 . 7 .';
  const BASS_7 = '0 . . . . . . . 0 . . . 7 . . . | 0 . . . . . . . 0 . . . 12 . 7 .';
  const BASS_8 = '0 . 0 . 7 . 0 . 12 . 0 . 7 . 0 . | 0 . 0 . 7 . 0 . 12 . 7 . 0 . 12 .';
  const BASS_9 = '0 . 12 . 0 . 12 . 0 . 12 . 0 12 0 . | 0 . 12 . 0 . 12 . 0 . 12 . 7 12 7 .';
  const ARP_1 = '0 1 3 2 4 5 3 2 1 3 4 5 2 4 3 1 | 2 3 5 4 2 1 3 5 0 2 4 3 1 2 4 0';
  const ARP_2 = '0 4 2 5 1 3 4 0 2 5 3 1 4 2 0 3 | 0 2 5 3 4 1 2 0 3 5 4 2 1 3 5 2';
  const ARP_3 = '5 4 2 1 3 0 2 4 5 3 1 0 2 4 3 1 | 4 3 1 0 2 5 3 1 4 2 0 1 3 5 2 0';
  const ARP_4 = '0 2 5 4 3 2 1 3 5 4 2 1 0 2 3 5 | 1 0 2 4 3 5 4 2 0 1 3 5 2 4 3 1';
  const ARP_5 = '0 2 4 5 4 2 0 2 4 5 4 2 0 2 4 5 | 5 4 2 0 2 4 5 4 2 0 2 4 5 4 2 0';
  const ARP_6 = '. 0 . 2 . 4 . 5 . 4 . 2 . 4 . 5 | . 1 . 3 . 5 . 4 . 2 . 3 . 5 . 4';
  const ARP_7 = '0 1 2 3 4 5 4 3 2 1 0 1 2 3 4 5 | 5 4 3 2 1 0 1 2 3 4 5 4 3 2 1 0';
  const ARP_8 = '0 . . . 2 . . . 4 . . . 5 . . . | 4 . . . 2 . . . 0 . . . 2 . . .';

  // The V3.87 soundtrack: thirteen brand-new original pieces written for the
  // game. OutRun 2019 was a study for feel only (YM2612 slap/FM bass, echoing
  // leads, a second melody layer, breakdowns, key-lift peaks); every melody,
  // progression, bass line, arpeggio, name and section arc here is new.
  // Each piece is built from 8-bar parts, and each part has its own chord
  // progression, bass line and arpeggio set, so a song develops instead of
  // looping one eight-bar pattern. Every track has its own form and length (15
  // to 27 parts). Track order: 0 TITLE, 1..4 MAIN STAGES, 5..8 BONUS STAGES,
  // 9 ENDING, 10..12 TIME TRAVEL (PAST, GOOD FUTURE, BAD FUTURE). Tracks 10-12
  // are three era mixes of one original theme, SOLAR RUN, in the spirit of
  // Sonic CD.
  const SONGS = [
    // 0. HELIOS RISING: D major, 140 bpm, 20 sections = 160 bars (4:34).
    // Form: intro, verse, pre-chorus, chorus, bridge, solo, final chorus, outro.
    makeRemix({
      // Title theme: a rising-sun fanfare in twenty parts, with one chorus and a lifted finale.
      name: 'HELIOS RISING', bpm: 140, root: 62, mode: 'major', tone: 'harsh', sub: true,
      progs: {
        i: 'D A Bm G D A Bm A',
        v: 'D A Bm7 G D A G A',
        p: 'G A F#m Bm7 Em7 G A A',
        c: 'G A Em7 Bm7 G A D D',
        f: 'G A7 Em9 Bm7 Em7 A7 D Dmaj7',
        b: 'Bm7 Em7 A7 D Gmaj7 A7 F#m7 A7',
        s: 'D G Bm7 A D G A A',
        o: 'G A D D G A D D',
      },
      motifs: {
        a: '4===5=4=2-0-2-4-4===0=2=4===2===',
        b: '5===6=5=4-2-4-5-4=2=0=2=4===0===',
        c: '2-4-5=4=2-0-1-2-4===5=4=2===0===',
        d: '6===5=4=5-4-2-4-5===4=2=0===2===',
        e: '7===8=7=5-4-5-7-8===7=5=4===2===',
        f: '5===4=5=7-8-7-5-6===4=2=4===5===',
        g: '4-4-5=4-2-2-4=2-1-1-2=1-0-0-2=0-',
        h: '6-6-7=6-4-4-6=4-5-5-4=2-5-4-2-0-',
        i: '4-0-4-2-4-0-4=5-4-0-4-2-4-2-0=2-',
        j: '5-2-5-4-5-2-5=4-5-4-2-0-2-4-2=0-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5===6=5=--------6===5=3=2===0===',
        y: '3===2=3=--------4===2=0=2===3===',
        z: '----3=------2=------0=------0=--',
        w: '----5=------4=------2=----------'
      },
      sections: [
        'ijij|i|1|0|0|0|2||i|-', 'ijij|b|1|0|0|0|2||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'cdcd|b|1|0|0|1|1||p|-', 'cddc|b|1|0|0|1|1||p|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'ghgh|k|0|1|0|3|3||b|-', 'ghgh|k|0|1|0|3|3||b|-',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'ijij|i|1|0|0|0|3||o|-', 'ijij|b|1|0|0|0|3||o|-'
      ],
      bassSets: [BASS_1, BASS_2, BASS_8, BASS_7],
      arpSets: [ARP_1, ARP_2, ARP_6, ARP_8],
      counterTone: 'sq', counterGain: 0.076, arpGain: 0.032, arpOct: 12, stabGain: 0.032, bassGain: 0.155, leadGain: 0.152
    }),
    // 1. SUNLINE DRIVE: A minor, 146 bpm, 27 sections = 216 bars (5:55).
    // Form: intro, verse 1, verse 2, pre-chorus, chorus, solo, bridge, second bridge, chorus reprise, final chorus, one-part outro.
    makeRemix({
      // Main stage 1: a minor-key highway sprint with a snapping pre-chorus hook.
      name: 'SUNLINE DRIVE', bpm: 146, root: 57, mode: 'minor', tone: 'sq', slap: true,
      kits: {g: 'solarFunk'},
      progs: {
        i: 'Am G F G Am G F Am9',
        v: 'Am F C G Am F C Am7',
        p: 'F G Am Am F G Fmaj7 Em',
        c: 'F G C G Am F Dm Am7',
        f: 'F G C Am7 Dm7 G7 C G',
        b: 'Dm7 G Cmaj7 F Dm7 G Am7 Em',
        b2: 'Fmaj7 G C Am7 Dm7 G7 Am7 Em',
        s: 'Am G F G Am G F Fmaj7',
        o: 'Am G Am G Am G F Fmaj7',
      },
      motifs: {
        a: '0==02=0=4-2-0-2-4===5=4=2===0===',
        b: '5===6=5=4-2-4-2-0=2=4=5=4===2===',
        c: '0-2-4=5=4-2-4-2-0-2-4=5=6-5-4-2-',
        d: '7-7-6=5-4-2-4=5-4-2-0=2-4-2-0-2-',
        e: '0==24=0=5-4-2-4-6===5=4=5===7===',
        f: '7===8=7=6-5-4-5-4=2=0=2=4===2===',
        g: '4===4=2=0-2-4-5-6===5=4=4===2===',
        h: '2===4=5=7-6-5-4-5===4=2=0===2===',
        i: '0-0-4-0-2-2-4-2-0-0-4-0-2-0-2=4-',
        j: '4-4-7-4-5-5-7-5-4-4-7-4-5-4-2=0-',
        k: '2-2-4=5-4-4-5=6-5-5-4=2-0-0-2=4-',
        l: '7-7-8=7-6-6-7=5-4-4-2=0-0-0-2=4-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '0==-2=0=--------4===3=2=3===5===',
        y: '5===6=5=--------2=0=0=0=2===0===',
        z: '2===2=0=--------4===3=2=2===0===',
        w: '0===2=3=--------3===2=0=0===0==='
      },
      sections: [
        'ijij|i|1|0|0|0|2||i|-', 'ijij|b|1|0|0|0|2||i|-',
        'abab|f|1|0|0|0|0||v|-', 'abcd|f|1|0|0|0|0||v|-',
        'abab|g|1|0|0|1|0||v|-', 'abcd|g|1|0|0|1|0||v|-',
        'klkl|b|1|0|0|2|1||p|-', 'klkl|b|1|0|0|2|1||p|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'klkl|k|0|1|0|3|3||b|-', 'klkl|k|0|1|0|3|3||b|-',
        'klkl|k|0|1|0|3|3||b2|-', 'klkl|k|0|1|0|3|3||b2|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'ijij|i|1|0|0|0|0||o|-'
      ],
      bassSets: [BASS_2, BASS_4, BASS_6, BASS_7],
      arpSets: [ARP_2, ARP_1, ARP_6, ARP_8],
      counterTone: 'saw', counterGain: 0.07, arpGain: 0.033, arpOct: 12, stabGain: 0.034, bassGain: 0.16, leadGain: 0.15
    }),
    // 2. GOLDEN TIDE: G major, 142 bpm, 18 sections = 144 bars (4:03).
    // Form: intro, verse 1, chorus, verse 2, bridge, solo, final chorus (chorus-first form, no outro).
    makeRemix({
      // Main stage 2: a bright coastal major theme with a rolling bridge in the relative minor.
      name: 'GOLDEN TIDE', bpm: 142, root: 67, mode: 'major', tone: 'saw', slap: true,
      progs: {
        i: 'G D Em7 C G D C D',
        v: 'G Em7 C D G Em7 C D',
        c: 'C D Am7 Em C D G G',
        f: 'C D Am9 Em7 Am7 D7 G G',
        b: 'Em7 Am7 D7 G Cmaj7 D7 Bm7 Em7',
        s: 'G C Em D G C D D',
      },
      motifs: {
        a: '4===5=4=2-0-2-4-6===5=4=2===4===',
        b: '5===6=7=6-4-5-6-7=5=4=2=4===5===',
        c: '0-2-4=5=4-2-4=5-6===4=5=6===4===',
        d: '7-6-5=4-2-4-5=6-5-4-2=0-2-4-2-0-',
        e: '7==87=5=4-5-7-8-9===8=7=5===4===',
        f: '5===6=7=5-4-2-4-6===5=4=5===2===',
        g: '4-4=5=4-2-2=4=2-1-1=2=1-0-0=2=0-',
        h: '6-6=7=6-4-4=6=4-5-5=4=2-0-2=4=5-',
        i: '4-2-4-5-4-2-0-2-4-2-4-5-7-5-4=2-',
        j: '5-4-5-6-5-4-2-4-5-4-5-6-7-8-7=5-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-5=3=--------7===6=5=3===2===',
        y: '3===4=5=--------4===3=2=3===0===',
        z: '--2=3=----0=2=----0=0=----0=0=--',
        w: '--4=5=----2=4=----3=2=----0=2=--'
      },
      sections: [
        'ijij|i|1|0|0|0|2||i|-', 'ijij|b|1|0|0|0|2||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'abab|f|1|0|0|1|0||v|-', 'abcd|f|1|0|0|1|0||v|-',
        'ghgh|k|0|1|0|3|3||b|-', 'hghg|k|0|1|0|3|3||b|-',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx'
      ],
      bassSets: [BASS_1, BASS_3, BASS_9, BASS_7],
      arpSets: [ARP_3, ARP_4, ARP_5, ARP_8],
      counterTone: 'sq', counterGain: 0.072, arpGain: 0.031, arpOct: 12, stabGain: 0.03, bassGain: 0.15, leadGain: 0.152
    }),
    // 3. SKYLINE RUNNER: F# minor, 150 bpm, 23 sections = 184 bars (4:54).
    // Form: intro, verse 1, verse 2, pre-chorus, chorus, solo, bridge, second bridge, final chorus, one-part outro.
    makeRemix({
      // Main stage 3: a fast night-highway theme with a wide pre-chorus climb.
      name: 'SKYLINE RUNNER', bpm: 150, root: 66, mode: 'minor', tone: 'harsh', slap: true,
      kits: {g: 'solarFunk'},
      progs: {
        i: 'F#m D E F#m F#m D E E',
        v: 'F#m D A E F#m D A Dmaj7',
        p: 'D E F#m F#m D E F#m7 Dmaj7',
        c: 'D E A F#m D E A A',
        f: 'Dmaj7 E7 A F#m7 Bm7 E7 A A',
        b: 'Bm7 E7 A Dmaj7 Bm7 E7 F#m7 A',
        b2: 'Dmaj7 E7 A F#m7 Bm7 E7 F#m7 A',
        s: 'F#m A D E F#m A D E',
        o: 'F#m D F#m D F#m D E E',
      },
      motifs: {
        a: '0==24=2=0-4-2-0-4===5=4=2===4===',
        b: '5===6=7=6-5-4-5-4=2=0=2=5===4===',
        c: '0-2-4=5-4-2-0=2-0-2-4=5-7-6-5=4-',
        d: '7-6-5=4-2-4-5=6-7-8-7=6-5-4-2-4=',
        e: '7==89=8=7-5-4-5-9===8=7=5===7===',
        f: '4===5=7=6-5-4-5-4=2=0=2=5===2===',
        g: '0-0=2=4-5-4=2=0-4-4=5=6-7-6=5=4-',
        h: '5-5=4=2-0-2=4=5-6-6=5=4-2-4=5=4-',
        i: '0-0-7-0-4-0-2-0-0-0-7-0-4-2-0=2-',
        j: '2-2-9-2-5-2-4-2-2-2-9-2-5-4-2=4-',
        k: '2-2-4=5-4-2-4=5-4-4-5=6-5-4-5=4-',
        l: '7-7-8=7-6-5-6=7-6-6-5=4-2-4-5=4-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-7=6=--------7===6=5=3===5===',
        y: '2===3=5=--------2=0=0=0=3===0===',
        z: '--0=0=----2=0=----2=3=----4=3=--',
        w: '--3=2=----0=2=----4=3=----2=3=--'
      },
      sections: [
        'ijij|i|1|0|0|0|3||i|-', 'ijij|b|1|0|0|0|3||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'abab|f|1|0|0|1|1||v|-', 'abcd|f|1|0|0|1|1||v|-',
        'klkl|b|1|0|0|2|2||p|-', 'klkl|b|1|0|0|2|2||p|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'klkl|k|0|1|0|3|3||b|-', 'klkl|k|0|1|0|3|3||b|-',
        'klkl|k|0|1|0|3|3||b2|-', 'klkl|k|0|1|0|3|3||b2|-',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'ijij|i|1|0|0|0|3||o|-'
      ],
      bassSets: [BASS_2, BASS_1, BASS_5, BASS_7],
      arpSets: [ARP_1, ARP_3, ARP_7, ARP_6],
      counterTone: 'sq', counterGain: 0.075, arpGain: 0.032, arpOct: 12, stabGain: 0.036, bassGain: 0.16, leadGain: 0.148
    }),
    // 4. STORM CHASER: E minor, 152 bpm, 21 sections = 168 bars (4:25).
    // Form: one-part intro, verse 1, verse 2, chorus, bridge, solo, late pre-chorus, final chorus, outro.
    makeRemix({
      // Main stage 4: a fast supersaw storm run with a four-on-the-floor chorus.
      name: 'STORM CHASER', bpm: 152, root: 64, mode: 'minor', tone: 'super', slap: true,
      progs: {
        i: 'Em C D Em Em C D Cmaj7',
        v: 'Em C G D Em C G D',
        p: 'C D Em Em C D Cmaj7 D7',
        c: 'C D G Em C D G G',
        f: 'C D7 Em7 Cmaj7 Am7 D7 G D7',
        b: 'Am D7 G Em7 Cmaj7 D7 Am7 D7',
        s: 'Em G D C Em G D D',
        o: 'Em C G D Em C D Em',
      },
      motifs: {
        a: '4==54=2=4-2-0-2-4===5=7=6===4===',
        b: '7===8=7=6-5-4-5-6=4=2=4=5===4===',
        c: '0-2-4=5=7-6-5-4-5-6-7=8=7-5-4-2-',
        d: '0-2-4=5=7-8-7-5-6-5-4=2-0-2-4-2-',
        e: '7==89=8=7-5-4-5-8===7=5=7===9===',
        f: '7===8=9=8-7-5-4-5===4=2=4===5===',
        g: '4-4-5=4-2-2-4=5-6-6-7=6-4-4-6=7-',
        h: '7-7-8=7-5-5-7=8-9-9-8=7-5-4-5=4-',
        i: '0-0-4-0-2-2-4-2-0-0-4-0-5-4-2=4-',
        j: '2-2-5-2-4-4-5-4-2-2-5-2-6-5-4=5-',
        k: '2-2-4=5-4-2-4=5-6-6-5=4-2-4-5=4-',
        l: '8-8-7=6-5-4-5=6-7-7-6=5-4-2-4=2-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-7=6=--------6===5=3=5===7===',
        y: '5===6=7=--------3===2=0=2===3===',
        z: '----3=------2=------5=------4=--',
        w: '----6=------5=------6=------3=--'
      },
      sections: [
        'ijij|i|1|0|0|0|3||i|-', 'abab|g|1|0|0|0|0||v|-',
        'abcd|g|1|0|0|0|0||v|-', 'abab|f|1|0|0|1|1||v|-',
        'abcd|f|1|0|0|1|1||v|-', 'efef|t|1|0|0|1|1||c|xyxy',
        'fefe|t|1|0|0|1|1||c|yxyx', 'efef|t|1|0|0|1|1||c|xyxy',
        'fefe|t|1|0|0|1|1||c|yxyx', 'klkl|k|0|1|0|3|3||b|-',
        'klkl|k|0|1|0|3|3||b|-', 'ghgh|s|1|0|0|2|2||s|zwzw',
        'hghg|s|1|0|0|2|2||s|wzwz', 'klkl|b|1|0|0|2|2||p|-',
        'klkl|b|1|0|0|2|2||p|-', 'efef|p|1|0|2|1|1|p|f|xyxy',
        'fefe|p|1|0|2|1|1|p|f|yxyx', 'efef|p|1|0|2|1|1|p|f|xyxy',
        'fefe|p|1|0|2|1|1|p|f|yxyx', 'ijij|i|1|0|0|0|3||o|-',
        'ijij|b|1|0|0|0|3||o|-'
      ],
      bassSets: [BASS_3, BASS_4, BASS_5, BASS_7],
      arpSets: [ARP_4, ARP_2, ARP_7, ARP_6],
      counterTone: 'sq', counterGain: 0.072, arpGain: 0.032, arpOct: 12, stabGain: 0.032, bassGain: 0.155, leadGain: 0.15
    }),
    // 5. RED CANYON: C minor, 150 bpm, 26 sections = 208 bars (5:33).
    // Form: intro, verse 1, verse 2, pre-chorus, chorus, bridge, second bridge, two-part solo, final chorus, outro.
    makeRemix({
      // Bonus stage 1: a canyon-rock saw theme in C minor with a stepwise pre-chorus.
      name: 'RED CANYON', bpm: 150, root: 60, mode: 'minor', tone: 'saw', slap: true,
      kits: {g: 'solarFunk'},
      progs: {
        i: 'Cm Ab Eb Bb Cm Ab Bb Abmaj7',
        v: 'Cm Ab Eb Bb Cm Ab Eb Fm9',
        p: 'Ab Bb Cm Cm Ab Bb Cm7 Bb7',
        c: 'Ab Bb Eb Cm Ab Bb Eb Eb',
        f: 'Abmaj7 Bb7 Eb Cm7 Fm7 Bb7 Eb Bb7',
        b: 'Fm7 Bb7 Ebmaj7 Abmaj7 Fm7 Bb7 Cm7 Bb7',
        b2: 'Abmaj7 Bb7 Ebmaj7 Cm7 Fm7 Bb7 Eb Bb7',
        s: 'Cm Eb Ab Bb Cm Eb Ab Bb13',
        o: 'Cm Ab Cm Ab Cm Ab Bb Abmaj7',
      },
      motifs: {
        a: '0-2-4=5=4-2-0-2-4===5=6=5===4===',
        b: '7==87=6=5-4-2-4-5===4=2=0===2===',
        c: '0=2=4=5=4-2-4-5-6===7=6=4===2===',
        d: '7-7-6=5-4-2-4=5-6-6-5=4-2-4-5=7-',
        e: '7==98=7=5-4-5-7-8===7=5=4===5===',
        f: '4===5=7=6-5-4-5-4=2=0=2=5===4===',
        g: '0-0-2=4-5-4-2=4-6-6-5=4-2-4-5=6-',
        h: '7-7-8=7-6-5-6=7-8-8-7=6-5-4-5=4-',
        i: '0-0-4-0-2-0-4-2-0-0-4-0-2-4-2=0-',
        j: '2-2-5-2-4-2-5-4-2-2-5-2-4-5-4=2-',
        k: '3-3-4=5-4-3-4=5-6-6-5=4-2-4-5=4-',
        l: '7-7-8=7-6-5-6=7-6-6-5=4-2-4-5=4-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-6=5=--------6===5=3=2===3===',
        y: '2===3=5=--------2=0=0=0=3===2===',
        z: '----0=------0=------3=------3=--',
        w: '----6=------4=------5=------3=--'
      },
      sections: [
        'ijij|i|1|0|0|0|2||i|-', 'ijij|b|1|0|0|0|2||i|-',
        'abab|f|1|0|0|0|0||v|-', 'abcd|f|1|0|0|0|0||v|-',
        'abab|g|1|0|0|1|0||v|-', 'abcd|g|1|0|0|1|0||v|-',
        'klkl|b|1|0|0|2|1||p|-', 'klkl|b|1|0|0|2|1||p|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'klkl|k|0|1|0|3|3||b|-', 'klkl|k|0|1|0|3|3||b|-',
        'klkl|k|0|1|0|3|3||b2|-', 'klkl|k|0|1|0|3|3||b2|-',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'ijij|i|1|0|0|0|3||o|-', 'ijij|b|1|0|0|0|3||o|-'
      ],
      bassSets: [BASS_1, BASS_2, BASS_6, BASS_7],
      arpSets: [ARP_2, ARP_3, ARP_6, ARP_8],
      counterTone: 'sq', counterGain: 0.072, arpGain: 0.032, arpOct: 12, stabGain: 0.033, bassGain: 0.152, leadGain: 0.15
    }),
    // 6. HARBOR GLOW: Bb major, 144 bpm, 17 sections = 136 bars (3:47).
    // Form: one-part intro, verse 1, verse 2, pre-chorus, chorus, bridge, final chorus (short form, no solo or outro).
    makeRemix({
      // Bonus stage 2: a breezy dockside funk with seventh chords and a wide ii-V pre-chorus.
      name: 'HARBOR GLOW', bpm: 144, root: 58, mode: 'major', tone: 'sq', slap: true,
      kits: {g: 'solarFunk'},
      progs: {
        i: 'Bb Eb F Bb Gm7 Eb F F',
        v: 'Bb Gm7 Eb F Bb Gm7 Cm7 F',
        p: 'Eb F Dm7 Gm7 Cm7 Eb F F',
        c: 'Eb F Bb Gm7 Eb F Bb Bb',
        f: 'Ebmaj7 F7 Bb Gm7 Cm7 F7 Bb Bb',
        b: 'Gm7 Cm7 F7 Bb Ebmaj7 F7 Dm7 Gm7',
      },
      motifs: {
        a: '3==43=2=0-2-4-2-5===4=3=2===0===',
        b: '4===5=6=5-4-3-4-5=3=2=0=2===3===',
        c: '0-2-3=4=3-2-3=4-5===4=3=4===5===',
        d: '6-5-4=3-2-2-3=4-3-2-0=2-0-2-0-2-',
        e: '7==87=5=4-3-4-5-8===7=5=7===9===',
        f: '7===8=9=8-7-5-4-5===4=3=4===2===',
        i: '0-3-0-4-0-3-2-3-0-3-0-4-2-4-3=2-',
        j: '2-4-2-5-2-4-3-4-2-4-2-5-3-5-4=3-',
        k: '2-2-3=4-3-2-3=4-5-5-4=3-2-3-4=3-',
        l: '7-7-8=7-6-5-6=7-6-6-5=4-3-4-5=4-',
        // Second melody (x y): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-5=3=--------6===5=3=5===7===',
        y: '5===6=7=--------3===2=1=2===0===',
      },
      sections: [
        'ijij|i|1|0|0|0|2||i|-', 'abab|f|1|0|0|0|0||v|-',
        'abcd|f|1|0|0|0|0||v|-', 'abab|g|1|0|0|1|1||v|-',
        'abcd|g|1|0|0|1|1||v|-', 'klkl|b|1|0|0|2|2||p|-',
        'klkl|b|1|0|0|2|2||p|-', 'efef|t|1|0|0|1|1||c|xyxy',
        'fefe|t|1|0|0|1|1||c|yxyx', 'efef|t|1|0|0|1|1||c|xyxy',
        'fefe|t|1|0|0|1|1||c|yxyx', 'klkl|k|0|1|0|3|3||b|-',
        'klkl|k|0|1|0|3|3||b|-', 'efef|p|1|0|2|1|1|p|f|xyxy',
        'fefe|p|1|0|2|1|1|p|f|yxyx', 'efef|p|1|0|2|1|1|p|f|xyxy',
        'fefe|p|1|0|2|1|1|p|f|yxyx'
      ],
      bassSets: [BASS_2, BASS_9, BASS_6, BASS_7],
      arpSets: [ARP_3, ARP_5, ARP_6, ARP_8],
      counterTone: 'saw', counterGain: 0.07, arpGain: 0.033, arpOct: 12, stabGain: 0.033, bassGain: 0.16, leadGain: 0.151
    }),
    // 7. HIGH COUNTRY: E major, 148 bpm, 22 sections = 176 bars (4:45).
    // Form: intro, verse 1, pre-chorus, verse 2, second pre-chorus, chorus, solo, bridge, final chorus.
    makeRemix({
      // Bonus stage 3: an open-road major anthem with a rising pre-chorus and a lifted final chorus.
      name: 'HIGH COUNTRY', bpm: 148, root: 64, mode: 'major', tone: 'harsh', slap: true,
      kits: {g: 'solarFour'},
      progs: {
        i: 'E B C#m A E B A B',
        v: 'E A C#m B E A B B',
        p: 'A B G#m C#m A B B B',
        c: 'A B G#m C#m A B E E',
        f: 'Amaj7 B7 G#m7 C#m7 F#m7 B7 E E',
        b: 'C#m7 F#m7 B7 E Amaj7 B7 G#m7 C#m7',
        s: 'E A B C#m E A B B',
      },
      motifs: {
        a: '4==54=2=0-2-4-5-4===5=6=4===2===',
        b: '5===7=6=5-4-2-4-5===4=2=0===2===',
        c: '0-2-4=5-4-2-4=5-6-6-5=4-2-4-5=6-',
        d: '7-7-6=5-4-2-4=5-4-4-2=0-2-4-2=4-',
        e: '7==89=8=7-5-4-5-8===7=5=4===7===',
        f: '7===8=9=8-7-5-4-6===5=4=5===4===',
        g: '4-4-5=4-2-2-4=5-6-6-7=6-5-4-5=4-',
        h: '7-7-8=7-6-5-6=7-8-8-7=6-5-4-5=4-',
        i: '0-4-0-2-4-0-5-4-0-4-0-2-4-2-0=2-',
        j: '2-5-2-4-5-2-6-5-2-5-2-4-5-4-2=4-',
        k: '2-2-4=5-4-2-4=5-6-6-5=4-2-4-5=4-',
        l: '8-8-7=6-5-4-5=6-7-7-6=5-4-2-4=2-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-7=6=--------6===5=3=2===5===',
        y: '5===6=7=--------4===3=2=3===2===',
        z: '----3=------2=------5=------3=--',
        w: '----6=------4=------5=------3=--'
      },
      sections: [
        'ijij|i|1|0|0|0|2||i|-', 'ijij|b|1|0|0|0|2||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'klkl|b|1|0|0|2|2||p|-', 'klkl|b|1|0|0|2|2||p|-',
        'abab|f|1|0|0|1|1||v|-', 'abcd|f|1|0|0|1|1||v|-',
        'klkl|b|1|0|0|2|2||p|-', 'klkl|b|1|0|0|2|2||p|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'klkl|k|0|1|0|3|3||b|-', 'klkl|k|0|1|0|3|3||b|-',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx'
      ],
      bassSets: [BASS_4, BASS_1, BASS_8, BASS_7],
      arpSets: [ARP_1, ARP_4, ARP_5, ARP_8],
      counterTone: 'sq', counterGain: 0.076, arpGain: 0.031, arpOct: 12, stabGain: 0.03, bassGain: 0.152, leadGain: 0.153
    }),
    // 8. RIPTIDE: D minor, 156 bpm, 24 sections = 192 bars (4:55).
    // Form: intro, verse 1, verse 2, pre-chorus, chorus, second chorus, solo, bridge, final chorus.
    makeRemix({
      // Bonus stage 4: the fastest theme, a D minor whitewater run with a hard-driving pre-chorus.
      name: 'RIPTIDE', bpm: 156, root: 62, mode: 'minor', tone: 'harsh', slap: true,
      kits: {g: 'solarFunk'},
      progs: {
        i: 'Dm Bb F C Dm Bb C Bbmaj7',
        v: 'Dm Bb F C Dm Bb Gm Bbmaj7',
        p: 'Bb C Dm Dm Bb C F Dm',
        c: 'Bb C F Dm Bb C F F',
        f: 'Bbmaj7 C7 F Dm7 Gm7 C7 F C7',
        b: 'Gm7 C7 F Bbmaj7 Gm7 C7 Dm7 Dm7',
        s: 'Dm F Bb C Dm F Bb C13',
      },
      motifs: {
        a: '0-2-4=5-4-0-2=4-5===6=5=4===2===',
        b: '5==65=4=2-0-2-4-5=4=2=0=2===4===',
        c: '0-2-4=5-4-2-4=5-6-6-5=4-2-4-5=6-',
        d: '7-7-8=7-6-5-6=7-8-8-7=6-5-4-5=4-',
        e: '7==89=8=7-5-4-5-9===8=7=5===7===',
        f: '7===8=9=8-7-5-4-6===5=4=5===4===',
        g: '0-0-2=4-5-4-2=4-6-6-5=4-2-4-5=6-',
        h: '7-7-8=7-6-5-6=7-8-8-7=6-5-4-5=4-',
        i: '0-7-0-4-0-7-2-0-0-7-0-4-2-4-2=0-',
        j: '2-9-2-5-2-9-4-2-2-9-2-5-4-5-4=2-',
        k: '2-2-4=5-4-2-4=5-6-6-5=4-2-4-5=4-',
        l: '8-8-7=6-5-4-5=6-7-7-6=5-4-2-4=2-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-7=6=--------7===6=5=3===5===',
        y: '5===6=7=--------4===3=2=3===2===',
        z: '----0=------0=------3=------3=--',
        w: '----6=------4=------5=------3=--'
      },
      sections: [
        'ijij|i|1|0|0|0|3||i|-', 'ijij|b|1|0|0|0|3||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'abab|f|1|0|0|1|1||v|-', 'abcd|f|1|0|0|1|1||v|-',
        'klkl|b|1|0|0|2|2||p|-', 'klkl|b|1|0|0|2|2||p|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'ghgh|s|1|0|0|2|2||s|zwzw', 'hghg|s|1|0|0|2|2||s|wzwz',
        'klkl|k|0|1|0|3|3||b|-', 'klkl|k|0|1|0|3|3||b|-',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx'
      ],
      bassSets: [BASS_2, BASS_3, BASS_5, BASS_7],
      arpSets: [ARP_4, ARP_2, ARP_7, ARP_6],
      counterTone: 'sq', counterGain: 0.075, arpGain: 0.033, arpOct: 12, stabGain: 0.036, bassGain: 0.16, leadGain: 0.148
    }),
    // 9. AFTERGLOW: C major, 138 bpm, 16 sections = 128 bars (3:43).
    // Form: intro, verse 1, verse 2, chorus, bridge, final chorus (no pre-chorus, no outro).
    makeRemix({
      // Ending theme: a warm, slow-burning C major supersaw ballad with an FM bass and a lifted last chorus.
      name: 'AFTERGLOW', bpm: 138, root: 60, mode: 'major', tone: 'super', sub: true,
      progs: {
        i: 'C G Am7 F C G F G',
        v: 'C Em7 F G C Am7 Dm7 G',
        c: 'F G C Am7 F G C C',
        f: 'Fmaj7 G7 Em7 Am7 Dm7 G7 C C',
        b: 'Am7 Dm7 G7 C Fmaj7 G7 Em7 Am7',
      },
      motifs: {
        a: '4==54=2=4-2-0-2-4===5=6=5===4===',
        b: '3===4=5=6-5-3-4-5=4=2=4=3===2===',
        c: '0-2-4=5-4-2-4=5-6-6-5=4-2-4-5=4-',
        d: '5-4-3=2-4-6-5=4-3-2-0=2-4-3-2-0-',
        e: '7==89=8=7-5-4-5-8===7=5=7===9===',
        f: '7===8=9=8-7-5-4-5===4=3=4===5===',
        i: '0-4-0-2-4-0-5-4-0-4-0-2-4-2-0=2-',
        j: '2-4-2-4-5-2-4-5-2-4-2-4-5-4-2=4-',
        k: '2-2-3=4-3-2-3=4-5-5-4=3-2-3-4=3-',
        l: '7-7-8=7-6-5-6=7-6-6-5=4-3-4-5=4-',
        // Second melody (x y): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '5==-7=6=--------6===5=3=5===7===',
        y: '5===6=7=--------3===2=1=2===3===',
      },
      sections: [
        'ijij|h|1|0|0|3|3||i|-', 'ijij|b|1|0|0|0|2||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'abab|f|1|0|0|1|1||v|-', 'abcd|f|1|0|0|1|1||v|-',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'efef|t|1|0|0|1|1||c|xyxy', 'fefe|t|1|0|0|1|1||c|yxyx',
        'klkl|k|0|1|0|3|3||b|-', 'klkl|k|0|1|0|3|3||b|-',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx',
        'efef|p|1|0|2|1|1|p|f|xyxy', 'fefe|p|1|0|2|1|1|p|f|yxyx'
      ],
      bassSets: [BASS_1, BASS_3, BASS_8, BASS_7],
      arpSets: [ARP_2, ARP_4, ARP_5, ARP_8],
      counterTone: 'sq', counterGain: 0.07, arpGain: 0.032, arpOct: 12, stabGain: 0.028, bassGain: 0.15, leadGain: 0.153
    }),
    // 10. OLD SUN: F major, 126 bpm, 15 sections = 120 bars (3:49).
    // Form: intro, verse 1, verse 2, chorus, final chorus, one-part outro (no bridge or solo).
    makeRemix({
      // Time travel: PAST mix of the SOLAR RUN theme. Slow, mellow, FM bass, sparse arps, half-time drums and a soft second melody: a faded memory of the Present.
      name: 'OLD SUN', bpm: 126, root: 65, mode: 'major', tone: 'saw', sub: true,
      progs: {
        i: 'Fmaj7 Dm7 Bb C Fmaj7 Dm7 Bb C',
        v: 'F Am7 Bb C Dm7 Am7 Bb C',
        c: 'Bb C F Dm7 Bb C F F',
        f: 'Bbmaj7 C7 Gm9 Dm7 Gm7 C7 F F',
        o: 'Bb C F F Bb C F F',
      },
      motifs: {
        a: '0-2-4=5=4-2-0=2-4===5=4=2===1===',
        b: '2-4-5=6=5-4-2=4-3===4=2=0===2===',
        c: '5==65=4=2-4-5=6-7===6=5=4===2===',
        d: '7==89=8=7-6-5-6-7===8=7=5===4===',
        g: '0-4-0-2-4-0-5-4-0-4-0-2-4-2-0=2-',
        h: '2-5-2-4-5-2-6-5-2-5-2-4-5-4-2=4-',
        // Second melody (x y): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '3==-3=2=----3=--5===4=3=2===0===',
        y: '5==-7=6=--------5===6=5=3===2===',
      },
      sections: [
        'ghgh|h|1|1|0|0|0||i|-', 'ghgh|h|1|1|0|0|0||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'abab|g|1|0|0|1|1||v|-', 'abcd|g|1|0|0|2|1||v|-',
        'cdcd|g|1|0|0|2|2||c|xyxy', 'dcdc|g|1|0|0|2|2||c|yxyx',
        'cdcd|g|1|0|0|2|2||c|xyxy', 'dcdc|g|1|0|0|2|2||c|yxyx',
        'cdcd|p|1|0|2|2|2|p|f|xyxy', 'dcdc|p|1|0|2|2|2|p|f|yxyx',
        'cdcd|p|1|0|2|2|2|p|f|xyxy', 'dcdc|g|1|0|2|2|2|p|f|yxyx',
        'ghgh|h|1|1|0|0|0||o|-'
      ],
      bassSets: [BASS_7, BASS_3, BASS_1],
      arpSets: [ARP_8, ARP_6, ARP_1],
      counterTone: 'sq', counterGain: 0.05, arpGain: 0.03, arpOct: 12, stabGain: 0.022, bassGain: 0.15, leadGain: 0.15
    }),
    // 11. LUMINA: A major, 148 bpm, 19 sections = 152 bars (4:06).
    // Form: one-part intro, verse 1, verse 2, pre-chorus, chorus, bridge, solo, final chorus.
    makeRemix({
      // Time travel: GOOD FUTURE mix of the SOLAR RUN theme. Bright, fast and full: slap bass, 16th arps, stabs and a brass-like second melody added on top.
      name: 'LUMINA', bpm: 148, root: 57, mode: 'major', tone: 'super', slap: true,
      kits: {g: 'solarFunk'},
      progs: {
        i: 'A E F#m7 D A E D E',
        v: 'A D F#m7 E A D E E',
        p: 'D E C#m7 F#m7 Bm7 D E E',
        c: 'D E A F#m7 D E A A',
        f: 'Dmaj7 E7 Bm9 F#m7 Bm7 E7 A A',
        b: 'F#m7 Bm7 E7 A Dmaj7 E7 C#m7 F#m7',
        s: 'D E A F#m7 D E A A',
      },
      motifs: {
        a: '0-2-4=5=4-2-0=2-4===5=4=2===1===',
        b: '2-4-5=6=5-4-2=4-3===4=2=0===2===',
        c: '5==65=4=2-4-5=6-7===6=5=4===2===',
        d: '7==89=8=7-6-5-6-7===8=7=5===4===',
        e: '4-4-5=4-2-2-4=5-6-6-7=6-5-4-5=4-',
        f: '7-7-8=7-6-5-6=7-8-8-7=6-5-4-5=4-',
        g: '0-4-0-2-4-0-5-4-0-4-0-2-4-2-0=2-',
        h: '2-5-2-4-5-2-6-5-2-5-2-4-5-4-2=4-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '3==-3=2=----3=--5===4=3=2===0===',
        y: '5==-7=6=--------5===6=5=3===2===',
        z: '----3=------2=------5=------3=--',
        w: '----6=------4=------5=------3=--'
      },
      sections: [
        'ghgh|i|1|0|0|0|3||i|-', 'abab|g|1|0|0|0|0||v|-',
        'abcd|g|1|0|0|0|0||v|-', 'abab|f|1|0|0|1|1||v|-',
        'abcd|f|1|0|0|1|1||v|-', 'efef|b|1|0|0|2|2||p|-',
        'effe|b|1|0|0|2|2||p|-', 'cdcd|t|1|0|0|1|1||c|xyxy',
        'dcdc|t|1|0|0|1|1||c|yxyx', 'cdcd|t|1|0|0|1|1||c|xyxy',
        'dcdc|t|1|0|0|1|1||c|yxyx', 'efef|k|0|1|0|3|3||b|-',
        'efef|k|0|1|0|3|3||b|-', 'efef|s|1|0|0|2|2||s|zwzw',
        'fefe|s|1|0|0|2|2||s|wzwz', 'cdcd|p|1|0|2|1|1|p|f|xyxy',
        'dcdc|p|1|0|2|1|1|p|f|yxyx', 'cdcd|p|1|0|2|1|1|p|f|xyxy',
        'dcdc|p|1|0|2|1|1|p|f|yxyx'
      ],
      bassSets: [BASS_9, BASS_1, BASS_5, BASS_7],
      arpSets: [ARP_5, ARP_1, ARP_7, ARP_6],
      counterTone: 'harsh', counterGain: 0.08, arpGain: 0.033, arpOct: 12, stabGain: 0.034, bassGain: 0.16, leadGain: 0.15
    }),
    // 12. BLACK SUN: F minor, 158 bpm, 25 sections = 200 bars (5:04).
    // Form: intro, verse 1, chorus, bridge, verse 2, second chorus, solo, second bridge, final chorus, one-part outro.
    makeRemix({
      // Time travel: BAD FUTURE mix of the SOLAR RUN theme. Same degrees in the parallel minor, 158 bpm: pumping 16th bass, trance arps, hard brass stabs and a dark bVI-bVII-i (Fm-Db-Eb-Ab) harmony.
      name: 'BLACK SUN', bpm: 158, root: 65, mode: 'minor', tone: 'harsh', slap: true,
      kits: {g: 'solarFunk'},
      progs: {
        i: 'Fm Fm Db Eb Fm Fm Db Dbmaj7',
        v: 'Fm Db Ab Eb Fm Db Eb Eb13',
        c: 'Db Eb Ab Fm Db Eb Fm Fm',
        f: 'Dbmaj7 Eb7 Abmaj7 Fm7 Bbm7 Eb7 Fm7 Fm7',
        b: 'Bbm7 Eb7 Abmaj7 Dbmaj7 Bbm7 Eb7 Fm7 Eb7',
        b2: 'Dbmaj7 Eb7 Abmaj7 Fm7 Bbm7 Eb7 Fm7 Eb7',
        s: 'Fm Ab Db Eb Fm Ab Db Eb13',
        o: 'Fm Db Fm Db Fm Db Eb Fm9',
      },
      motifs: {
        a: '0-2-4=5=4-2-0=2-4===5=4=2===1===',
        b: '2-4-5=6=5-4-2=4-3===4=2=0===2===',
        c: '5==65=4=2-4-5=6-7===6=5=4===2===',
        d: '7==89=8=7-6-5-6-7===8=7=5===4===',
        e: '4-4-5=4-2-2-4=5-6-6-7=6-5-4-5=4-',
        f: '7-7-8=7-6-5-6=7-8-8-7=6-5-4-5=4-',
        g: '0-4-0-2-4-0-5-4-0-4-0-2-4-2-0=2-',
        h: '2-5-2-4-5-2-6-5-2-5-2-4-5-4-2=4-',
        // Second melody (x y z w): a diatonic harmony line, mostly a third below, on the chorus, solo and final-chorus long notes.
        x: '3==-3=2=----3=--5===4=3=2===0===',
        y: '5==-7=6=--------5===6=5=3===2===',
        z: '----3=------2=------5=------3=--',
        w: '----6=------4=------5=------3=--'
      },
      sections: [
        'ghgh|i|1|0|0|0|3||i|-', 'ghgh|b|1|0|0|0|0||i|-',
        'abab|g|1|0|0|0|0||v|-', 'abcd|g|1|0|0|0|0||v|-',
        'cdcd|t|1|0|0|1|1||c|xyxy', 'dcdc|t|1|0|0|1|1||c|yxyx',
        'cdcd|t|1|0|0|1|1||c|xyxy', 'dcdc|t|1|0|0|1|1||c|yxyx',
        'efef|k|0|1|0|3|3||b|-', 'efef|k|0|1|0|3|3||b|-',
        'abab|f|1|0|0|1|1||v|-', 'abcd|f|1|0|0|1|1||v|-',
        'cdcd|t|1|0|0|1|1||c|xyxy', 'dcdc|t|1|0|0|1|1||c|yxyx',
        'cdcd|t|1|0|0|1|1||c|xyxy', 'dcdc|t|1|0|0|1|1||c|yxyx',
        'efef|s|1|0|0|2|2||s|zwzw', 'fefe|s|1|0|0|2|2||s|wzwz',
        'efef|k|0|1|0|3|3||b2|-', 'efef|k|0|1|0|3|3||b2|-',
        'cdcd|p|1|0|2|1|1|p|f|xyxy', 'dcdc|p|1|0|2|1|1|p|f|yxyx',
        'cdcd|p|1|0|2|1|1|p|f|xyxy', 'dcdc|p|1|0|2|1|1|p|f|yxyx',
        'ghgh|i|1|0|0|0|3||o|-'
      ],
      bassSets: [BASS_5, BASS_6, BASS_2, BASS_7],
      arpSets: [ARP_7, ARP_1, ARP_3, ARP_6],
      counterTone: 'sq', counterGain: 0.072, arpGain: 0.034, arpOct: 12, stabGain: 0.038, bassGain: 0.162, leadGain: 0.15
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
      // Mega Drive grit: a soft-clip WaveShaper after the music bus pushes the
      // mix into the warm, saturated FM sound of a YM2612 console soundtrack.
      const drive = ctx.createWaveShaper();
      const driveCurve = new Float32Array(1025);
      for (let i = 0; i < driveCurve.length; i++) driveCurve[i] = Math.tanh(((i / 512) - 1) * 1.9) * 0.82;
      drive.curve = driveCurve;
      drive.oversample = '2x';
      this.musicDrive = drive;
      this.musicGain.connect(drive);
      drive.connect(this.master);

      // Lead echo: leadBus -> 8th-note delay -> warm feedback loop -> music bus.
      this.leadBus = ctx.createGain();
      this.leadBus.gain.value = 1;
      this.leadBus.connect(this.musicGain);
      this.delay = ctx.createDelay(1.0);
      this.delay.delayTime.value = 0.25;
      const dfilt = ctx.createBiquadFilter();
      dfilt.type = 'lowpass';
      dfilt.frequency.value = 2400;
      const dfb = ctx.createGain();
      dfb.gain.value = 0.32;
      const dsend = ctx.createGain();
      dsend.gain.value = 0.38;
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

    // True once the audio context exists and is running (sound is unlocked).
    isLive() {
      return !!(this.ctx && this.ctx.state === 'running');
    }

    // ---------- boot splash fanfare ----------
    // Brand-new four-bar piece for the boot cards: D major, 155 bpm, 4 bars =
    // 6.19 s, the same length as INTRO_DUR. Bars 1-2 (NVintage card) swell with
    // pad, strings, a horn call, a soft saw arp pulse and a kick; a riser and a
    // tom pickup lead into bar 3. Bars 3-4 (SOLAR RUN 2019 card) land on the
    // brass and square-lead fanfare over bass, saw arp and a peak groove.
    startSplash() {
      this.ensure();
      if (!this.ctx || this.muted) return;
      this.stopSplash();
      const ctx = this.ctx;
      const made = [];
      const co = ctx.createOscillator.bind(ctx), cb = ctx.createBufferSource.bind(ctx);
      ctx.createOscillator = function () { const n = co(); made.push(n); return n; };
      ctx.createBufferSource = function () { const n = cb(); made.push(n); return n; };
      try {
        const t0 = ctx.currentTime + 0.06, beat = 60 / 155, bar = beat * 4, b2 = t0 + bar * 2;
        // Bars 1-2: the quiet card. Warm D chord and a horn call over strings.
        this.pad(50, t0, bar * 4.05, 0.085); this.pad(57, t0, bar * 4.05, 0.06); this.pad(62, t0, bar * 4.05, 0.05);
        this.strings(62, t0 + beat * 2, bar * 1.75, 0.052, -0.3); this.strings(66, t0 + beat * 2, bar * 1.75, 0.046, 0.3); this.strings(69, t0 + beat * 2, bar * 1.75, 0.046, 0);
        // Horn call: A-D-F#-A | F#-E-C#-E, soft and low in the mix.
        const hornSeq = [[69, 0, 2], [74, 2, 2], [78, 4, 2], [81, 6, 2], [78, 8, 2], [76, 10, 2], [73, 12, 2], [76, 14, 2]];
        hornSeq.forEach(n => this.lead(n[0], t0 + n[1] * beat * 0.5, n[2] * beat * 0.5 * 0.95, 0.075, -0.15, 'saw'));
        const arpA = [50, 57, 62, 57, 50, 57, 62, 57, 57, 61, 64, 61, 57, 61, 64, 61];
        arpA.forEach((n, i) => this.sawArp(n, t0 + i * beat * 0.5, 0.22, 0.036, i % 2 ? -0.22 : 0.22));
        for (let e = 0; e < 8; e++) this.kick(t0 + e * beat * 0.5, e % 4 === 0 ? 0.17 : 0.11);
        this.riser(t0 + bar * 1.5, bar * 0.5, 0.09);
        this.tom(t0 + bar * 2 - beat * 0.5, 0.15, 190); this.tom(t0 + bar * 2 - beat * 0.25, 0.17, 140);
        // Bars 3-4: the logo card. Brass fanfare, lead hook, bass, arp, groove.
        this.crash(b2, 0.2); this.kick(b2, 0.3);
        [50, 57, 62, 66, 69].forEach((n, i) => this.strings(n, b2, bar * 2 - 0.06, 0.055, [-0.25, 0.25, 0, -0.3, 0.3][i]));
        [[62, 0, .46], [69, 0, .46], [74, 0, .46], [62, 1.5, .22], [69, 1.5, .22], [62, 2.5, .2], [69, 2.5, .2],
         [66, 3, .45], [71, 3, .45], [74, 3, .45], [62, 5.5, .22], [69, 5.5, .22], [62, 6.5, .22], [69, 6.5, .22],
         [62, 7, .44], [66, 7, .44], [69, 7, .44], [74, 7, .44]].forEach(h => {
          this.brass(h[0], b2 + h[1] * beat, h[2], 0.062, 0.15);
        });
        const bassSeq = [38, 38, 45, 38, 50, 45, 38, 45, 38, 38, 45, 38, 43, 45, 50, 45];
        bassSeq.forEach((n, i) => this.bass(n, b2 + i * beat * 0.5, 0.3, 0.15));
        const leadSeq = [[69, 0, 1], [74, 1, 1], [78, 2, 1], [81, 3, 1], [86, 4, 1.5], [83, 5.5, .5], [81, 6, .5], [78, 6.5, .5], [81, 7, .5], [86, 7.5, .75]];
        leadSeq.forEach(n => this.lead(n[0], b2 + n[1] * beat, n[2] * beat * 0.94, 0.135, 0, 'sq'));
        const arpC = [62, 66, 69, 74, 69, 66, 62, 66, 62, 66, 69, 74, 78, 74, 69, 66, 62, 66, 69, 74, 69, 66, 62, 66, 66, 69, 74, 78, 81, 78, 74, 69];
        arpC.forEach((n, i) => this.sawArp(n, b2 + i * beat * 0.25, 0.16, 0.03, i % 2 ? -0.25 : 0.25));
        for (let s = 0; s < 32; s++) {
          const t = b2 + s * beat * 0.25, q = s % 16;
          if ([0, 2, 3, 4, 6, 8, 10, 11, 12, 14].indexOf(q) >= 0) this.kick(t, q === 0 ? 0.27 : 0.2);
          if (q === 4 || q === 12) this.snare(t, 0.17, true);
          if (q % 4 === 2) this.hat(t, 0.05, true); else if (q % 2 === 0) this.hat(t, q === 0 ? 0.05 : 0.035, false);
        }
        this.crash(b2 + bar, 0.13);
      } finally {
        ctx.createOscillator = co; ctx.createBufferSource = cb;
      }
      this.splashNodes = made;
    }

    // Cut the splash fanfare at once (used when the player skips the intro).
    stopSplash() {
      const nodes = this.splashNodes; this.splashNodes = null;
      if (!nodes || !this.ctx) return;
      const t = this.ctx.currentTime + 0.02;
      for (const n of nodes) { try { n.stop(t); } catch (e) { /* already stopped */ } }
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
        this.delay.delayTime.setTargetAtTime(Math.min(0.9, (60 / this.song.bpm) * 0.5), this.ctx.currentTime + 0.05, 0.04);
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
      if (this.delay) this.delay.delayTime.setValueAtTime(Math.min(0.9, (60 / this.song.bpm) * 0.5), now);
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
      const kit = DRUM_KITS[song.kits[sec]] || DRUM_KITS.solarDrive;
      const peak = !!song.peaks[sec];
      const calm = song.kits[sec] === 'solarBreak';

      // ---- drums ----
      const kc = kit.kick[st];
      if (kc === 'x') this.kick(t, (st === 0 || st === 8) ? 0.30 : 0.23);
      else if (kc === 'X') this.kick(t, 0.33);
      const sc = kit.snare[st];
      if (sc === 'x' || sc === 'X') this.snare(t, sc === 'X' ? 0.22 : ((st === 4 || st === 12) ? 0.19 : 0.11), peak || sec === 1);
      else if (sc === 'g') this.snare(t, 0.055, false);
      const hc = kit.hat[st];
      if (hc === 'x') this.hat(t, st % 4 === 0 ? 0.055 : 0.040, false);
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
      if (bar % 8 === 0 && st === 0) this.crash(t, sec > 0 ? 0.16 : 0.11);
      if (bar % 8 === 7 && st === 8) this.riser(t, sd * 8, calm ? 0.04 : 0.06);

      // ---- bass: FM bass, or slap bass on the stage themes; accents on the beat ----
      const bassArr = song.bassSets[song.secBass[sec]];
      const bp = bassArr[bar % bassArr.length];
      const bn = bp[st];
      if (bn != null) {
        const note = 36 + pc + bn;
        const acc = (st % 4 === 0) ? 1 : 0.84;
        const gate = sd * (st % 8 === 6 ? 1.6 : 0.92);
        if (song.slap) this.slapBass(note, t, gate, song.bassGain * acc);
        else this.bass(note, t, gate, song.bassGain * acc);
        if (song.sub) this.sub(note - 12, t, sd * 1.8, 0.08 * acc);
      }

      // ---- 16th-note chord-tone arpeggio through the echo bus ----
      const arpArr = song.arpSets[song.secArp[sec]];
      const ap = arpArr[bar % arpArr.length];
      const ai = ap[st];
      if (ai != null) {
        const an = v[ai % v.length] + 12 * Math.floor(ai / v.length) + song.arpOct;
        const ag = song.arpGain * (calm ? 1.15 : peak ? 1.1 : 1) * (st % 4 === 0 ? 1.12 : 0.9);
        this.sawArp(an, t, sd * 1.5, ag, st % 2 ? -0.35 : 0.35);
      }

      // ---- FM brass fanfare: kit stabs plus a chord call on every section downbeat ----
      if (kit.stab && kit.stab[st] === 'x') {
        const g = song.stabGain * (peak ? 1.5 : 1.2) * (calm ? 0.8 : 1);
        const d = (st === 0 || st === 8) ? sd * 2.6 : sd * 1.4;
        this.brass(v[0], t, d, g, -0.28);
        this.brass(v[2], t, d, g * 0.85, 0.28);
        this.brass(v[3], t, d, g * 0.8, 0.1);
        this.brass(v[1] + 12, t, d, g * 0.6, 0);
      }
      if (st === 0 && sec > 0 && !calm) {
        const fg = peak ? 0.064 : 0.046, fd = sd * 5.5;
        this.brass(v[1], t, fd, fg, -0.3);
        this.brass(v[2], t, fd, fg * 0.9, 0.3);
        this.brass(v[3], t, fd, fg, 0);
      }

      // ---- chord bed: strings carry every groove, the slow pad carries breakdowns ----
      if (st === 0) {
        const dur = sd * 16 * 1.02;
        if (song.pad[sec]) {
          this.pad(v[0], t, dur, 0.022);
          this.pad(v[1] + 12, t, dur, 0.015);
          this.pad(v[2] + 12, t, dur, 0.013);
          this.pad(v[3] + 12, t, dur, 0.012);
        } else {
          this.strings(v[0], t, dur, 0.027, -0.2);
          this.strings(v[1], t, dur, 0.020, 0.2);
          this.strings(v[2], t, dur, 0.017, -0.1);
          this.strings(v[3], t, dur, 0.014, 0.1);
        }
      }
      // ---- lead melody: 16th grid, '=' holds a note, octave double in big parts ----
      const li = bar * 16 + st;
      const ln = song.lead[li];
      if (ln > 0) {
        let len = 1;
        while (li + len < song.lead.length && song.lead[li + len] === -1) len++;
        const ld = sd * (len > 1 ? len * 0.97 : 1.9);
        const lg = song.leadGain * (calm ? 0.82 : 1);
        if (calm) {
          // Breakdown: a solo saw voice sings the hook over the pad, with a
          // soft lower octave from the strings.
          this.lead(ln, t, ld, lg * 0.82, 0, 'saw');
          this.strings(ln - 12, t, ld, 0.04, -0.25);
        } else {
          this.lead(ln, t, ld, lg, 0, song.tone);
          if (song.harm[sec]) this.lead(ln - 12, t, ld * 0.94, 0.055, -0.25, song.tone);
          if (peak) {
            // Peak fanfare: octave lead up top, brass an octave under the hook.
            this.lead(ln + 12, t, ld * 0.9, 0.045, 0.25, song.tone);
            this.brass(ln - 12, t, ld * 0.95, 0.042, 0.12);
          }
          // Fanfare answer: on long notes a lower brass voice answers the hook
          // on the chord (the second-melody layer).
          if (len >= 4) {
            this.brass(chordStep(v, ln, 1), t + sd * 2, sd * 3.0, 0.062, 0.3);
            this.brass(chordStep(v, ln, 2), t + sd * 3, sd * 2.4, 0.046, -0.3);
          }
        }
      }

      // ---- second melody (Melody 2): harmony line in thirds on the long notes ----
      const ci = bar * 16 + st;
      const cn = song.counter ? song.counter[ci] : 0;
      if (cn > 0 && !calm) {
        let clen = 1;
        while (ci + clen < song.counter.length && song.counter[ci + clen] === -1) clen++;
        const cd = sd * (clen > 1 ? clen * 0.96 : 1.8);
        this.lead(cn, t, cd, song.counterGain, 0.32, song.counterTone);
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
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain, cutoff: 1700, cutoffTo: 260, fm: true, ratio: 1, index: 2.6 });
      this.voice(midi, t, dur * 0.85, { type: 'square', gain: gain * 0.45, cutoff: 1300, cutoffTo: 240, detune: 5 });
    }
    // Short detuned saw arp voice with a bright filter snap.
    sawArp(midi, t, dur, gain, pan) {
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain, cutoff: 5800, cutoffTo: 1700, detune: -6, bus: this.leadBus, pan: pan || 0 });
      this.voice(midi + 12, t, dur * 0.55, { type: 'square', gain: gain * 0.4, cutoff: 6600, cutoffTo: 2400, bus: this.leadBus, pan: -(pan || 0) });
    }
    // Lead voice in the four Solar Drive flavours: 'super' wide trance supersaw,
    // FM square ('sq'), detuned saw ('saw') and FM brass-style 'harsh'. All feed
    // the 8th-note echo bus.
    lead(midi, t, dur, gain, pan, tone) {
      const p = pan || 0;
      if (tone === 'super') {
        // Trance supersaw: three detuned saws spread across the stereo field
        // plus a square for bite.
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.6, cutoff: 7400, cutoffTo: 4600, detune: -12, vibrato: true, bus: this.leadBus, pan: p - 0.3 });
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.6, cutoff: 7200, cutoffTo: 4600, detune: 11, bus: this.leadBus, pan: p + 0.3 });
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.5, cutoff: 6200, cutoffTo: 3800, detune: 0, bus: this.leadBus, pan: p });
        this.voice(midi, t, dur * 0.95, { type: 'square', gain: gain * 0.34, cutoff: 5000, cutoffTo: 3200, bus: this.leadBus, pan: -p });
      } else if (tone === 'saw') {
        // Detuned saw lead: two saws a little apart, soft vibrato.
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.75, cutoff: 6600, cutoffTo: 3400, detune: -7, vibrato: true, bus: this.leadBus, pan: p - 0.18 });
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.75, cutoff: 6200, cutoffTo: 3200, detune: 8, vibrato: true, bus: this.leadBus, pan: p + 0.18 });
        this.voice(midi, t, dur, { type: 'square', gain: gain * 0.3, cutoff: 5200, cutoffTo: 3000, fm: true, ratio: 2, index: 0.8, bus: this.leadBus, pan: p });
      } else if (tone === 'harsh') {
        // Harsh brass-style synth: FM saw over an FM square.
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.8, cutoff: 7000, cutoffTo: 2800, fm: true, ratio: 1.01, index: 2.1, vibrato: true, bus: this.leadBus, pan: p - 0.25 });
        this.voice(midi, t, dur, { type: 'square', gain: gain * 0.5, cutoff: 5600, cutoffTo: 2600, fm: true, ratio: 2, index: 1.3, bus: this.leadBus, pan: p + 0.25 });
      } else {
        // FM square lead: square carrier with a saw body.
        this.voice(midi, t, dur, { type: 'square', gain: gain, cutoff: 6600, cutoffTo: 3800, fm: true, ratio: 2.005, index: 1.05, vibrato: true, bus: this.leadBus, pan: p });
        this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.5, cutoff: 4400, cutoffTo: 2600, detune: 6, bus: this.leadBus, pan: -p * 0.7 });
      }
    }
    // String machine for the chord bed: detuned saws and a triangle with a soft
    // swell and a held body, one chord tone per call.
    strings(midi, t, dur, gain, pan) {
      if (!this.ctx) return;
      const ctx = this.ctx, f = mtof(midi), p = pan || 0;
      for (const [det, type, w, cut] of [[-8, 'sawtooth', 0.5, 4200], [8, 'sawtooth', 0.5, 4200], [0, 'triangle', 0.7, 3400]]) {
        const o = ctx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f, t); o.detune.setValueAtTime(det, t);
        const g = ctx.createGain();
        const peak = gain * w;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + Math.min(0.22, dur * 0.25));
        g.gain.setValueAtTime(peak, t + dur * 0.72);
        g.gain.linearRampToValueAtTime(0.0001, t + dur * 0.98);
        const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut;
        o.connect(g); g.connect(fl);
        if (p && ctx.createStereoPanner) {
          const pn = ctx.createStereoPanner();
          pn.pan.value = type === 'sawtooth' ? p + (det < 0 ? -0.2 : 0.2) : p;
          fl.connect(pn); pn.connect(this.musicGain);
        } else {
          fl.connect(this.musicGain);
        }
        o.start(t); o.stop(t + dur + 0.05);
      }
    }
    // Slap bass: square FM pop with a short bright body.
    slapBass(midi, t, dur, gain) {
      const d = Math.min(dur, 0.26);
      this.voice(midi, t, d, { type: 'square', gain: gain, cutoff: 4400, cutoffTo: 620, fm: true, ratio: 1, index: 3.6 });
      this.voice(midi, t, d * 0.9, { type: 'sawtooth', gain: gain * 0.5, cutoff: 3000, cutoffTo: 460, detune: -5 });
    }
    // FM brass stab: two detuned saws with a fast filter snap.
    brass(midi, t, dur, gain, pan) {
      const p = pan || 0;
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain, cutoff: 3900, cutoffTo: 1100, detune: -5, fm: true, ratio: 1, index: 1.0, pan: p });
      this.voice(midi, t, dur, { type: 'sawtooth', gain: gain * 0.7, cutoff: 3500, cutoffTo: 1000, detune: 7, pan: -p });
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
      this.noise(t, open ? 0.18 : 0.035, gain, 'highpass', open ? 7000 : 9200);
    }
    crash(t, gain) {
      this.noise(t, 0.9, gain, 'highpass', 5200);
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
      o.frequency.setValueAtTime(172, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.20);
      o.connect(g);
      g.connect(this.musicGain);
      o.start(t);
      o.stop(t + 0.22);
      // beater click so the kick cuts through the mix on small speakers
      this.noise(t, 0.02, gain * 0.16, 'highpass', 2400);
    }

    snare(t, gain, gated) {
      if (!this.ctx) return;
      this.noise(t, gated ? 0.24 : 0.155, gain, 'bandpass', 1900);
      this.noise(t, 0.075, gain * 0.55, 'highpass', 4400);
      if (gated) this.noise(t + 0.01, 0.24, gain * 0.32, 'highpass', 3400);
      const ctx = this.ctx;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(205, t);
      o.frequency.exponentialRampToValueAtTime(105, t + 0.09);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain * 0.55, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(g);
      g.connect(this.musicGain);
      o.start(t);
      o.stop(t + 0.13);
    }

    // ---------- sound effects ----------
    sfxStart() {
      this.sfxNotes([[69, 0, .1], [72, .11, .1], [76, .22, .1], [81, .33, .24]], 'sawtooth', .22, { cutoff: 5800, index: 1.2 });
      if (this.ctx) { const n = this.ctx.currentTime; this.noise(n, 0.05, 0.12, 'highpass', 3600, this.sfxGain); this.sweep(38, 31, 0.2, { type: 'sine', gain: 0.2, cutoff: 700, cutoffTo: 220 }); }
    }
    sfxTurbo() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + 0.005;
      // Low thump + filtered whoosh + noise blast: a rocket burst, not a high squeal.
      this.sweep(38, 28, 0.34, { type: 'sine', gain: 0.28, cutoff: 600, cutoffTo: 180 });
      this.sweep(45, 80, 0.65, { type: 'sawtooth', gain: 0.18, cutoff: 800, cutoffTo: 3800 });
      this.noise(now, 0.58, 0.13, 'bandpass', 1400, this.sfxGain);
      this.noise(now + 0.06, 0.34, 0.09, 'bandpass', 3800, this.sfxGain, 900);
    }
    sfxPass() { this.sfxNotes([[84, 0, .045], [89, .045, .09]], 'sawtooth', .17, { cutoff: 6400, index: 1.4 }); }
    sfxWarn() { this.sfxNotes([[86, 0, .085], [86, .16, .085]], 'sawtooth', .2, { cutoff: 5200, index: 1.5, ratio: 1.5 }); }
    sfxJump() { if (this.ctx) this.sweep(48, 82, 0.32, { type: 'sawtooth', gain: 0.2, cutoff: 2200, cutoffTo: 5200 }); }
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
    // Traffic cone hit: a hollow plastic thunk with a short clatter after it.
    sfxCone() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.noise(now, 0.12, 0.26, 'bandpass', 900, this.sfxGain, 420);
      this.sweep(46, 30, 0.14, { type: 'triangle', gain: 0.2, cutoff: 900, cutoffTo: 300 });
      this.sfxNotes([[58, 0.05, .05], [52, 0.11, .07]], 'triangle', .1, { cutoff: 1400, index: 1.2 });
    }
    sfxCrash() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.noise(now, 0.5, 0.42, 'lowpass', 1200, this.sfxGain);
      this.noise(now, 0.22, 0.22, 'bandpass', 3200, this.sfxGain, 900);
      this.sweep(55, 24, 0.55, { type: 'sawtooth', gain: 0.26, cutoff: 2800, cutoffTo: 300 });
      this.sfxNotes([[50, 0.02, .08], [45, 0.1, .12]], 'sawtooth', .14, { cutoff: 3800, index: 1.1 });
    }
    sfxStageClear() {
      this.sfxNotes([[72, 0, .12], [76, .12, .12], [79, .24, .12], [84, .36, .15], [88, .52, .36]], 'sawtooth', .22, { cutoff: 5600, index: 1.2 });
      this.sfxNotes([[60, 0, .24], [64, .24, .24], [67, .36, .15], [72, .52, .36]], 'sawtooth', .13, { cutoff: 3200, index: 0.9, ratio: 1 });
      if (this.ctx) this.noise(this.ctx.currentTime + 0.52, 0.5, 0.1, 'highpass', 5200, this.sfxGain);
    }
    sfxGameOver() { this.sfxNotes([[69, 0, .22], [65, .24, .22], [62, .48, .22], [57, .72, .52]], 'sawtooth', .25, { cutoff: 3200, index: 0.9 }); }
    sfxWin() {
      this.sfxNotes([[72, 0, .12], [76, .12, .12], [79, .24, .12], [84, .36, .12], [88, .48, .12], [91, .6, .15], [96, 0.78, .72]], 'sawtooth', .22, { cutoff: 5800, index: 1.3 });
      this.sfxNotes([[48, 0, .5], [53, .5, .5], [60, 1.0, .5]], 'sawtooth', .15, { cutoff: 1400, index: 0.8 });
      if (this.ctx) { const n = this.ctx.currentTime; this.noise(n, 0.5, 0.11, 'highpass', 5200, this.sfxGain); this.noise(n + 0.78, 0.8, 0.13, 'highpass', 5000, this.sfxGain); }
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
    sfxCheckpoint() { this.sfxNotes([[76, 0, .07], [81, .07, .07], [88, .14, .22]], 'sawtooth', .22, { cutoff: 6200, index: 1.1 }); }
    // Time pickup: a short sparkle.
    sfxPickup() { this.sfxNotes([[84, 0, .05], [88, .05, .05], [91, .1, .12]], 'sawtooth', .19, { cutoff: 6400, index: 1.2 }); }
    // Time card taken: a bright three-note chime that says the gate is armed.
    sfxCard() { this.sfxNotes([[79, 0, .06], [86, .06, .06], [91, .12, .16]], 'sawtooth', .22, { cutoff: 6200, index: 1.0 }); }
    // Time gate jump: a low boom, a rising whoosh and a bright arpeggio.
    sfxTimeWarp() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + 0.005;
      this.sweep(38, 26, 0.42, { type: 'sine', gain: 0.28, cutoff: 420, cutoffTo: 140 });
      this.sweep(57, 93, 0.55, { type: 'sawtooth', gain: 0.15, cutoff: 700, cutoffTo: 5200 });
      this.noise(now, 0.5, 0.12, 'bandpass', 900, this.sfxGain, 3600);
      this.sfxNotes([[76, 0.04, .07], [81, 0.11, .07], [85, 0.18, .07], [88, 0.25, .07], [93, 0.32, .3]], 'sawtooth', .19, { cutoff: 6000, index: 1.2 });
    }
    // Taunt key: a rising slide then a falling slide, like a shouted "yee-haw".
    sfxYeehaw() {
      if (!this.ctx) return;
      this.sweep(74, 83, 0.15, { type: 'square', gain: 0.17, cutoff: 3600 });
      this.sweep(84, 67, 0.3, { type: 'square', gain: 0.17, cutoff: 3200 });
    }
    // Short pre-stage track jingle, one flavour per music track: root arpeggio up.
    sfxJingle(trackIdx) {
      const roots = [62, 57, 67, 66, 64, 60, 58, 64, 62, 60, 65, 57, 65];   // one root per track: title, main 1..4, bonus 1..4, ending, past, good, bad
      const r = roots[(((trackIdx | 0) % roots.length) + roots.length) % roots.length];
      const seq = [r, r + 4, r + 7, r + 12, r + 7, r + 12, r + 16, r + 19];
      const list = seq.map((n, k) => [n, k * 0.085, k === 7 ? 0.34 : 0.08]);
      list.push([r - 12, 0, 0.62], [r, 0, 0.62], [r + 7, 0, 0.62]);
      this.sfxNotes(list, 'sawtooth', .19, { cutoff: 5600, index: 1.15 });
    }
    // Police chase start: a four-note alarm.
    sfxChase() { this.sfxNotes([[76, 0, .09], [79, .1, .09], [76, .2, .09], [79, .3, .16]], 'sawtooth', .20, { cutoff: 4600, index: 1.4, ratio: 1.5 }); }
    sfxEscaped() { this.sfxNotes([[72, 0, .08], [76, .08, .08], [79, .16, .08], [84, .24, .24]], 'sawtooth', .22, { cutoff: 5600, index: 1.2 }); }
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
