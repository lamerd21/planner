#!/bin/bash
set -eu
cd "$(dirname "$0")"
sdk=${SDK:-../sdk}
bt=$sdk/android-15
jar=$sdk/android-35/android.jar
mkdir -p build/classes
python3 config.py
java -jar "$sdk/ecj-3.38.0.jar" -1.8 -proc:none -cp "$jar" -d build/classes Main.java Usage.java Cloud.java build/Endpoint.java
"$bt/d8" --min-api 26 --lib "$jar" --output build build/classes/ir/local/dayplanner/*.class
"$bt/aapt" package -f -M AndroidManifest.xml -I "$jar" -S res -A assets -F build/raw.apk
(cd build && zip -q raw.apk classes.dex)
"$bt/zipalign" -f 4 build/raw.apk build/aligned.apk
key="$sdk/debug.jks"
if [ ! -f "$key" ]; then
keytool -genkeypair -alias androiddebugkey -keystore "$key" -storepass android -keypass android -keyalg RSA -validity 10000 -dname CN=AndroidDebug
fi
"$bt/apksigner" sign --ks "$key" --ks-pass pass:android --out Planner.apk build/aligned.apk
"$bt/apksigner" verify --verbose Planner.apk
