# Zumbi Quest — como o jogo funciona e como estão os mapas

Documento de referência do estado atual (versão **1.4**, 29/11/2026).
Para instalar na VPS, veja [deploy/MIGRAR-PARA-AWS.md](deploy/MIGRAR-PARA-AWS.md).

---

## 1. O que é

Jogo de zumbi em HTML5, feito pra celular, que roda no navegador sem instalar nada.
Visão de cima, pixel art, até **5 jogadores** na mesma partida (humanos + bots).

**Objetivo:** sobreviver **5 minutos** a **5 waves** de zumbis, cada uma mais pesada
que a anterior. Na wave 5 entra o chefão.

- **Vitória:** o cronômetro chega a 00:00 com pelo menos um do time de pé.
- **Derrota:** todo mundo cai ao mesmo tempo.
- **Caído:** com 0 de vida você não morre na hora — fica caído por 25s. Um aliado
  parado do seu lado por 3s te levanta. Se ninguém levantar, você morre de vez.

---

## 2. Como rodar

| Onde | Como |
|---|---|
| Windows | duplo clique em `start.bat` |
| Linux / macOS | `./start.sh` |
| VPS AWS | `sudo bash deploy/aws-install.sh [dominio]` ou `deploy/migrar.ps1` de um PC |
| Teste rápido pra amigos | `cloudflared tunnel --url http://localhost:8080` |

O servidor mostra os endereços ao ligar (localhost e o IP da rede local).
Porta padrão 8080, trocável com a variável `PORT`.

---

## 3. A partida: as 5 waves

Cada wave dura **1 minuto exato** (300s ÷ 5). A troca é automática pelo relógio,
não depende de matar todos os zumbis — a wave nova entra por cima do que sobrou.

| # | Tempo | Nome | Tipos de zumbi | Entram juntos | Depois, 1 a cada | Vida |
|---|---|---|---|---|---|---|
| 1 | 00:00–01:00 | Os Primeiros | 100% Zumbi | 4 | 2,2s | 100% |
| 2 | 01:00–02:00 | Corredores | 68% Zumbi, 32% Corredor | 7 | 1,7s | 110% |
| 3 | 02:00–03:00 | Brutamontes | 55/33/12% | 10 | 1,3s | 120% |
| 4 | 03:00–04:00 | O Cerco | 44/38/18% | 13 | 1,0s | 135% |
| 5 | 04:00–05:00 | Abominação | 40/36/24% + **chefão** | 16 | 0,85s | 150% |

Ajustes automáticos:
- **"Entram juntos"** ganha +3 por jogador extra além do primeiro.
- **O intervalo entre spawns** é dividido por `0,5 + 0,3 × nº de jogadores` — com 5
  jogadores os zumbis aparecem cerca de 2,5× mais rápido que no solo.
- **A vida de cada zumbi** ainda recebe +20% por jogador extra, além do % da wave.
- **Teto de zumbis vivos ao mesmo tempo:** `34 + 9 × nº de jogadores` (43 no solo, 79 em 5).
  A horda de início de wave pode furar esse teto em até 25.
- Na wave 5 entram, junto com a Abominação, 1 Brutamonte extra com 3 jogadores e mais
  um com 4 ou mais.
- A cada 40s cai uma **caixa de suprimentos** perto de um jogador vivo (3 itens).

Equilíbrio medido (jogador humano parado, só os bots jogando): solo com 3 ou 4 bots
chega aos 5 minutos e vence; com 1 ou 2 bots o time costuma cair na wave 4 ou 5.
Com um humano jogando de verdade, sobra folga.

---

## 4. Os 5 heróis

| Herói | Papel | Vida | Veloc. | Armadura | Armas | 💊 | 💣 | Habilidade (recarga) |
|---|---|---|---|---|---|---|---|---|
| Sgt. Rex | Soldado | 120 | 150 | 0% | Fuzil + Pistola | 1 | 2 | **Rajada Total** (25s): 6s atirando 2× mais rápido sem gastar munição |
| Kaya | Ninja | 90 | 195 | 0% | Faca + Shuriken | 1 | 1 | **Investida Sombria** (7s): avança cortando todos, invencível |
| Sir Bruno | Cavaleiro | 220 | 135 | 35% | Espada + Besta | 1 | 1 | **Giro de Aço** (9s): golpe 360° que arremessa |
| Dra. Lia | Médica | 100 | 158 | 0% | Pistola + Faca | 3 | 1 | **Aura de Cura** (18s): cura 60 por perto e levanta caídos |
| Tonho | Engenheiro | 115 | 145 | 10% | Escopeta + Pistola | 1 | 4 | **Torreta** (24s): torreta automática por 15s |

