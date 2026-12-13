@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0..\.."
echo Posledni prezivsi - TestBot 3
set "TB=%LOCALAPPDATA%\PP-TestBot-3\venv"
if not exist "%TB%\Scripts\python.exe" (
  where py >nul 2>nul
  if errorlevel 1 (
    python -m venv "%TB%"
  ) else (
    py -3 -m venv "%TB%"
  )
  if errorlevel 1 goto fail
)
"%TB%\Scripts\python.exe" -c "import sys; assert sys.version_info >= (3,10)" 2>nul
if errorlevel 1 (
  echo TestBot vyzaduje Python 3.10 nebo novejsi.
  goto fail
)
"%TB%\Scripts\python.exe" -c "from playwright.async_api import BrowserContext; assert hasattr(BrowserContext,'route_web_socket')" 2>nul
if errorlevel 1 (
  "%TB%\Scripts\python.exe" -m pip install -r "tools\testbot\requirements.txt"
  if errorlevel 1 goto fail
)
if not defined CHROMIUM (
  "%TB%\Scripts\python.exe" -m playwright install chromium
  if errorlevel 1 goto fail
)
"%TB%\Scripts\python.exe" "tools\testbot\testbot.py" --deep %*
set "RESULT=%ERRORLEVEL%"
popd
pause
exit /b %RESULT%
:fail
echo Spusteni se nezdarilo. Podivej se na README.md.
popd
pause
exit /b 2
