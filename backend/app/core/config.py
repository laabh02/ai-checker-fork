"""Runtime settings for the local answer-review application."""
import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
MODELS = {
    "dactyl": "ShantanuT01/dactyl-ai-text-detector",
}
DEFAULT_MODEL = "dactyl"
MIN_WORDS = 50  # A conservative product guardrail, not a validated accuracy cutoff.
MAX_TEXT_LENGTH = 20000
MAX_TOKENS = 512
MODEL_CACHE_DIR = Path(os.environ.get("AUTHORSHIP_MODEL_CACHE", BACKEND_DIR / "model_cache"))
