#!/bin/bash
# Holt die zuletzt gebaute Verkaufsfassung von GitHub und unterschreibt sie mit dem Hochlade-Schlüssel.
# Schlüssel und Passwort liegen außerhalb des Repositorys: ~/workspace/rentspannt-zugang/ (hochladen.jks, hochladen-passwort.txt)
#   tools/unterschreiben.sh ZUGANG_ORDNER DATEI.aab ZIEL.aab
set -euo pipefail
zugang=$1; quelle=$2; ziel=$3
java=${JAVA_HOME:+$JAVA_HOME/bin/}
"${java}jarsigner" -keystore "$zugang/hochladen.jks" -storepass:file "$zugang/hochladen-passwort.txt" -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "$ziel" "$quelle" hochladen >/dev/null
"${java}jarsigner" -verify "$ziel" | grep -q 'jar verified' && echo "Unterschrieben: $ziel"
