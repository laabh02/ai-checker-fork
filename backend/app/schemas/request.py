from pydantic import BaseModel, Field, field_validator
from ..core.config import DEFAULT_MODEL, MODELS, MAX_TEXT_LENGTH

class DetectionRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT_LENGTH)
    model: str = DEFAULT_MODEL

    @field_validator("text")
    @classmethod
    def validate_text(cls, value):
        if not value.strip():
            raise ValueError("Enter an answer to review.")
        return value

    @field_validator("model")
    @classmethod
    def validate_model(cls, value):
        if value not in MODELS:
            raise ValueError("Unknown detection model.")
        return value
