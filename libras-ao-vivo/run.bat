@echo off
setlocal
title Libras ao vivo - servidor (nao feche durante o culto)
set "PYTHONUTF8=1"
set "PY="
for /d %%d in ("C:\IgrejaLibras\python\cpython-3.12.*") do set "PY=%%d\python.exe"
if not defined PY (
  echo Rode primeiro o install.bat.
  pause
  exit /b 1
)
set "CHROME=%LIBRAS_CHROME%"
if not defined CHROME set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
  echo Instale o Google Chrome.
  pause
  exit /b 1
)
"%PY%" "%~dp0server.py" "%CHROME%"
pause
