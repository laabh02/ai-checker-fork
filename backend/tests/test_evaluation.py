import base64
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.main import app
from app.api.endpoints import evaluation as e


class EvaluationTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.payload = {
            "question": "What is photosynthesis?",
            "reference": "Plants use light to make glucose.",
            "answer": "Plants use light to make glucose.",
            "criteria": [{"description": "Mentions light and glucose", "max_marks": 2}],
        }

    def test_grade_page(self):
        r = self.client.get("/grade")
        self.assertEqual(r.status_code, 200)
        self.assertIn("Mark an answer.", r.text)
        self.assertIn("Mark answers", self.client.get("/").text)
        self.assertEqual(self.client.get("/assets/grade.js").status_code, 200)

    def test_invalid_image_rejected_without_model(self):
        with patch.object(e, "_local_chat") as chat:
            res = self.client.post("/api/v1/evaluation/transcribe", json={"image_base64":base64.b64encode(b"not an image").decode(), "mime":"image/jpeg"})
            self.assertEqual(res.status_code, 400)
            chat.assert_not_called()

    def test_transcribe_success(self):
        # A fake image header and mocked model, not a recognition accuracy test.
        with patch.object(e, "_local_chat", return_value={"text":"My answer.", "warnings":[]}):
            r = self.client.post("/api/v1/evaluation/transcribe", json={"image_base64":base64.b64encode(b"\xff\xd8\xff"+b"\x00"*16).decode(),"mime":"image/jpeg"})
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.json()["text"], "My answer.")

    def test_grade_total_calculated_on_server(self):
        with patch.object(e, "_local_chat", return_value={"criteria":[{"index":0,"marks":1.5,"evidence":"Plants use light","reason":"Correct but incomplete."}],"feedback":"Explain more.","needs_review":False}):
            r = self.client.post("/api/v1/evaluation/grade", json=self.payload)
            self.assertEqual(r.status_code, 200)
            self.assertEqual(r.json()["suggested_total"], 1.5)
            self.assertEqual(r.json()["max_total"], 2)

    def test_unverified_evidence_requires_manual_marking(self):
        with patch.object(e, "_local_chat", return_value={"criteria":[{"index":0,"marks":2,"evidence":"This is fabricated evidence","reason":"Some credit."}],"feedback":"Review.","needs_review":False}):
            r = self.client.post("/api/v1/evaluation/grade", json=self.payload)
            self.assertEqual(r.status_code, 200)
            self.assertTrue(r.json()["needs_review"])
            self.assertIsNone(r.json()["suggested_total"])

    def test_out_of_bounds_score_rejected(self):
        with patch.object(e, "_local_chat", return_value={"criteria":[{"index":0,"marks":3,"evidence":"Plants use light","reason":"Too many marks."}],"feedback":"Review.","needs_review":False}):
            r = self.client.post("/api/v1/evaluation/grade", json=self.payload)
            self.assertEqual(r.status_code, 502)

    def test_invalid_rubric_rejected_before_inference(self):
        self.payload["criteria"][0]["max_marks"] = 1.3
        with patch.object(e, "_local_chat") as chat:
            r = self.client.post("/api/v1/evaluation/grade", json=self.payload)
            self.assertEqual(r.status_code, 422)
            chat.assert_not_called()

    def test_duplicate_indexes_rejected(self):
        self.payload["criteria"].append({"description":"More", "max_marks":1})
        item={"index":0,"marks":1,"evidence":"Plants use light","reason":"Matches."}
        with patch.object(e, "_local_chat", return_value={"criteria":[item,item],"feedback":"Review.","needs_review":False}):
            self.assertEqual(self.client.post("/api/v1/evaluation/grade",json=self.payload).status_code,502)

    def test_local_health_handles_offline(self):
        from fastapi import HTTPException
        with patch.object(e, "_call", side_effect=HTTPException(503,"Offline")):
            r=self.client.get("/api/v1/evaluation/health")
            self.assertEqual(r.status_code,200)
            self.assertFalse(r.json()["ready"])
