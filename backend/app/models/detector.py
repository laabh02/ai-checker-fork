"""Adaptation of detect_llm's pretrained transformer wrapper.
No remote inference service or generated/demo scores are used.
"""
from functools import lru_cache
from threading import RLock
import warnings
import gc
from ..core.config import MODELS, MODEL_CACHE_DIR, DEFAULT_MODEL, MAX_TOKENS

_lock = RLock()
_loaded_models = set()

class ModelUnavailable(RuntimeError):
    pass

def _dactyl_classifier(torch):
    """Load Transformers 4.x DeBERTa with the TorchScript decorator it expects."""
    with _lock:
        # PyTorch 2.16 still ships the decorator but no longer re-exports it.
        # Restore the original module state even if the import fails.
        needs_alias = not hasattr(torch.jit, "script")
        if needs_alias:
            try:
                from torch.jit._script import script
            except ImportError as exc:
                raise ModelUnavailable("This PyTorch build lacks the required TorchScript decorator.") from exc
            torch.jit.script = script
        try:
            with warnings.catch_warnings():
                warnings.filterwarnings("ignore", message=r"`torch\.jit\.script` is deprecated",
                                        category=FutureWarning)
                from transformers.models.deberta_v2.modeling_deberta_v2 import DebertaV2ForSequenceClassification
            return DebertaV2ForSequenceClassification
        finally:
            if needs_alias:
                del torch.jit.script

class DactylDetector:
    def __init__(self, model_name=DEFAULT_MODEL, allow_download=False):
        self.model_name = model_name
        self.model_path = MODELS[model_name]
        try:
            import torch
            from transformers import AutoTokenizer
        except ImportError as exc:
            raise ModelUnavailable("The model runtime is not installed. Run Setup.ps1 first.") from exc
        self.torch = torch
        options = dict(cache_dir=str(MODEL_CACHE_DIR), local_files_only=not allow_download,
                       trust_remote_code=False)
        try:
            classifier = _dactyl_classifier(torch)
            if allow_download:
                print("Loading the DACTYL tokenizer and weights...", flush=True)
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_path, use_fast=False, **options)
            self.model = classifier.from_pretrained(self.model_path, use_safetensors=True, **options)
            self.model.to("cpu")
            self.model.eval()
            if self.model.config.num_labels != 1:
                raise ModelUnavailable("Unexpected DACTYL classifier layout.")
            self.token_limit = min(MAX_TOKENS, self.model.config.max_position_embeddings)
        except ModelUnavailable:
            raise
        except Exception as exc:
            raise ModelUnavailable("Model files are unavailable or incompatible. Run Setup.ps1 for this model.") from exc
        _loaded_models.add(model_name)

    def token_count(self, text):
        # Include the classification and separator tokens in the model budget.
        return len(self.tokenizer.encode(text, add_special_tokens=True, truncation=False, verbose=False))

    def detect_batch(self, sections):
        if not sections:
            return []
        inputs = self.tokenizer(sections, padding=True, truncation=False, return_tensors="pt")
        if inputs["input_ids"].shape[1] > self.token_limit:
            raise ValueError("A section exceeds the model's token limit. Use a shorter passage.")
        with self.torch.inference_mode():
            logits = self.model(**inputs).logits
            values = self.torch.sigmoid(logits[:, 0])
        return values.cpu().tolist()

@lru_cache(maxsize=1)
def _cached_model(model_name):
    return DactylDetector(model_name)

def get_detector(model_name=DEFAULT_MODEL):
    with _lock:
        detector = _cached_model(model_name)
        _loaded_models.clear()
        _loaded_models.add(model_name)
        return detector

def model_runtime_available():
    import importlib.util
    return all(importlib.util.find_spec(name) is not None for name in ("torch", "transformers"))

def loaded_models():
    with _lock:
        return sorted(_loaded_models)


def release_detector():
    """Return model memory after a portable scan."""
    with _lock:
        _cached_model.cache_clear()
        _loaded_models.clear()
    gc.collect()
