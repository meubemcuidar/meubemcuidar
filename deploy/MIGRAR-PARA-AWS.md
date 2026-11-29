# Migrar o Zumbi Quest para a VPS da AWS

Tudo já está pronto e testado rodando local. Falta só levar pra EC2.
Quem tiver a chave da AWS roda **um comando** — não precisa editar nada.

## O jeito mais curto (de um PC com Windows)

```powershell
.\deploy\migrar.ps1 -Ip 54.12.34.56 -Chave C:\caminho\minha.pem
```

Com domínio (sai em https, recomendado):

```powershell
.\deploy\migrar.ps1 -Ip 54.12.34.56 -Chave C:\caminho\minha.pem -Dominio jogo.seusite.com
```

De um PC com Linux ou macOS:

```bash
./deploy/migrar.sh 54.12.34.56 -k ~/chaves/minha.pem
./deploy/migrar.sh 54.12.34.56 -k ~/chaves/minha.pem -d jogo.seusite.com
```

Parâmetros:

| Windows | Linux | O que é |
|---|---|---|
| `-Ip` | 1º argumento | IP público (ou DNS) da EC2 |
| `-Usuario` | `-u` | `ubuntu` (padrão), `ec2-user` no Amazon Linux, `admin` no Debian |
| `-Chave` | `-k` | o `.pem` baixado da AWS; sem isso usa as chaves normais do ssh |
| `-Dominio` | `-d` | instala o Caddy e deixa em `https://<domínio>` |
| `-Local` | `-l` | manda os arquivos desta pasta em vez de baixar do GitHub |

## Se preferir rodar direto dentro da EC2

Sem passar nada deste PC — o repositório é público:

```bash
sudo apt-get update -y && sudo apt-get install -y git
git clone -b claude/mobile-zombie-rpg-game-cg4vui https://github.com/meubemcuidar/meubemcuidar.git zumbiquest
cd zumbiquest && sudo bash deploy/aws-install.sh            # ou: sudo bash deploy/aws-install.sh jogo.seusite.com
```

## O que o instalador faz

1. `apt-get update` e instala `curl`, `ca-certificates`, `gnupg`
2. instala o **Node 20** (se o que tiver for menor que o 18)
3. copia o jogo pra `/opt/zumbiquest` e roda `npm install --omit=dev` em `server/`
4. cria o serviço **systemd** `zumbiquest` (liga junto com a máquina, religa se cair)
   - sem domínio: `HOST=0.0.0.0`, porta 8080 aberta pra internet
   - com domínio: `HOST=127.0.0.1` e o **Caddy** na frente, com https automático
5. testa `http://127.0.0.1:8080/zq-server` e mostra o endereço final

## Antes de rodar: Security Group da EC2

| Porta | Quando |
|---|---|
| 22 (TCP) | sempre, pro ssh |
| 8080 (TCP) | só se **não** usar domínio |
| 80 e 443 (TCP) | se usar domínio (o Caddy precisa das duas pra emitir o certificado) |

Com domínio, aponte o DNS (registro A) pro IP da EC2 **antes** de rodar, senão o
certificado não sai.

## Depois: conferir e mexer

```bash
systemctl status zumbiquest          # está rodando?
journalctl -u zumbiquest -f          # log ao vivo (mostra sala criada/fechada)
sudo systemctl restart zumbiquest    # reiniciar
curl http://127.0.0.1:8080/zq-server # deve responder {"relay":true,...}
curl http://127.0.0.1:8080/zq-rooms  # salas abertas agora
```

Para atualizar depois de mudar o jogo: é só rodar o `migrar.ps1` / `migrar.sh` de novo.

## Checklist no celular, depois da migração

- [ ] abrir o endereço no celular e ver o menu com as 4 abas
- [ ] aba **Online** → o status do servidor tem que dizer "Servidor do jogo conectado"
- [ ] dois celulares em **Partida Rápida** → têm que se achar sozinhos e liberar o COMEÇAR
- [ ] partida inteira de 5 minutos, com um no 4G e outro no Wi-Fi
- [ ] fechar o jogo de um no meio: um bot tem que assumir

## Como está rodando local hoje (para comparar)

Windows: `start.bat` · Linux: `./start.sh` → `http://localhost:8080`
e, no mesmo Wi-Fi, `http://192.168.1.14:8080` (IP deste PC).
