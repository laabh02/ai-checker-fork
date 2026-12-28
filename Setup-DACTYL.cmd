@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Setup.ps1" -Model dactyl
if errorlevel 1 echo DACTYL setup failed. Read the error above before retrying.
pause
