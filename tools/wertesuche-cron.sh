#!/bin/bash
# Wöchentliche Wertesuche vom eigenen Server, denn GitHub erreicht die amtlichen Seiten nicht zuverlässig. Meldet Funde als Issue.
# Eingerichtet auf dem elitedesk für den Benutzer claude (crontab -l), Verlauf in ~/workspace/rentspannt-wertesuche.log
set -u
echo "$(date '+%F %H:%M') Wertesuche"
cd "$(dirname "$0")/.." || exit 1
export PATH="$HOME/.local/bin:$HOME/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null
arbeit=$(mktemp -d); trap 'rm -rf "$arbeit"' EXIT
git clone -q --depth 1 https://github.com/pbfman/rentspannt "$arbeit/r" || exit 1
ln -s "$PWD/node_modules" "$arbeit/r/node_modules"
cd "$arbeit/r" || exit 1
node tools/wertesuche.mjs; code=$?
case $code in
  0) exit 0 ;;
  10) titel='Wertesuche: neue Werte bestätigt' ;;
  20) titel='Wertesuche: bitte ansehen' ;;
  30) titel='Wertesuche: Seiten nicht erreichbar' ;;
  *) echo "Die Suche ist mit Code $code abgebrochen."; exit "$code" ;;
esac
GH_TOKEN=$(printf 'protocol=https\nhost=github.com\n\n' | git credential fill | sed -n 's/^password=//p') node tools/melde.mjs "$titel" suche/bericht.md
