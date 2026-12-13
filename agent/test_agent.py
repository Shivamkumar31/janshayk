import os, tempfile, unittest
from unittest.mock import patch
from pathlib import Path
from fastapi.testclient import TestClient
import httpx
import engine

tmp = tempfile.TemporaryDirectory()
os.environ.update(
    DB_PATH=str(Path(tmp.name) / "test.db"),
    OFFICER_KEY="test",
    SERVICE_KEY="",
    LLM_API_KEY="",
    LLM_MODEL="",
)
from main import app


class AgentTest(unittest.TestCase):
    def test_languages(self):
        for q, topic in [
            ("पेंशन आवेदन", "pension"),
            ("राशन नहीं मिला", "ration"),
            ("किसान बीज", "farm"),
        ]:
            res = engine.answer(q, "hi")
            self.assertEqual(res["topic"], topic)
            self.assertTrue(res["refs"])

    def test_age(self):
        for age, ok in [(59, False), (60, True), (74, True)]:
            self.assertIn(
                "Rule • age >= 60: " + str(ok),
                engine.answer("pension application", age=age)["trace"],
            )

    def test_followup(self):
        self.assertIn(
            "Beneficiary Status",
            engine.answer("payment status", previous="pension")["message"],
        )
        self.assertIn("PM-KISAN", engine.answer("pm kisan payment")["message"])

    def test_policy(self):
        for q in ["pension 12345678", "ration and farmer", "train tickets"]:
            self.assertFalse(engine.answer(q)["refs"])
        self.assertEqual(engine.answer("ration fraud")["action"], "review")
        with patch.object(engine, "REVIEWED", "2001-01-01"):
            self.assertIn("reviewer", engine.answer("pension")["message"])

    @patch.dict(os.environ, LLM_API_KEY="test", LLM_MODEL="test")
    @patch("engine.httpx.post")
    def test_router(self, post):
        engine.answer("pension")
        post.assert_not_called()
        post.return_value.json.return_value = {
            "choices": [{"message": {"content": '{"id":0}'}}]
        }
        self.assertIn(
            "LLM • selected farm",
            engine.answer("seed subsidy", allow_model=True)["trace"],
        )
        post.side_effect = httpx.ReadTimeout("offline")
        self.assertIn(
            "local fallback", str(engine.answer("pension", allow_model=True)["trace"])
        )

    @patch.dict(os.environ, LLM_API_KEY="test", LLM_MODEL="test")
    @patch("engine.httpx.post")
    def test_grounding(self, post):
        import json

        for sentence in [
            "Match your district, crop and season before using the relevant application link.",
            "Guaranteed payment tomorrow.",
        ]:
            post.return_value.json.return_value = {
                "choices": [
                    {
                        "message": {
                            "content": json.dumps({"id": 0, "highlight": sentence})
                        }
                    }
                ]
            }
            output = engine.answer("seed subsidy", allow_model=True)
            self.assertNotIn("Guaranteed", output["message"])
            if sentence.startswith("Match"):
                self.assertTrue(output["message"].startswith(sentence))

    def test_queue(self):
        with TestClient(app) as c:

            def send(**data):
                return c.post("/agent", json=data)

            d = dict(op="create", owner="a" * 64, id="b" * 32, topic="ration")
            self.assertEqual(send(**d).status_code, 400)
            for _ in range(2):
                self.assertEqual(len(send(**d, consent=True).json()["cases"]), 1)
            self.assertFalse(send(op="list", owner="c" * 64).json()["cases"])
            self.assertEqual(send(op="officer", key="wrong").status_code, 403)
            send(op="update", key="test", id=d["id"], status="Resolved")
            self.assertEqual(
                send(op="list", owner=d["owner"]).json()["cases"][0]["status"],
                "Resolved",
            )
            self.assertFalse(
                send(op="delete", owner=d["owner"], id=d["id"]).json()["cases"]
            )
