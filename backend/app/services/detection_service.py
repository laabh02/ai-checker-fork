"""Detection orchestration; contextual model signals are not authorship proof."""
import math
import time
from ..models.detector import get_detector, ModelUnavailable
from ..schemas.response import DetectionResult, SectionResult
from ..core.config import MODELS, MIN_WORDS, DEFAULT_MODEL
from .text_processor import TextProcessor, count_words

NOTE = "Uncalibrated model signal, not the percentage of AI-written text or proof of authorship. English prose only. Do not use this result alone to penalize a student."

class DetectionService:
    def __init__(self):
        self.text_processor = TextProcessor()

    @staticmethod
    def classify_confidence(score):
        if score >= 80:
            return "elevated-signal"
        if score <= 20:
            return "low-signal"
        return "uncertain"

    def analyze_text(self, text, model_name=DEFAULT_MODEL):
        started = time.perf_counter()
        words = count_words(text)
        fields = dict(word_count=words, minimum_words=MIN_WORDS, model_used=MODELS[model_name])
        if words < MIN_WORDS:
            return DetectionResult(**fields, overall_label="insufficient-text",
                processing_time=0, note=f"Provide at least {MIN_WORDS} words of prose. Short answers cannot be assessed reliably.")
        detector = get_detector(model_name)
        positions = self.text_processor.split_sections(text, detector.token_count, detector.token_limit)
        if any(count_words(section) < MIN_WORDS for section, _, _ in positions):
            return DetectionResult(**fields, overall_label="insufficient-text",
                processing_time=round(time.perf_counter()-started, 3),
                note="The passage contains too little prose per section. Remove long formulas, tables or links and retry.")
        results = []
        # Small batches bound memory use on a CPU laptop.
        for i in range(0, len(positions), 4):
            batch = positions[i:i+4]
            probabilities = detector.detect_batch([s[0] for s in batch])
            if len(probabilities) != len(batch):
                raise ModelUnavailable("Incomplete inference output.")
            for (section, start, end), probability in zip(batch, probabilities):
                if not math.isfinite(probability) or not 0 <= probability <= 1:
                    raise ModelUnavailable("Invalid inference output.")
                score = round(probability * 100, 2)
                results.append(SectionResult(text=section, score=score, start_index=start,
                    end_index=end, label=self.classify_confidence(score)))
        total_weight = sum(max(count_words(s.text), 1) for s in results)
        score = round(sum(s.score * max(count_words(s.text), 1) for s in results) / total_weight, 2)
        label = self.classify_confidence(score)
        note = NOTE
        if {"low-signal", "elevated-signal"}.issubset({s.label for s in results}):
            label = "uncertain"
            note = "Passages gave conflicting signals. Review them individually. " + NOTE
        return DetectionResult(**fields, overall_score=score, overall_label=label,
            sections=results, note=note, processing_time=round(time.perf_counter()-started, 3))
