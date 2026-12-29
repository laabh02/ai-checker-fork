"""FastAPI serves the local application and detection API from one origin."""
from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from .api.endpoints import detection, evaluation

app = FastAPI(title="Authorship Review", version="0.2.0")
app.include_router(detection.router, prefix="/api/v1", tags=["detection"])
app.include_router(evaluation.router, prefix="/api/v1")
static = Path(__file__).resolve().parents[1] / "web"
app.mount("/assets", StaticFiles(directory=static), name="assets")

@app.get("/", include_in_schema=False)
def home():
    return FileResponse(static / "index.html")

@app.get("/grade", include_in_schema=False)
def grade_page():
    return FileResponse(static / "grade.html")
