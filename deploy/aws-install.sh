#!/usr/bin/env bash
# =============================================================================
# Zumbi Quest — instalação numa VPS da AWS (EC2 com Ubuntu ou Debian)
#
# Como usar, já dentro da VPS, na pasta do projeto:
#     sudo bash deploy/aws-install.sh                  # sem domínio -> http://IP-DA-VPS:8080
#     sudo bash deploy/aws-install.sh jogo.seusite.com # com domínio -> https automático (Caddy)
#
# Depois disso o jogo liga sozinho junto com a máquina e religa se cair.
# Lembre de liberar as portas no Security Group da instância EC2:
#     sem domínio: 8080 (TCP)      com domínio: 80 e 443 (TCP)
# =============================================================================
set -euo pipefail

DOMAIN="${1:-}"
APP_DIR=/opt/zumbiquest
SRC_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SERVICE=/etc/systemd/system/zumbiquest.service

if [ "$(id -u)" -ne 0 ]; then
  echo "[X] Rode com sudo: sudo bash deploy/aws-install.sh ${DOMAIN}"
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
echo "==> 0/6 Pacotes básicos"
apt-get update -y
apt-get install -y curl ca-certificates gnupg

echo "==> 1/6 Node.js 18+"
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)
fi
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "    instalando o Node 20..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
else
  echo "    já tem o Node $NODE_MAJOR, beleza"
fi

echo "==> 2/6 Copiando o jogo para $APP_DIR"
mkdir -p "$APP_DIR"
for item in index.html game.js icon.svg manifest.webmanifest lib server deploy; do
  [ -e "$SRC_DIR/$item" ] && cp -r "$SRC_DIR/$item" "$APP_DIR/"
done
rm -rf "$APP_DIR/server/node_modules"

echo "==> 3/6 Instalando as dependências do servidor"
cd "$APP_DIR/server"
npm install --omit=dev --no-audit --no-fund

echo "==> 4/6 Criando o serviço do systemd"
# sem domínio o servidor precisa escutar em todas as interfaces;
# com domínio o Caddy fala com ele por dentro (127.0.0.1)
if [ -n "$DOMAIN" ]; then BIND=127.0.0.1; else BIND=0.0.0.0; fi
cat > "$SERVICE" <<EOF
[Unit]
Description=Zumbi Quest (servidor do jogo)
After=network.target

[Service]
WorkingDirectory=$APP_DIR/server
ExecStart=/usr/bin/node server.js
Environment=PORT=8080
Environment=HOST=$BIND
Restart=always
RestartSec=3
User=www-data

[Install]
WantedBy=multi-user.target
EOF
chown -R www-data:www-data "$APP_DIR"
systemctl daemon-reload
systemctl enable --now zumbiquest

echo "==> 5/6 Testando"
sleep 2
if curl -fsS "http://127.0.0.1:8080/zq-server" >/dev/null; then
  echo "    servidor respondendo: $(curl -fsS http://127.0.0.1:8080/zq-server)"
else
  echo "[X] O servidor não respondeu. Veja o log:  journalctl -u zumbiquest -n 50 --no-pager"
  exit 1
fi

echo "==> 6/6 HTTPS"
if [ -n "$DOMAIN" ]; then
  if ! command -v caddy >/dev/null 2>&1; then
    echo "    instalando o Caddy..."
    apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
    curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key \
      | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
      > /etc/apt/sources.list.d/caddy-stable.list
    apt-get update
    apt-get install -y caddy
  fi
  printf '%s {\n\treverse_proxy 127.0.0.1:8080\n}\n' "$DOMAIN" > /etc/caddy/Caddyfile
  systemctl reload caddy || systemctl restart caddy
  echo ""
  echo "  PRONTO: https://$DOMAIN"
  echo "  Libere as portas 80 e 443 no Security Group da EC2."
else
  IP=$(curl -fsS --max-time 3 http://169.254.169.254/latest/meta-data/public-ipv4 2>/dev/null || echo "IP-DA-VPS")
  echo ""
  echo "  PRONTO: http://$IP:8080"
  echo "  Libere a porta 8080 (TCP) no Security Group da EC2."
  echo "  Com um domínio dá pra ter https: sudo bash deploy/aws-install.sh seu.dominio.com"
fi

echo ""
echo "  Comandos úteis:"
echo "    systemctl status zumbiquest"
echo "    journalctl -u zumbiquest -f"
echo "    systemctl restart zumbiquest"
