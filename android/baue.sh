#!/bin/zsh
# Baut die Android-App ohne Gradle, nur mit den Werkzeugen aus dem Android-SDK und einem JDK ab 17.
# Vorher: npm run heft:build. Ergebnis: android/bau/Bogen-<Version>.apk
#
# Unterschrieben wird mit BOGEN_SCHLUESSEL (Datei) und BOGEN_PASSWORT (Datei mit dem Passwort).
# Fehlt der Schlüssel, bleibt die App ohne Unterschrift.
set -eu
cd "${0:A:h}"
VERSION=0.9; NR=1
SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
W="$(ls -d $SDK/build-tools/* | sort -V | tail -1)"
P="$SDK/platforms/android-36/android.jar"
[[ -f ../heft/dist/index.html ]] || { echo "Erst das Heft bauen: npm run heft:build"; exit 1 }
B=bau; mkdir -p $B
A="$(mktemp -d $B/lauf.XXXX)"; mkdir -p $A/assets $A/java $A/klassen $A/dex
cp -R ../heft/dist $A/assets/heft
$W/aapt2 compile --dir res -o $A/res.zip
$W/aapt2 link -o $A/roh.apk -I $P --manifest AndroidManifest.xml --java $A/java -A $A/assets \
  --min-sdk-version 29 --target-sdk-version 36 --version-code $NR --version-name "$VERSION" $A/res.zip
javac -nowarn --release 17 -cp $P -d $A/klassen $(find src $A/java -name '*.java')
$W/d8 --release --min-api 29 --lib $P --output $A/dex $(find $A/klassen -name '*.class')
zip -qj $A/roh.apk $A/dex/classes.dex
$W/zipalign -f 4 $A/roh.apk $A/gerade.apk
Z="$B/Bogen-$VERSION.apk"
if [[ -n "${BOGEN_SCHLUESSEL:-}" ]]; then
  $W/apksigner sign --ks "$BOGEN_SCHLUESSEL" --ks-pass "file:$BOGEN_PASSWORT" --out $Z $A/gerade.apk
  $W/apksigner verify --verbose $Z | head -4
else
  cp $A/gerade.apk $Z; echo "Ohne Unterschrift gebaut"
fi
ls -lh $Z