Extras: Rex leva +50% de munição de reserva; Lia cura o dobro e revive mais rápido;
Tonho solta granadas maiores.

---

## 5. Os inimigos

| Inimigo | Vida | Veloc. | Dano | Tamanho | A partir da |
|---|---|---|---|---|---|
| Zumbi | 60 | 44 | 10 | 1,0× | wave 1 |
| Corredor | 34 | 96 | 7 | 0,95× | wave 2 |
| Brutamonte | 330 | 34 | 24 | 1,5× | wave 3 |
| **Abominação** (chefão) | **3200** | 40 | 36 | 2,3× | wave 5, uma só |

Os valores acima são a base: multiplique pelo % da wave e pelo bônus de jogadores.
Na wave 5 com 5 jogadores, a Abominação passa de **9.000 de vida**.

---

## 6. As armas

| Arma | Tipo | Dano | Cadência | Pente / reserva | Recarga | Alcance | Extra |
|---|---|---|---|---|---|---|---|
| Pistola | tiro | 28 | 3,8/s | 12 / ∞ | 1,0s | 520 | — |
| Fuzil | tiro | 22 | 10,5/s | 30 / 180 | 1,6s | 650 | — |
| Escopeta | tiro | 17 | 1,4/s | 6 / 42 | 1,9s | 330 | 7 bolinhas por tiro |
| Shuriken | tiro | 32 | 3,6/s | 8 / 64 | 0,9s | 460 | atravessa 2 |
| Besta | tiro | 70 | 1,4/s | 1 / 40 | 0,55s | 620 | atravessa 4 |
| Faca | corpo a corpo | 42 | 5,0/s | ∞ | — | 42 | empurra |
| Espada | corpo a corpo | 68 | 2,4/s | ∞ | — | 62 | empurra forte |

**Itens no chão:** zumbis derrubam 💊 cura, 💣 granada e 📦 munição. Limite de 5 kits
e 6 granadas por jogador. Granada comum explode em raio 95 com 150 de dano; a do
Tonho, raio 125 e 190 de dano.

---

## 7. Controles e HUD

**Celular**
- Metade esquerda da tela: encostar e arrastar = analógico de **movimento**.
- Analógico da direita 🎯 = **mirar e atirar no mesmo controle**: encostou o dedo, já
  atira; empurrando, mira pro lado que você empurrar; sem empurrar, a mira automática
  pega o zumbi mais perto dentro de 420 de distância e com linha de visão livre.
- Botões: ⭐ habilidade, 💣 granada, 💊 cura, 🔄 troca de arma, 🔃 recarrega,
  ⏸/☰ menu de pausa (canto superior direito).

**PC:** WASD anda, mouse mira, clique atira, Q/E troca, R recarrega, H cura,
G granada, Espaço habilidade, M liga/desliga som, ESC abre a pausa.

**HUD**
- **Canto superior esquerdo:** o time. O seu painel é maior e mostra, abaixo da barra
  de vida, **a arma da vez, a munição (pente/reserva) e seus 💊/💣**. Pisca vermelho
  quando o pente zera e mostra `↻ %` durante a recarga.
- **Topo central:** cronômetro, barra de tempo dividida nas 5 waves e o nome da wave atual.
- **Canto superior direito:** minimapa (zumbis em vermelho, itens em verde, time em azul,
  você em amarelo), total de abates ☠ e zumbis vivos 🧟.
- Setas na borda apontam aliados fora da tela; aliado caído pisca em vermelho.

---

## 8. O MAPA — como é e como é gerado

### 8.1 Tamanho e tipos de piso

O mapa tem **64 × 44 tiles de 32 pixels** = **2048 × 1408 pixels** de mundo.
É sempre o mesmo tamanho; o que muda é o conteúdo.

