# Plano: multiplayer na VPS ou no PC

## Como funciona
O servidor (`server/server.js`) faz três coisas: entrega o jogo pro navegador, repassa as mensagens entre os jogadores de cada sala e lista as salas abertas (`/zq-rooms`) pra "Partida Rápida" achar gente sozinha. A partida continua rodando no celular de quem criou a sala; o servidor só leva e traz as mensagens.

Quando o jogo é aberto pelo endereço do servidor, ele usa o servidor automaticamente. Quando é aberto pelo GitHub Pages, continua usando o PeerJS (conexão direta, que pode falhar no 4G) e a partida rápida fica indisponível.

Regra do multiplayer: a partida só começa com **2 jogadores de verdade**. Enquanto falta gente, o botão COMEÇAR fica travado e o jogo continua procurando.

## Ligar no seu computador (Windows ou Linux)
```
Windows:  clique duas vezes em start.bat
Linux:    chmod +x start.sh && ./start.sh
```
O script confere o Node (precisa da versão 18+), instala o que falta na primeira vez e mostra os endereços:
```
neste computador: http://localhost:8080
no celular (mesmo Wi-Fi): http://192.168.1.14:8080
```
- Windows: liberar a porta 8080 no firewall (PowerShell como administrador):
  `New-NetFirewallRule -DisplayName "Zumbi Quest 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Private`
- Amigos de fora (4G): Cloudflare Tunnel, grátis e sem mexer no roteador:
  `cloudflared tunnel --url http://localhost:8080` e mandar o link `https://....trycloudflare.com`.

## VPS da AWS (fica sempre ligada)
Numa EC2 com Ubuntu/Debian, dentro da pasta do projeto:
```
sudo bash deploy/aws-install.sh                   # http://IP-DA-VPS:8080
sudo bash deploy/aws-install.sh jogo.seusite.com  # https automático (Caddy)
```
O script instala o Node, copia tudo pra `/opt/zumbiquest`, cria o serviço do systemd (liga junto com a máquina e religa se cair) e, com domínio, instala e configura o Caddy.

Liberar no **Security Group** da instância EC2: porta 8080 (sem domínio) ou 80 e 443 (com domínio).

Conferir: `systemctl status zumbiquest` · `journalctl -u zumbiquest -f` · `curl http://127.0.0.1:8080/zq-server`

HTTPS é recomendado: sem ele a tela cheia e o "adicionar à tela inicial" do celular não funcionam direito.

## Teste com os celulares
- [ ] Um abre a Partida Rápida, o outro também: têm que se achar sozinhos
- [ ] Um cria sala privada, outro entra com o código
- [ ] Um no 4G e outro no Wi-Fi
- [ ] Partida inteira de 5 min, ver se trava ou atrasa
- [ ] Fechar o jogo de um no meio: o bot deve assumir
- [ ] "Jogar de novo" no fim

## Ajustes depois
- Dificuldade por número de jogadores (hoje: mais gente = mais zumbis e mais vida neles)
- Tamanho e posição dos botões
- Atraso de quem não é o host
- Deixar o cliente reconectar sozinho se a internet piscar no meio da partida
