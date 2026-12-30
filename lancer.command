#!/bin/bash
# Double-cliquer pour ouvrir Rabbit Labs dans le navigateur.
cd "$(dirname "$0")" || exit 1
PORT=4173
while lsof -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; do PORT=$((PORT+1)); done
(sleep 1; open "http://127.0.0.1:$PORT/") &
exec python3 -m http.server "$PORT" --bind 127.0.0.1