| Tile | O que é | Bloqueia andar | Bloqueia tiro |
|---|---|---|---|
| Grama | chão aberto | não | não |
| Terra | chão aberto (trilhas, clareiras) | não | não |
| Rua | asfalto | não | não |
| Piso | praça e chão de ruína | não | não |
| Parede | parede de casa | **sim** | **sim** |
| Telhado | casa fechada | **sim** | **sim** |
| Árvore | árvore / mata da borda | **sim** | **sim** |
| Água | lago | **sim** | não — **dá pra atirar por cima** |
| Caixa | engradado | **sim** | **sim** |
| Carro | carro abandonado | **sim** | **sim** |
| Cerca | cerca de madeira | **sim** | não — **dá pra atirar por cima** |
| Barril | barril | **sim** | **sim** |

Lago e cerca são os dois lugares onde você atira mas não passa — bons pra segurar
uma horda atirando por cima.

### 8.2 Como o mapa nasce (sempre nesta ordem)

Cada partida sorteia um **seed** (número aleatório). O mesmo seed gera exatamente o
mesmo mapa — por isso o host manda o seed junto com o "começar" e todo mundo da sala
joga no mesmo cenário, sem precisar transmitir o mapa.

1. **Clareiras de terra** — 16 manchas de raio 2 a 4 espalhadas.
2. **Praça central** — retângulo de piso de 15 × 11 tiles bem no meio do mapa. É onde
   o time nasce e o ponto de referência do mapa inteiro.
3. **Duas estradas** — uma horizontal e uma vertical, de 3 tiles de largura, cruzando
   no centro e indo de ponta a ponta.
4. **Mata fechada na borda** — 2 tiles de árvore em volta do mapa todo, menos onde as
   estradas saem. É o muro natural do cenário.
5. **Trilhas pela mata** — 2 passagens no eixo X e 2 no eixo Y furam a mata.
   **Cada abertura vira um ponto de spawn de zumbi.** Com as 4 pontas de estrada,
   dá até **12 portas por onde a horda entra**.
6. **Até 16 casas** (4 a 7 por 5 a 7 tiles), em até 400 tentativas de encaixe:
   - **70% casas fechadas** — bloco sólido com telhado e parede na frente (só obstáculo).
   - **30% ruínas abertas** — paredes em volta e chão por dentro: dá pra entrar,
     com porta embaixo, às vezes janelas nas laterais e uma caixa dentro.
   As ruínas são os únicos prédios em que você entra — bons pra funil e pra se esconder.
7. **Até 9 carros abandonados** largados em cima das estradas, longe do centro.
8. **Até 2 lagos** elípticos (raio 2–4 por 2–3).
9. **140 tentativas de árvore** avulsa, nunca a menos de 9 × 7 tiles do centro.
10. **45 caixas e barris** espalhados, nunca a menos de 8 × 6 do centro.
11. **10 cercas** de 3 a 6 tiles de comprimento.
12. **Limpeza de conectividade** — uma varredura a partir do centro marca tudo que dá
    pra alcançar andando; qualquer bolsão fechado é tapado com árvore ou caixa. **Nunca
    existe área andável inacessível**, então zumbi não nasce preso nem jogador fica travado.

### 8.3 Onde cada um nasce

- **Jogadores:** 5 posições fixas em volta do centro da praça (centro, e ±40/±20–30 px).
  O time sempre começa junto.
- **Zumbis:** 65% das vezes numa das portas da borda (as trilhas e pontas de estrada),
  desde que esteja a mais de 380px de todo jogador; senão, num tile andável qualquer a
  mais de 520px de todos. A horda de início de wave sai 70% da mesma porta — é por isso
  que ela chega em bloco, de um lado só.
- **Suprimentos:** até 200px na horizontal e 160px na vertical de um jogador vivo.

### 8.4 O que isso quer dizer jogando

- O centro é aberto e visível: bom pra atirar de longe, ruim quando cercam.
- As estradas são corredores rápidos e com carros pra se cobrir.
- As ruínas e as cercas são os melhores pontos pra segurar uma wave grande.
- Como os zumbis preferem as bordas, **ficar no meio dá mais tempo de reação**;
  encostar na mata é pedir pra ser cercado.

### 8.5 Limitações atuais do mapa (o que dá pra melhorar depois)

