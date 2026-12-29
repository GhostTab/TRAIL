@echo off
setlocal
cd /d "%~dp0"
set "PATH=%CD%\.tools;%CD%\.tools\package\bin;%CD%\node_modules\.bin;%PATH%"
if "%~1"=="--check" (
  call npx --version
  call npx expo --version
  node -e "console.log('Tunnel helper:',require('@expo/ngrok/package.json').version)"
  exit /b
)
call npx expo start --go --tunnel ngrok
