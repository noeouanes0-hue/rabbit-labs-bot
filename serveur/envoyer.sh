#!/bin/bash
# Depuis le Mac : serveur/envoyer.sh <adresse IP> <fichier clé SSH>. Envoie le bot puis l'installe. Les comptes déjà présents sont gardés.
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# = 2 ] || { echo "Usage : serveur/envoyer.sh <adresse IP> <fichier clé SSH>"; exit 1; }
chmod 600 "$2"; H="ubuntu@$1"
tar czf - js/sim.js js/flux.js js/garde.js serveur/bot.mjs serveur/page.html serveur/installer.sh | ssh -i "$2" -o StrictHostKeyChecking=accept-new "$H" 'rm -rf ~/rabbit-envoi && mkdir ~/rabbit-envoi && tar xzf - -C ~/rabbit-envoi'
ssh -t -i "$2" "$H" 'bash ~/rabbit-envoi/serveur/installer.sh'