- **Só existe um tipo de cenário** (subúrbio com praça, duas estradas e mata em volta).
  Variedade vem do sorteio, não de biomas diferentes.
- O tamanho é fixo, não aumenta com o número de jogadores.
- Não há prédios de vários andares, portas que abrem, nem objetos destrutíveis.
- O chefão tem o mesmo mapa dos outros — não existe arena de chefe.

---

## 9. Os bots

Entram pra completar o time (de 0 a 4 no solo; no online preenchem até 5 com os humanos).
Cada bot pega um herói que ninguém escolheu. Eles seguem o líder (o primeiro humano vivo),
atiram no zumbi mais perto com linha de visão, recarregam, usam cura e granada, e levantam
aliados caídos. **Se um jogador cair da partida no meio, um bot assume o personagem dele**
na hora, e o nome ganha 🤖.

---

## 10. Multiplayer: como está montado

```
celular do host  ──┐
celular 2        ──┼──► servidor (server/server.js) ──► só repassa mensagens
celular 3        ──┘        WebSocket em /ws
```

- **A partida roda no aparelho de quem criou a sala** (o host). Ele simula tudo e manda
  20 fotos do estado por segundo; os outros mandam só os comandos dos botões.
- O servidor **não simula nada** — ele entrega os arquivos do jogo e repassa mensagens.
  Isso quer dizer que a VPS aguenta muita sala com pouquíssimo processamento.
- **Partida rápida:** o jogo pergunta ao servidor (`/zq-rooms`) quais salas estão abertas.
  Se achar alguma, entra; se não achar, cria uma e fica procurando a cada 3s. Se dois
  criarem sala ao mesmo tempo, quem tem o código "maior" desiste e entra na do outro.
- **Só começa com 2 jogadores de verdade.** Até lá o botão COMEÇAR fica travado.
- Sala cheia: 5 jogadores. Sala que já começou some da lista.
- Conexão caída: o servidor espera ~45s sem resposta antes de derrubar (celular com a
  tela apagada demora pra responder).
- Sem o servidor (abrindo o arquivo direto ou pelo GitHub Pages) o jogo cai no PeerJS,
  conexão direta entre celulares, que às vezes falha no 4G — e aí a partida rápida não existe.

**Endereços do servidor:** `/zq-server` (status) · `/zq-rooms` (salas abertas) · `/ws` (jogo).

---

## 11. Arquivos

```
index.html              interface do app (abas no topo) + canvas do jogo
game.js                 o jogo inteiro (~1800 linhas): dados, mapa, sprites,
                        simulação, bots, rede, HUD e telas
lib/peerjs.min.js       conexão direta, usada quando não há servidor
icon.svg                ícone do app na tela inicial
manifest.webmanifest    deixa "adicionar à tela inicial" abrir em tela cheia
server/server.js        entrega os arquivos, repassa as salas, lista as abertas
start.bat / start.sh    ligar o servidor no Windows / Linux
deploy/aws-install.sh   instala na EC2 (Node, systemd, Caddy opcional)
deploy/migrar.ps1 .sh   manda daqui pra EC2 e instala, em um comando
deploy/MIGRAR-PARA-AWS.md   passo a passo da migração
```

Tudo no branch `claude/mobile-zombie-rpg-game-cg4vui` do repositório
`meubemcuidar/meubemcuidar`.

---

## 12. O que já foi testado

- Partida solo completa de 5 minutos, com as 5 waves trocando em 60/120/180/240s e a
  Abominação entrando na wave 5.
- Dois navegadores na Partida Rápida se achando sozinhos, time sincronizado, partida
  rodando nos dois.
- O jogo servido por https através de túnel, com o WebSocket das salas funcionando.
- Menu de pausa: continuar, opções, ajuda e sair com confirmação.

## 13. O que falta / próximos passos

- [ ] Subir na VPS da AWS (está tudo pronto, falta a chave) — link fixo, 24h no ar
- [ ] Partida de verdade com vários celulares, um no 4G e outro no Wi-Fi
- [ ] Medir o atraso de quem não é o host numa partida cheia
- [ ] Reconexão automática se a internet piscar no meio da partida
- [ ] Atualizar o `ws` para 8.23.1 (aviso de segurança no 8.18.0)
- [ ] Variedade de cenário: mais de um tipo de mapa
