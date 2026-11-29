#!/usr/bin/env bash
# =============================================================================
# Zumbi Quest -> VPS da AWS (rodando a partir de um PC com Linux ou macOS)
#
# Exemplos:
#   ./deploy/migrar.sh 54.12.34.56 -k ~/chaves/minha.pem
#   ./deploy/migrar.sh 54.12.34.56 -k ~/chaves/minha.pem -d jogo.seusite.com
#   ./deploy/migrar.sh 54.12.34.56 -u ec2-user -k ~/chaves/minha.pem -l
#
#   -u  usuario: ubuntu (padrao), ec2-user no Amazon Linux, admin no Debian
#   -k  o .pem baixado da AWS (sem isso usa as chaves normais do ssh)
#   -d  dominio: instala o Caddy e o jogo fica em https://<dominio>
#   -l  envia os arquivos desta pasta (inclusive o nao commitado);
#       sem -l, a VPS baixa a versao que esta no GitHub
#
# Libere no Security Group da EC2: 22 (sempre), e 8080 sem dominio OU 80+443 com dominio.
# =============================================================================
set -euo pipefail

REPO_URL="https://github.com/meubemcuidar/meubemcuidar.git"
BRANCH="claude/mobile-zombie-rpg-game-cg4vui"
PROJETO="$(cd "$(dirname "$0")/.." && pwd)"

IP="${1:-}"; shift || true
USUARIO="ubuntu"; CHAVE=""; DOMINIO=""; LOCAL=0
while getopts "u:k:d:l" opt; do
  case "$opt" in
    u) USUARIO="$OPTARG" ;;
    k) CHAVE="$OPTARG" ;;
    d) DOMINIO="$OPTARG" ;;
    l) LOCAL=1 ;;
    *) echo "opcao desconhecida"; exit 1 ;;
  esac
done

if [ -z "$IP" ]; then
  echo "Uso: ./deploy/migrar.sh IP-DA-EC2 [-u usuario] [-k chave.pem] [-d dominio] [-l]"
  exit 1
fi

SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o ConnectTimeout=15)
if [ -n "$CHAVE" ]; then
  [ -f "$CHAVE" ] || { echo " [X] Nao achei a chave: $CHAVE"; exit 1; }
  SSH_OPTS=(-i "$CHAVE" "${SSH_OPTS[@]}")
fi
ALVO="$USUARIO@$IP"
remoto() { ssh "${SSH_OPTS[@]}" "$ALVO" "$1"; }

echo ""
echo "  Zumbi Quest -> $ALVO"
[ -n "$DOMINIO" ] && echo "  Dominio: $DOMINIO (https automatico)" || echo "  Sem dominio: vai ficar em http://$IP:8080"
echo ""

echo "==> 1/4 Testando o ssh..."
if ! remoto 'echo conectado && (. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME")'; then
  echo ""
  echo " [X] Nao consegui conectar em $ALVO."
  echo "     Confira: o IP publico da EC2, o usuario (ubuntu / ec2-user / admin),"
  echo "     o caminho do .pem e se a porta 22 esta liberada no Security Group."
  exit 1
fi

if [ "$LOCAL" = "1" ]; then
  echo "==> 2/4 Enviando os arquivos desta pasta..."
  TMPDIR_PKG="$(mktemp -d)"
  PACOTE="$TMPDIR_PKG/zumbiquest.tar.gz"
  tar --exclude=node_modules --exclude=.git -czf "$PACOTE" -C "$PROJETO" \
    index.html game.js icon.svg manifest.webmanifest lib server deploy README.md PLANO_MULTIPLAYER.md
  scp "${SSH_OPTS[@]}" "$PACOTE" "$ALVO:/tmp/zumbiquest.tar.gz"
  rm -rf "$TMPDIR_PKG"
  remoto 'rm -rf ~/zumbiquest && mkdir -p ~/zumbiquest && tar -xzf /tmp/zumbiquest.tar.gz -C ~/zumbiquest && rm -f /tmp/zumbiquest.tar.gz && echo "arquivos no lugar"'
else
  echo "==> 2/4 Baixando o jogo do GitHub na VPS..."
  remoto "sudo apt-get update -y >/dev/null && sudo apt-get install -y git >/dev/null && rm -rf ~/zumbiquest && git clone -q -b $BRANCH $REPO_URL ~/zumbiquest && echo 'baixado:' \$(cd ~/zumbiquest && git log --oneline -1)"
fi

echo "==> 3/4 Instalando (Node, systemd${DOMINIO:+, Caddy})... pode demorar uns minutos"
remoto "cd ~/zumbiquest && sudo bash deploy/aws-install.sh $DOMINIO"

echo "==> 4/4 Conferindo..."
remoto 'systemctl is-active zumbiquest && curl -fsS http://127.0.0.1:8080/zq-server && echo ""'

if [ -n "$DOMINIO" ]; then URL="https://$DOMINIO"; PORTAS="80 e 443"; else URL="http://$IP:8080"; PORTAS="8080 (TCP)"; fi
echo ""
echo "  PRONTO: $URL"
echo "  Libere a(s) porta(s) $PORTAS no Security Group da EC2."
echo ""
echo "  Ver o log:  ssh $ALVO 'journalctl -u zumbiquest -f'"
echo "  Reiniciar:  ssh $ALVO 'sudo systemctl restart zumbiquest'"
echo "  Atualizar:  rode este script de novo"
echo ""
