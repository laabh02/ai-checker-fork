"""Download an approved public model and perform one genuine inference smoke test."""
import argparse
from .core.config import MODELS, DEFAULT_MODEL
from .models.detector import DactylDetector

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", choices=list(MODELS), default=DEFAULT_MODEL)
    args = parser.parse_args()
    detector = DactylDetector(args.model, allow_download=True)
    sample = ("Water moves through the soil and enters the roots of plants. "
              "The roots absorb water and dissolved minerals. "
              "A plant needs these materials along with light to make and transport the substances it needs for growth.")
    result = detector.detect_batch([sample])
    if len(result) != 1 or not 0 <= result[0] <= 1:
        raise RuntimeError("Unexpected inference output.")
    print("Model downloaded and real inference completed:", detector.model_path)
    print("Smoke-test output is a model signal, not an accuracy test.")

if __name__ == "__main__":
    main()
