"""FastAPI serves the local application and detection API from one origin."""
from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from .api.endpoints import detection

app = FastAPI(title="Authorship Review", version="0.1.0")
app.include_router(detection.router, prefix="/api/v1", tags=["detection"])
static = Path(__file__).resolve().parents[1] / "web"
app.mount("/assets", StaticFiles(directory=static), name="assets")

@app.get("/", include_in_schema=False)
def home():
    return FileResponse(static / "index.html")
