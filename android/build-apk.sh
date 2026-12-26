#!/usr/bin/env bash
# Build the OVERDRIVE 2019 Android APK from the web files in the project root.
# Needs: JDK 17, Android SDK build-tools 34.0.0, platform android-34, zip, keytool.
# Usage: JAVA_HOME=/path/to/jdk ANDROID_HOME=/path/to/sdk ./android/build-apk.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ]; then
  echo "Set ANDROID_HOME to an Android SDK with platforms/android-34 and build-tools/34.0.0." >&2
  exit 1
fi
BT="$SDK/build-tools/34.0.0"
PLATFORM="$SDK/platforms/android-34/android.jar"
BUILD="$ANDROID_DIR/.build"
OUT="$ROOT/SolarRun2019.apk"
KS="$ANDROID_DIR/overdrive.keystore"
KS_PASS="overdrive2019"

rm -rf "$BUILD"
mkdir -p "$BUILD/assets/www" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex"

# The web game is packaged as-is; no build step is needed for HTML/CSS/JS.
cp "$ROOT/index.html" "$ROOT/style.css" "$ROOT/audio.js" "$ROOT/art.js" "$ROOT/game.js" "$BUILD/assets/www/"

# Resources (launcher icons + theme).
"$BT/aapt2" compile --dir "$ANDROID_DIR/res" -o "$BUILD/res.zip"

# Manifest, resources, assets and R.java.
"$BT/aapt2" link \
  -o "$BUILD/base.apk" \
  -I "$PLATFORM" \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  -A "$BUILD/assets" \
  --java "$BUILD/gen" \
  --min-sdk-version 23 \
  --target-sdk-version 34 \
  "$BUILD/res.zip"

# Java -> class files -> classes.dex.
find "$BUILD/gen" "$ANDROID_DIR/src" -name '*.java' > "$BUILD/sources.txt"
javac -source 8 -target 8 -Xlint:-options -bootclasspath "$PLATFORM" -classpath "$PLATFORM" -d "$BUILD/classes" @"$BUILD/sources.txt"
CLASSES=$(find "$BUILD/classes" -name '*.class' -print)
"$BT/d8" --release --lib "$PLATFORM" --min-api 23 --output "$BUILD/dex" $CLASSES

# Put classes.dex at the APK root.
(cd "$BUILD/dex" && zip -q -j "$BUILD/base.apk" classes.dex)

# Align and sign (APK Signature Scheme v1 + v2).
"$BT/zipalign" -f -p 4 "$BUILD/base.apk" "$BUILD/aligned.apk"

if [ ! -f "$KS" ]; then
  keytool -genkeypair \
    -keystore "$KS" -storepass "$KS_PASS" -keypass "$KS_PASS" \
    -alias overdrive -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=SolarRun 2019, OU=Games, O=SolarRun, L=Tokyo, S=Tokyo, C=JP"
fi

"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" --ks-key-alias overdrive --out "$OUT" "$BUILD/aligned.apk"
"$BT/apksigner" verify "$OUT"
"$BT/zipalign" -c -p 4 "$OUT"

echo "Built $OUT"
