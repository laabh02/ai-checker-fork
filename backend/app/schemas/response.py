from pydantic import BaseModel, Field
from typing import Literal

Signal = Literal["low-signal", "uncertain", "elevated-signal", "insufficient-text"]

class SectionResult(BaseModel):
    text: str
    score: float = Field(ge=0, le=100)
    start_index: int
    end_index: int
    label: Signal

class DetectionResult(BaseModel):
    overall_score: float | None = Field(default=None, ge=0, le=100)
    overall_label: Signal
    word_count: int
    minimum_words: int
    sections: list[SectionResult] = []
    model_used: str
    processing_time: float
    note: str
