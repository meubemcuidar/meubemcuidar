# Zumbi Quest

Jogo de zumbi para celular (HTML5), solo com bots ou online com até 5 jogadores.
**5 waves em 5 minutos**, cada uma mais forte que a anterior — a Abominação chega na wave 5.

## Ligar o jogo no seu computador

| Sistema | Arquivo |
|---|---|
| Windows | clique duas vezes em **`start.bat`** |
| Linux / macOS | `./start.sh` (na primeira vez: `chmod +x start.sh`) |

O script confere o Node.js, instala o que falta na primeira vez e liga o servidor.
Ele mostra os endereços no terminal:

```
neste computador: http://localhost:8080
no celular (mesmo Wi-Fi): http://192.168.1.14:8080
```

Precisa do **Node.js 18 ou mais novo** (`node -v`). Para trocar a porta: `PORT=3000 ./start.sh`
(no Windows: `set PORT=3000` antes de rodar o `start.bat`).

No Windows, se o celular não abrir a página, libere a porta no firewall (PowerShell **como administrador**):

```powershell
New-NetFirewallRule -DisplayName "Zumbi Quest 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Private
```

## Jogar com amigos que não estão na sua rede

Sem mexer no roteador, com o Cloudflare Tunnel:

```
cloudflared tunnel --url http://localhost:8080
```

Mande o link `https://....trycloudflare.com` que aparecer.

## Deixar no ar 24h numa VPS da AWS

De um PC, com um comando só (passo a passo em [deploy/MIGRAR-PARA-AWS.md](deploy/MIGRAR-PARA-AWS.md)):

```powershell
.\deploy\migrar.ps1 -Ip 54.12.34.56 -Chave C:\caminho\minha.pem
```

```bash
./deploy/migrar.sh 54.12.34.56 -k ~/chaves/minha.pem
```

Ou, já dentro da EC2 (Ubuntu/Debian), na pasta do projeto:

```
sudo bash deploy/aws-install.sh                   # http://IP-DA-VPS:8080
sudo bash deploy/aws-install.sh jogo.seusite.com  # https automático, com Caddy
```

O script instala o Node, copia tudo para `/opt/zumbiquest`, cria o serviço do systemd
(liga junto com a máquina e religa se cair) e, com domínio, configura o Caddy.
Libere as portas no **Security Group** da instância: 8080 sem domínio, 80 e 443 com domínio.

Conferir depois: `systemctl status zumbiquest` · `journalctl -u zumbiquest -f`

## Como é o jogo

**Abas do app**

- **Solo** — escolha de 0 a 4 bots aliados e comece.
- **Online** — *Partida rápida* (o jogo procura gente sozinho e só começa com 2 ou mais),
  *criar sala privada* ou entrar com um código de 4 letras.
- **Personagens** — ficha completa dos 5 heróis, dos 4 inimigos, das 7 armas e das 5 waves.
- **Opções** — som, vibração, tela cheia, ajuda e status do servidor.

**As 5 waves** (1 minuto cada)

| Wave | Tempo | O que vem |
|---|---|---|
| 1 | 00:00 → 01:00 | Os Primeiros — zumbis lentos, poucos |
| 2 | 01:00 → 02:00 | Corredores — rápidos e fracos |
| 3 | 02:00 → 03:00 | Brutamontes — grandes e resistentes |
| 4 | 03:00 → 04:00 | O Cerco — horda por todos os lados |
| 5 | 04:00 → 05:00 | Abominação — o chefão com a horda final |

**Controles**

- Celular: lado esquerdo anda; analógico direito 🎯 mira **e** atira no mesmo controle
  (encostou, atira; empurrou, mira pro lado; sem empurrar, mira automática);
  🔄 troca arma, 🔃 recarrega, 💊 cura, 💣 granada, ⭐ habilidade, ⏸ pausa.
- PC: WASD anda, mouse mira, clique atira, Q/E troca, R recarrega, H cura, G granada, Espaço habilidade, ESC pausa.

Sua arma e sua munição aparecem no painel de cima, abaixo da barra de vida.

**Documentação completa** (regras, heróis, inimigos, armas e como os mapas são
gerados): [DOCUMENTACAO.md](DOCUMENTACAO.md)

## Como está montado

```
index.html              interface do app (abas) + tela do jogo
game.js                 o jogo inteiro: mapa, sprites, simulação, bots, rede, telas
lib/peerjs.min.js       conexão direta (usada quando não há servidor)
server/server.js        entrega os arquivos, repassa as mensagens das salas e lista as salas abertas
start.bat / start.sh    ligar o servidor no Windows / Linux
deploy/                 aws-install.sh, zumbiquest.service (systemd), Caddyfile
```

A partida roda no aparelho de quem criou a sala; o servidor só leva e traz as mensagens
(WebSocket em `/ws`). Quando o jogo é aberto pelo endereço do servidor ele usa esse caminho;
aberto pelo GitHub Pages, cai no PeerJS (conexão direta, que às vezes falha no 4G) e a
partida rápida fica indisponível.

Endereços do servidor: `/zq-server` (status) e `/zq-rooms` (salas abertas).
