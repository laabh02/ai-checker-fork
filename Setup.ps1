param([ValidateSet("dactyl")][string]$Model = "dactyl")
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
$env:UV_CACHE_DIR = Join-Path $PSScriptRoot ".cache\uv"
$env:HF_HUB_DISABLE_TELEMETRY = "1"
$env:HF_HUB_DISABLE_SYMLINKS_WARNING = "1"
if (-not (Get-Command uv -ErrorAction SilentlyContinue)) {
    throw "uv is required. Install it from https://docs.astral.sh/uv/ and run setup again."
}
$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path -LiteralPath $python)) {
    uv venv --python 3.12 .venv
    if ($LASTEXITCODE -ne 0) { throw "Python environment creation failed." }
}
Write-Host "Installing CPU PyTorch and local dependencies..."
uv pip install --python "$python" "torch>=2.6,<3" --index https://download.pytorch.org/whl/cpu
if ($LASTEXITCODE -ne 0) { throw "PyTorch installation failed. Check your internet connection." }
uv pip install --python "$python" -r backend\requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed. Check your internet connection." }
if ($Model -eq "dactyl") {
    Write-Host "Checking SentencePiece and Protobuf compatibility..."
    & $python -c "from sentencepiece import sentencepiece_model_pb2; import google.protobuf; print('Protobuf', google.protobuf.__version__, '- compatible')"
    if ($LASTEXITCODE -ne 0) { throw "SentencePiece/Protobuf compatibility check failed before model download. See backend/requirements.txt." }
}
Push-Location backend
try {
    & $python -m app.prepare_model --model $Model
    if ($LASTEXITCODE -ne 0) { throw "Model download or inference smoke test failed." }
} finally { Pop-Location }
Write-Host "Setup complete. Run Start.cmd to launch Authorship." -ForegroundColor Green

