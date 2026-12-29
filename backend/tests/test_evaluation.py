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

    def test_auto_grade_generates_scheme_without_student_answer(self):
        data = {"question":"What is photosynthesis?", "answer":"Plants convert light into chemical energy.", "max_marks":2}
        generated = {"solution":"Step 1: Plants convert light into chemical energy.",
                     "criteria":[{"description":"Step 1: Explains energy conversion", "max_marks":2}],
                     "notes":"", "needs_review":False}
        result = {"criteria":[{"index":0,"marks":2,"evidence":data["answer"],"reason":"Correct."}],
                  "feedback":"Good explanation.", "needs_review":False}
        with patch.object(e, "_local_chat", side_effect=[generated,result]) as chat:
            r = self.client.post("/api/v1/evaluation/grade-auto",json=data)
            self.assertEqual(r.status_code,200,r.text)
            self.assertNotIn(data["answer"],chat.call_args_list[0].args[1])
            self.assertIn(data["answer"],chat.call_args_list[1].args[1])
            self.assertEqual(r.json()["mode"],"automatic")
            self.assertEqual(r.json()["suggested_total"],2)
            self.assertEqual(r.json()["reference"],generated["solution"])

    def test_auto_grade_invalid_total_rejected(self):
        data = {"question":"A question", "answer":"An answer", "max_marks":2}
        generated = {"solution":"Step 1: Expected answer", "criteria":[{"description":"Step 1: Correct","max_marks":1}],
                     "notes":"", "needs_review":False}
        with patch.object(e,"_local_chat",return_value=generated) as chat:
            r=self.client.post("/api/v1/evaluation/grade-auto",json=data)
            self.assertEqual(r.status_code,502)
            self.assertEqual(chat.call_count,1)

    def test_auto_grade_needs_context(self):
        data = {"question":"Describe the diagram", "answer":"An answer", "max_marks":2}
        generated = {"solution":"Step 1: Diagram missing", "criteria":[{"description":"Step 1: Describes diagram","max_marks":2}],
                     "notes":"Diagram missing.", "needs_review":True}
        with patch.object(e,"_local_chat",return_value=generated) as chat:
            r=self.client.post("/api/v1/evaluation/grade-auto",json=data)
            self.assertEqual(r.status_code,422)
            self.assertEqual(chat.call_count,1)
