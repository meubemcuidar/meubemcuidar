#!/usr/bin/env sh
# Zumbi Quest - liga o servidor no Linux (e no macOS).
# Uso:  ./start.sh          -> porta 8080
#       PORT=3000 ./start.sh
set -e
cd "$(dirname "$0")/server"

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo " [X] Node.js nao encontrado."
  echo "     Ubuntu/Debian: sudo apt install -y nodejs npm"
  echo "     Ou instale o Node 18+ em https://nodejs.org"
  echo ""
  exit 1
fi

MAJOR=$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)
if [ "$MAJOR" -lt 18 ]; then
  echo " [X] Seu Node e a versao $MAJOR. O jogo precisa da 18 ou mais nova."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo " Instalando o que o servidor precisa (so na primeira vez)..."
  npm install --no-audit --no-fund
fi

echo ""
echo " =========================================================="
echo "   ZUMBI QUEST - servidor ligado"
echo "   Deixe este terminal aberto enquanto estiverem jogando."
echo "   Para parar: Ctrl+C"
echo " =========================================================="
echo ""

exec node server.js
