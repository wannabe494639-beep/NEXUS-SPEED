#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
bt="${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}"
jar="$ANDROID_HOME/platforms/android-35/android.jar"
out=$(mktemp -d)
npm run build
mkdir "$out/classes"
java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -bootclasspath "$bt/core-lambda-stubs.jar:$jar" -d "$out/classes" android/MainActivity.java
"$bt/d8" --min-api 26 --lib "$jar" --output "$out" $(find "$out/classes" -name '*.class')
"$bt/aapt" package -f -M android/AndroidManifest.xml -I "$jar" -S android/res -A dist -F "$out/raw.apk"
(cd "$out" && zip -q raw.apk classes.dex)
"$bt/zipalign" -f 4 "$out/raw.apk" "$out/aligned.apk"
"$bt/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEY_PASS --v4-signing-enabled false --out NEXUS-SPEED-v1.0.4.apk "$out/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs NEXUS-SPEED-v1.0.4.apk
