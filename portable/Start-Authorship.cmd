@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0runtime\python\python.exe" (
  echo Missing bundled Python. Extract or copy the entire Authorship Portable folder.
  pause
  exit /b 1
)
"%~dp0runtime\python\python.exe" -I -B "%~dp0launch.py" %*
if errorlevel 1 (
  echo See state\logs for details.
  pause
  exit /b 1
)
endlocal
