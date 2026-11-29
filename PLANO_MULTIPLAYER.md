# Plano: multiplayer na VPS ou no PC

## Como funciona
O servidor (`server/server.js`) faz duas coisas: entrega o jogo pro navegador e repassa as mensagens entre os jogadores de cada sala. A partida continua rodando no celular de quem criou a sala; o servidor só leva e traz as mensagens.

Quando o jogo é aberto pelo endereço do servidor, ele usa o servidor automaticamente. Quando é aberto pelo GitHub Pages, continua usando o PeerJS (conexão direta, que pode falhar no 4G).

Testado: duas janelas na mesma sala, escolha de heróis, partida rodando, e o bot assumindo quando um jogador sai.

## Passo 0: levar o código pra sua máquina
Opção A (melhor): liberar o GitHub em https://claude.ai/connect-github, instalar o app do Claude no repositório, e o Claude envia. Depois:
```
git clone -b claude/mobile-zombie-rpg-game-cg4vui https://github.com/meubemcuidar/meubemcuidar.git zumbiquest
```
Opção B: pedir pro Claude Code no seu PC recriar os arquivos a partir do link do jogo.

Precisa do Node.js 18 ou mais novo (`node -v` pra ver).

## Opção 1: VPS (fica sempre ligado)
```
sudo mkdir -p /opt/zumbiquest && sudo cp -r zumbiquest/* /opt/zumbiquest/
cd /opt/zumbiquest/server && sudo npm install
sudo cp ../deploy/zumbiquest.service /etc/systemd/system/
sudo systemctl enable --now zumbiquest
curl http://127.0.0.1:8080/zq-server     # deve responder {"relay":true,...}
```
HTTPS (recomendado, pra tela cheia e "adicionar à tela inicial" funcionarem direito):
- Com domínio: apontar o domínio pro IP da VPS, instalar o Caddy, copiar `deploy/Caddyfile` (trocando o domínio) e `sudo systemctl reload caddy`. Liberar as portas 80 e 443 no firewall.
- Sem domínio: dá pra testar direto em `http://IP-DA-VPS:8080` (mudar `HOST=0.0.0.0` no arquivo do serviço e liberar a porta 8080).

## Opção 2: PC (só quando estiver ligado)
```
cd zumbiquest/server && npm install && npm start
```
- Mesmo Wi-Fi: os celulares abrem `http://IP-DO-PC:8080` (o IP aparece em `ipconfig` no Windows). Liberar a porta 8080 no firewall do Windows.
- Amigos de fora (4G): usar o Cloudflare Tunnel, que é grátis e não precisa mexer no roteador:
  `cloudflared tunnel --url http://localhost:8080` e mandar o link `https://....trycloudflare.com` que aparecer.

## Teste com os celulares
- [ ] Um cria a sala, outro entra com o código
- [ ] Um no 4G e outro no Wi-Fi
- [ ] Partida inteira de 5 min, ver se trava ou atrasa
- [ ] Fechar o jogo de um no meio: o bot deve assumir
- [ ] "Jogar de novo" no fim

## Ajustes depois
- Dificuldade por número de jogadores
- Tamanho e posição dos botões
- Atraso de quem não é o host
