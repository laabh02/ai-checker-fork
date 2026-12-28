import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from app.main import app
from app.models.detector import ModelUnavailable
from app.services.text_processor import TextProcessor
from app.services.detection_service import DetectionService

class StubDetector:
    token_limit = 250
    token_count = staticmethod(lambda s: len(s.split()) + 2)
    def detect_batch(self, sections):
        return [.85 for _ in sections]

class Tests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_dactyl_only(self):
        models = self.client.get("/api/v1/models").json()["models"]
        self.assertEqual([m["id"] for m in models], ["dactyl"])
        self.assertTrue(models[0]["default"])
        self.assertEqual(self.client.post("/api/v1/detect", json={"text": "test", "model": "roberta-base"}).status_code, 422)
        self.assertNotIn("roberta", self.client.get("/").text.lower())
        self.assertNotIn('id="model"', self.client.get("/").text)

    def test_preserves_context_when_more_than_180_words_fit(self):
        text = "A useful phrase. " * 80
        self.assertEqual(TextProcessor().split_sections(text, StubDetector.token_count, 250),
                         [(text, 0, len(text))])

    def test_dense_text_without_spaces_fails_clearly(self):
        with self.assertRaisesRegex(ValueError, "Too many tokens"):
            TextProcessor().split_sections("a " * 60 + "z" * 600, len, 512)

    def test_mixed_sections_stay_inconclusive(self):
        stub = StubDetector()
        stub.token_limit = 102
        stub.detect_batch = lambda sections: [0.2, 1, 1, 1]
        with patch("app.services.detection_service.get_detector", return_value=stub):
            result = DetectionService().analyze_text("One two three four. " * 100)
        self.assertEqual(result.overall_score, 80)
        self.assertEqual(result.overall_label, "uncertain")
        self.assertIn("conflicting", result.note)

    def test_sections_reconstruct_original_text(self):
        text = "  " + ("A word  with spacing.\n" * 150)
        sections = TextProcessor().split_sections(text, StubDetector.token_count, 250)
        self.assertEqual("".join(s[0] for s in sections), text)
        for section, start, end in sections:
            self.assertEqual(text[start:end], section)
            self.assertLessEqual(StubDetector.token_count(section), 250)
            self.assertTrue(section.rstrip().endswith("."))

    def test_short_text_does_not_load_model(self):
        with patch("app.services.detection_service.get_detector") as model:
            response = self.client.post("/api/v1/detect", json={"text":"The plant uses sunlight."})
            self.assertEqual(response.status_code, 200)
            self.assertIsNone(response.json()["overall_score"])
            self.assertEqual(response.json()["overall_label"], "insufficient-text")
            model.assert_not_called()

    def test_model_result_contract(self):
        with patch("app.services.detection_service.get_detector", return_value=StubDetector()):
            response = self.client.post("/api/v1/detect", json={"text":"Water supports the growth of plants. " * 90})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("dactyl", data["model_used"])
        self.assertEqual(data["overall_score"], 85)
        self.assertEqual(data["overall_label"], "elevated-signal")
        self.assertGreater(len(data["sections"]), 1)
        self.assertEqual(data["word_count"], 540)

    def test_unavailable_model_no_fake_score(self):
        with patch("app.services.detection_service.get_detector", side_effect=ModelUnavailable("Model unavailable.")):
            response = self.client.post("/api/v1/detect", json={"text":"Water supports plants. " * 20})
        self.assertEqual(response.status_code, 503)
        self.assertNotIn("overall_score", response.json())

    def test_validation(self):
        for data in [{"text":" "},{"text":"hello","model":"unknown"},{"text":"a" * 20001}]:
            self.assertEqual(self.client.post("/api/v1/detect", json=data).status_code, 422)

    def test_frontend_available(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("Review an answer.", response.text)
        self.assertEqual(self.client.get("/assets/styles.css").status_code, 200)
        self.assertEqual(self.client.get("/assets/app.js").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/models").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/health").status_code, 200)

if __name__ == "__main__":
    unittest.main()

