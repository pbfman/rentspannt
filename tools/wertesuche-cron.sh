#!/bin/bash
# Wöchentliche Wertesuche vom eigenen Server, falls GitHub die amtlichen Seiten nicht erreicht. Meldet Funde als Issue.
# Einrichten (einmal):  (crontab -l 2>/dev/null; echo "23 6 * * 1 $(realpath tools/wertesuche-cron.sh)") | crontab -
set -u
cd "$(dirname "$0")/.." || exit 1
export PATH="$HOME/.local/bin:$HOME/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null
arbeit=$(mktemp -d); trap 'rm -rf "$arbeit"' EXIT
git clone -q --depth 1 https://github.com/pbfman/rentspannt "$arbeit/r" || exit 1
ln -s "$PWD/node_modules" "$arbeit/r/node_modules"
cd "$arbeit/r" || exit 1
node tools/wertesuche.mjs; code=$?
[ "$code" = 0 ] && exit 0
titel="Wertesuche: $([ "$code" = 10 ] && echo 'neue Werte bestätigt' || echo 'bitte ansehen')"
token=$(printf 'protocol=https\nhost=github.com\n\n' | git credential fill | sed -n 's/^password=//p')
api() { curl -sS -H "Authorization: Bearer $token" -H 'Accept: application/vnd.github+json' "$@"; }
# Kein zweites Issue, solange eines mit demselben Titel offen ist
api 'https://api.github.com/repos/pbfman/rentspannt/issues?state=open&per_page=100' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.exit(JSON.parse(s).some(i=>i.title===process.argv[1])?0:1))' "$titel" && exit 0
node -e 'console.log(JSON.stringify({title:process.argv[1],body:require("fs").readFileSync("suche/bericht.md","utf8")}))' "$titel" | api -X POST -d @- https://api.github.com/repos/pbfman/rentspannt/issues >/dev/null
