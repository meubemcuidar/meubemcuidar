# =============================================================================
# Zumbi Quest -> VPS da AWS (rodando a partir de um PC com Windows)
#
# Exemplos:
#   .\deploy\migrar.ps1 -Ip 54.12.34.56 -Chave C:\chaves\minha.pem
#   .\deploy\migrar.ps1 -Ip 54.12.34.56 -Chave C:\chaves\minha.pem -Dominio jogo.seusite.com
#   .\deploy\migrar.ps1 -Ip 54.12.34.56 -Usuario ec2-user -Chave C:\chaves\minha.pem -Local
#
#   -Usuario : ubuntu (padrao), ec2-user no Amazon Linux, admin no Debian
#   -Chave   : o .pem baixado da AWS. Sem isso usa as chaves normais do ssh/agente.
#   -Dominio : se passar, instala o Caddy e o jogo fica em https://<dominio>
#   -Local   : envia os arquivos desta pasta (inclusive o que ainda nao foi commitado).
#              Sem ele, a VPS baixa a versao que esta no GitHub (mais limpo).
#
# Libere no Security Group da EC2: 22 (sempre), e 8080 sem dominio OU 80+443 com dominio.
# =============================================================================
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true, Position = 0)][string]$Ip,
  [string]$Usuario = 'ubuntu',
  [string]$Chave = '',
  [string]$Dominio = '',
  [switch]$Local
)

$ErrorActionPreference = 'Stop'
$RepoUrl = 'https://github.com/meubemcuidar/meubemcuidar.git'
$Branch = 'claude/mobile-zombie-rpg-game-cg4vui'
$Projeto = Split-Path -Parent $PSScriptRoot
$Alvo = "$Usuario@$Ip"

$sshOpts = @('-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=15')
if ($Chave) {
  if (-not (Test-Path $Chave)) { Write-Host " [X] Nao achei a chave: $Chave" -ForegroundColor Red; exit 1 }
  $sshOpts = @('-i', $Chave) + $sshOpts
}
function Invoke-Remoto([string]$Comando) {
  & ssh @sshOpts $Alvo $Comando
  if ($LASTEXITCODE -ne 0) { throw "o comando remoto falhou (codigo $LASTEXITCODE)" }
}

Write-Host ""
Write-Host "  Zumbi Quest -> $Alvo" -ForegroundColor Yellow
if ($Dominio) { Write-Host "  Dominio: $Dominio (https automatico)" } else { Write-Host "  Sem dominio: vai ficar em http://${Ip}:8080" }
Write-Host ""

# ---- 1/4 conexao -------------------------------------------------------------
Write-Host "==> 1/4 Testando o ssh..." -ForegroundColor Cyan
& ssh @sshOpts $Alvo 'echo conectado && (. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME")'
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host " [X] Nao consegui conectar em $Alvo." -ForegroundColor Red
  Write-Host "     Confira: o IP publico da EC2, o usuario (ubuntu / ec2-user / admin),"
  Write-Host "     o caminho do .pem e se a porta 22 esta liberada no Security Group."
  exit 1
}

# ---- 2/4 levar o codigo ------------------------------------------------------
if ($Local) {
  Write-Host "==> 2/4 Enviando os arquivos desta pasta..." -ForegroundColor Cyan
  $pacote = Join-Path $env:TEMP "zumbiquest-migrar.tar.gz"
  if (Test-Path $pacote) { Remove-Item $pacote -Force }
  Push-Location $Projeto
  try {
    & tar --exclude=node_modules --exclude=.git -czf $pacote `
      index.html game.js icon.svg manifest.webmanifest lib server deploy README.md PLANO_MULTIPLAYER.md
    if ($LASTEXITCODE -ne 0) { throw "falhou ao empacotar os arquivos" }
  } finally { Pop-Location }
  & scp @sshOpts $pacote "${Alvo}:/tmp/zumbiquest.tar.gz"
  if ($LASTEXITCODE -ne 0) { Write-Host " [X] O scp falhou." -ForegroundColor Red; exit 1 }
  Remove-Item $pacote -Force
  Invoke-Remoto 'rm -rf ~/zumbiquest && mkdir -p ~/zumbiquest && tar -xzf /tmp/zumbiquest.tar.gz -C ~/zumbiquest && rm -f /tmp/zumbiquest.tar.gz && echo "arquivos no lugar"'
} else {
  Write-Host "==> 2/4 Baixando o jogo do GitHub na VPS..." -ForegroundColor Cyan
  $clone = "sudo apt-get update -y >/dev/null && sudo apt-get install -y git >/dev/null && " +
           "rm -rf ~/zumbiquest && git clone -q -b $Branch $RepoUrl ~/zumbiquest && " +
           "echo 'baixado:' `$(cd ~/zumbiquest && git log --oneline -1)"
  Invoke-Remoto $clone
}

# ---- 3/4 instalar ------------------------------------------------------------
Write-Host "==> 3/4 Instalando (Node, systemd$(if ($Dominio) { ', Caddy' }))... pode demorar uns minutos" -ForegroundColor Cyan
Invoke-Remoto "cd ~/zumbiquest && sudo bash deploy/aws-install.sh $Dominio"

# ---- 4/4 conferir ------------------------------------------------------------
Write-Host "==> 4/4 Conferindo..." -ForegroundColor Cyan
Invoke-Remoto 'systemctl is-active zumbiquest && curl -fsS http://127.0.0.1:8080/zq-server && echo ""'

$url = if ($Dominio) { "https://$Dominio" } else { "http://${Ip}:8080" }
Write-Host ""
Write-Host "  PRONTO: $url" -ForegroundColor Green
if ($Dominio) {
  Write-Host "  Libere as portas 80 e 443 no Security Group da EC2."
} else {
  Write-Host "  Libere a porta 8080 (TCP) no Security Group da EC2."
}
Write-Host ""
Write-Host "  Ver o log:     ssh $Alvo 'journalctl -u zumbiquest -f'"
Write-Host "  Reiniciar:     ssh $Alvo 'sudo systemctl restart zumbiquest'"
Write-Host "  Atualizar:     rode este script de novo"
Write-Host ""
