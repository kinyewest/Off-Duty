#!/bin/bash
# Unzips the finished download somewhere new, opens the game like a player would, and closes its window again.
set -euo pipefail
cd "$(dirname "$0")/.."
try=$(mktemp -d)
/c/Windows/System32/tar.exe -xf "dist/OffDuty-$(node -p "require('./package.json').version").zip" -C "$(cygpath -w "$try")"

# --game-port keeps this copy away from a game that's already open. The other port lets us look at its window.
"$try/Off Duty/Off Duty.exe" --game-port=47499 --remote-debugging-port=47498 &
app=$!
windows() { curl -fsS http://127.0.0.1:47498/json; }
for i in {1..60}; do windows 2> /dev/null | grep -q '"title": "Off Duty"' && break; sleep 1; done
sleep 5
windows | grep '"title": "Off Duty"' # still there?
curl -fsS -X POST http://127.0.0.1:47499/api/solo

id=$(windows | grep -o '"id": "[^"]*' | cut -d '"' -f 4)
curl -fsS "http://127.0.0.1:47498/json/close/$id"
for i in {1..40}; do
  kill -0 $app 2> /dev/null || { echo; echo "It opened, stayed open and quit."; rm -rf "$try"; exit 0; }
  sleep 0.25
done
echo "The game kept running after its window closed."
exit 1
