# Changelog

## V3.83

### New in-race HUD (from the hand sketch)

The race HUD is now one housing that follows the sketch, from left to right:

- Low clock block: the race clock `MM'SS` in big digits, the `TIME` caption and the era stamp (`PAST`, `PRESENT`, ...).
- Sloped POWER bank: nine oval pips climb the slope from left to right and fill with boost charge.
- Raised roof block: the state box (`CHARGE`, `CHARGING`, `READY`, `ROCKET`, `BOOST!`), `TURBO` with four pips, and the gear window (`AUTO`, or `LOW` / `HIGH` in manual).
- Dials: a round speedometer dial with a needle and tick dots, a smaller boost-pressure dial on its top-right, and a round turbo lamp below.
- Readout plate: big speed digits with `KM/H`, a divider, and the `SCORE` plate.
- Base rail: era stamp, `STG 1/4` and the stage name, the position badge (`5TH`), `CP 1/4`, the chequered finish mark, and the segmented progress bar.

All HUD colours come from the player car paint. Silver, white and black paints use an ice-blue tint.

### Fixed
- `BOOST!` speed digits drew with the wrong colour list. They now use the LED palette.
- LED digits (clock, speed, score): top row softened so the digits do not wash out to white.
- Clock block top, clock digits, speed digits and `KM/H` nudged to sit clean inside their blocks.

### Build
- Title screen: V3.83.
- Android: versionName 3.83, versionCode 100.
- Single-file HTML: rebuilt.

## V3.82

### Music

The soundtrack is rebuilt from the original OutRun 2019 music as layered scores instead of the old generated trance tracks:

- 6 score transcriptions fill the 13 track slots: Hot Fire (tracks 0, 10) and Victorious (9, 11) from VGM chip logs; Feel the Beat (1, 7), Running Pleasure (2, 8, 12), Steal Into the Night (3, 6) and Relight My Fire (4, 5) from MIDI files.
- New engine in `audio.js`: layers for bass, slap bass, arp, pluck, lead, flute, bell, strings, chords, brass and drums, with echo layers, new synth voices and 9 drum voices.
- Songs loop in place at the end. Turbo adds 16th-note hats.
- Layer gains tuned against the loudness of the old engine.

### Build
- Title screen: V3.82.
- Android: versionName 3.82, versionCode 99.
- Single-file HTML: rebuilt.

## V3.81

### Fixed
- DUSK HARBOR fork: the right-hand BEACON post stood past the road edge, over the water. It now stands on the rumble strip at the road edge. Other fork posts do not change.
- FREEWAY signs and all billboards: the color badge covered the second line of text. The badge is now a small block in the bottom-right corner. All sign text reads in full (FREEWAY 19 NORTH / SOUTH / EAST / WEST, EXIT 19, NEXT EXIT, REST AREA, and the rest).
- Light poles: right-hand lamps face the road on every stage. The old APK (V3.76) had no mirrored lamp sprite, so right-hand lamps faced away.

### Time toll and time lane
- The pass card now floats on the median 18 road segments before the lane paint starts. You can take the card before the lane opens.
- A cantilever sign (TIME TOLL / HOV 2+ / LANE) stands 20 segments before the card.
- Two MILE markers stand at card + 24 and card + 76 segments (52 apart, consecutive numbers).
- The gate stands 66 segments after the card. The lane closes 92 segments after the gate.
- FUTURE lane with the card: GOOD FUTURE (+2 sec).
- FUTURE lane without the card: BAD FUTURE (+2 sec).
- PAST lane without the card: NO PASS - GANTRY CLOSED. The era does not change.
- PAST lane with the card: PAST (+2 sec).
- Traffic and the autopilot stay out of the toll zone before the card.

### Build
- Title screen: V3.81.
- Android: versionName 3.81, versionCode 98.
- Single-file HTML: rebuilt.

## Earlier changes (V3.61 to V3.80, summary)

- V3.61–V3.64: time travel. Each stage has PAST, PRESENT, GOOD FUTURE and BAD FUTURE worlds with their own skies, skylines and music. Time cards and gate arches became HOV-style time-toll lanes on the median: pass card, toll gantry, cantilever sign and mile markers. A toll lane is closed to traffic while it is open.
- V3.65–V3.67: signs reworked to MUTCD clearance rules and set lower, so the words read before you pass under. The pass card is shown on the windscreen HUD and is needed for every jump.
- V3.68–V3.70: exit and on-ramps are real road surface with painted gores. Each stage has 18 named exits with signs and gantries. Fork interchanges have slip roads on both sides. Grace lanes use a dashed line. New electronic speed-limit sign.
- V3.72: every stage has edge lines, hard shoulders and guardrails. Two-way stages have a planted median. Road crossings are overpasses only. New 2.5D skylines with three depth layers and landmarks for all 8 stages.
- V3.73–V3.74: START RACE opens Stage Select first. You can start from any unlocked main stage. New ROUTE GPS panel. Sunset Coast has a movable barrier, and Storm Coast is left-hand drive. Good Future uses a copper-bronze look. Two-way traffic runs the whole stage. More FREEWAY boards. Car Select opens from Stage Select.
- V3.75–V3.76: two-way forks are true Y splits. Each branch is a full two-way road, and both legs use the same bend.
- V3.77: two-band rocket boost (rainbow POWER + white TURBO). Boost fires when the white band is full. All four main stages are open from the start.
- V3.78–V3.80: longer forks, a FORK AHEAD gantry with LEFT / RIGHT / AHEAD, a tunnel approach, interior and exit, and bridge gateways with a SKY BRIDGE sign. New guide-style route posts, readable tunnel gantry and sky-bridge rail. All lamps face the road.
