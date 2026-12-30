#!/bin/bash
# À lancer SUR le serveur (Ubuntu), depuis le dossier envoyé : installe Node, le bot (service permanent) et une page HTTPS.
set -euo pipefail
[ "$(id -u)" = 0 ] || exec sudo bash "$0" "$@"
cd "$(dirname "$0")/.."
echo "1/5 Accès aux cours"
code=$(curl -s -m 15 -o /dev/null -w '%{http_code}' 'https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=1h&limit=2' || true)
[ "$code" = 200 ] || { echo "Binance refuse ce serveur (code $code). Rien n'a été installé. Donne ce code à Claude."; exit 1; }
echo "2/5 Outils"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q >/dev/null && apt-get install -y -q curl xz-utils rsync caddy >/dev/null
echo "3/5 Node"
case "$(uname -m)" in aarch64) A=arm64;; x86_64) A=x64;; *) echo "Processeur non prévu"; exit 1;; esac
if [ ! -x /opt/node/bin/node ]; then
  T=$(mktemp -d); B=https://nodejs.org/dist/latest-v24.x
  curl -fsSL "$B/SHASUMS256.txt" -o "$T/sommes"; F=$(grep -o "node-v.*-linux-$A.tar.xz" "$T/sommes" | head -1)
  curl -fsSL "$B/$F" -o "$T/$F"; (cd "$T" && grep " $F\$" sommes | sha256sum -c - >/dev/null)
  mkdir -p /opt/node && tar -xJf "$T/$F" -C /opt/node --strip-components=1; rm -rf "$T"
fi
echo "4/5 Bot"
id rabbit >/dev/null 2>&1 || useradd --system --home /var/lib/rabbit --shell /usr/sbin/nologin rabbit
mkdir -p /opt/rabbit /var/lib/rabbit; rsync -a --delete --exclude donnees js serveur /opt/rabbit/; chown -R rabbit: /var/lib/rabbit; chmod 700 /var/lib/rabbit
touch /etc/rabbit.env; chmod 600 /etc/rabbit.env
cat > /etc/systemd/system/rabbit.service <<'S'
[Unit]
Description=Rabbit Labs (argent fictif)
After=network-online.target
Wants=network-online.target
[Service]
User=rabbit
ExecStart=/opt/node/bin/node /opt/rabbit/serveur/bot.mjs
Environment=DONNEES=/var/lib/rabbit PORT=8080 HOTE=127.0.0.1
EnvironmentFile=/etc/rabbit.env
Restart=always
RestartSec=10
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=/var/lib/rabbit
[Install]
WantedBy=multi-user.target
S
systemctl daemon-reload; systemctl enable rabbit >/dev/null 2>&1; systemctl restart rabbit
echo "5/5 Page HTTPS"
IP=$(curl -4 -fsS -m 10 https://api.ipify.org); NOM="${IP//./-}.sslip.io"
printf '%s {\n  reverse_proxy 127.0.0.1:8080\n}\n' "$NOM" > /etc/caddy/Caddyfile; systemctl restart caddy
# Les images Ubuntu d'Oracle bloquent tout sauf SSH.
for p in 80 443; do iptables -C INPUT -p tcp --dport $p -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport $p -j ACCEPT; done
command -v netfilter-persistent >/dev/null && netfilter-persistent save >/dev/null 2>&1 || true
for _ in $(seq 60); do [ -s /var/lib/rabbit/cle ] && curl -fs -m 3 -H "x-cle: $(cat /var/lib/rabbit/cle)" http://127.0.0.1:8080/api >/dev/null && break; sleep 2; done
systemctl is-active --quiet rabbit || { journalctl -u rabbit -n 20 --no-pager; exit 1; }
echo; echo "C'est en route. Lien privé à ouvrir sur ton téléphone (ne le partage pas) :"; echo "https://$NOM/?cle=$(cat /var/lib/rabbit/cle)"
