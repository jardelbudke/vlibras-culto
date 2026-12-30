@echo off
setlocal
set "PYTHONUTF8=1"
title Libras ao vivo - instalacao
set "BASE=C:\IgrejaLibras"
set "UV_PYTHON_INSTALL_DIR=%BASE%\python"
set "UV_CACHE_DIR=%BASE%\ferramentas\cache"
mkdir "%BASE%\ferramentas" "%BASE%\dados" 2>nul
cd /d "%BASE%\ferramentas" || goto erro
echo [1/3] Preparando o Python em %BASE%...
if not exist uv.exe (
  curl -fsSL -o uv.zip https://github.com/astral-sh/uv/releases/latest/download/uv-x86_64-pc-windows-msvc.zip || goto erro
  tar -xf uv.zip || goto erro
)
uv.exe python install 3.12 --no-bin || goto erro
set "PY="
for /d %%d in ("%BASE%\python\cpython-3.12.*") do set "PY=%%d\python.exe"
if not defined PY goto erro
echo [2/3] Instalando o tradutor do VLibras...
uv.exe pip install --python "%PY%" --break-system-packages --index-strategy unsafe-best-match --index-url https://pypi.org/simple --extra-index-url https://test.pypi.org/simple/ "vlibras-translator==1.3.3" "https://github.com/explosion/spacy-models/releases/download/pt_core_news_md-3.8.0/pt_core_news_md-3.8.0-py3-none-any.whl" || goto erro
echo [3/3] Baixando os sinais. Demora; se parar, rode este arquivo de novo.
"%PY%" "%~dp0download_signs.py" || goto erro
echo.
echo Pronto. Abra o run.bat.
pause
exit /b 0
:erro
echo.
echo Algo falhou. Veja a mensagem acima e rode de novo.
pause
exit /b 1
