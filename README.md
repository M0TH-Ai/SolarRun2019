# Solar Run 2019

A 16-bit highway racer that runs in the browser. No libraries, no build step.
All art, code and music are made in code.

Current version: **V3.93**

## Play

- Browser: open `index.html` from a local web server, or open `SolarRun2019.html` (one file, all code inlined).
- Android: install `SolarRun2019.apk` (version 3.83, versionCode 100).

Controls: Arrows / WASD to drive, `C` gear, `Enter` start, `P` pause, `M` sound.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css`, `audio.js`, `art.js`, `game.js` | The game |
| `SolarRun2019.html` | The same build as one file |
| `SolarRun2019.apk` | Android build |
| `android/` | Android wrapper source and `build-apk.sh` |
| `CHANGELOG.md` | Version history |

`android/build-apk.sh` needs JDK 17 and Android SDK build-tools 34.0.0. It makes a signing key (`android/overdrive.keystore`) on the first run if the file is missing. The key is not stored in this repo.
Keep your own key so each APK update uses the same signature.
