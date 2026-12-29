@echo off
cd /d "%~dp0"
where ollama >nul 2>&1
if errorlevel 1 (
  echo Ollama is required for local handwriting recognition and marking.
  echo Install it from https://ollama.com/download/windows and open Ollama.
  pause
  exit /b 1
)
ollama list >nul 2>&1
if errorlevel 1 (
  echo Start the Ollama application and run this setup again.
  pause
  exit /b 1
)
ollama show qwen3.5:4b >nul 2>&1
if errorlevel 1 (
  echo Downloading the local Qwen vision evaluator. Internet is required once.
  ollama pull qwen3.5:4b
  if errorlevel 1 (
    echo Could not download qwen3.5:4b. Check connectivity and try again.
    pause
    exit /b 1
  )
)
echo Evaluation model is ready. Run Start.cmd and choose Mark answers.
pause
