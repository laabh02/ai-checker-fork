import logging
import os
from ...core.inference import inference_slot
from fastapi import APIRouter, HTTPException
from ...schemas.request import DetectionRequest
from ...schemas.response import DetectionResult
from ...services.detection_service import DetectionService
from ...models.detector import ModelUnavailable, model_runtime_available, loaded_models, release_detector
from ...core.config import MODELS, DEFAULT_MODEL

logger = logging.getLogger(__name__)
router = APIRouter()
service = DetectionService()

@router.post("/detect", response_model=DetectionResult)
def detect_ai_text(request: DetectionRequest):
    if not inference_slot.acquire(blocking=False):
        raise HTTPException(429, detail="The local AI engine is busy. Wait for the current scan to finish.")
    try:
        return service.analyze_text(request.text, request.model)
    except ModelUnavailable as exc:
        logger.warning("Model unavailable: %s", exc)
        raise HTTPException(503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Inference failed")
        raise HTTPException(500, detail="Detection failed. No score has been generated.") from exc
    finally:
        try:
            if os.environ.get("AUTHORSHIP_PORTABLE") == "1":
                release_detector()
        finally:
            inference_slot.release()

@router.get("/models")
def get_available_models():
    return {"models": [
        {"id": key, "name": "DACTYL (experimental)",
         "repository": value, "default": key == DEFAULT_MODEL}
        for key, value in MODELS.items()
    ]}

@router.get("/health")
def health_check():
    loaded = loaded_models()
    return {"status": "online", "runtime_available": model_runtime_available(),
            "model_loaded": bool(loaded), "loaded_models": loaded}
