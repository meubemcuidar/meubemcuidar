@echo off
setlocal
title Zumbi Quest - servidor
cd /d "%~dp0server"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [X] Node.js nao encontrado neste PC.
  echo      Instale o Node 18 ou mais novo em https://nodejs.org
  echo      Depois rode este arquivo de novo.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo  Instalando o que o servidor precisa ^(so na primeira vez^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo  [X] O npm install falhou. Confira sua internet e tente de novo.
    pause
    exit /b 1
  )
)

echo.
echo  ==========================================================
echo    ZUMBI QUEST - servidor ligado
echo    Deixe esta janela aberta enquanto estiverem jogando.
echo    Para parar: feche a janela ou aperte Ctrl+C
echo  ==========================================================
echo.

if "%PORT%"=="" set PORT=8080
start "" http://localhost:%PORT%

node server.js

echo.
echo  Servidor parado.
pause
