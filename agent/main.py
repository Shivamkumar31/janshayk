import os, secrets, sqlite3, time
from contextlib import closing
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel, Field
from dotenv import load_dotenv
from engine import answer, TOPICS

load_dotenv(Path(__file__).with_name(".env"))
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
DB = os.getenv("DB_PATH", str(Path(__file__).with_name("cases.db")))
with closing(sqlite3.connect(DB)) as db:
    db.execute("""CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY, owner TEXT NOT NULL, topic TEXT NOT NULL,
    status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL)""")


class Request(BaseModel):
    op: Literal["ask", "list", "create", "delete", "officer", "update", "config"]
    q: str = Field("", max_length=400)
    lang: Literal["en", "hi"] = "en"
    previous: str = Field("", max_length=16)
    age: int | None = Field(None, ge=0, le=120)
    consent: bool = False
    allow_model: bool = False
    topic: str = ""
    owner: str = Field("", pattern=r"^([0-9a-f]{64})?$")
    id: str = Field("", pattern=r"^([0-9a-f]{32})?$")
    key: str = Field("", max_length=200)
    status: Literal["In review", "Resolved"] = "In review"


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/agent")
def run(r: Request, x_service_key: str = Header("")):
    secret = os.getenv("SERVICE_KEY", "")
    if secret and not secrets.compare_digest(secret.encode(), x_service_key.encode()):
        raise HTTPException(403, "Service key required")
    if r.op == "config":
        return {"model": bool(os.getenv("LLM_API_KEY") and os.getenv("LLM_MODEL"))}
    if r.op == "ask":
        return answer(r.q, r.lang, r.previous, r.age, r.allow_model)
    officer = r.op in ("officer", "update")
    if officer:
        key = os.getenv("OFFICER_KEY", "")
        if not key or not secrets.compare_digest(key.encode(), r.key.encode()):
            raise HTTPException(403, "Officer access disabled or incorrect key")
    elif not r.owner:
        raise HTTPException(400, "Browser token required")
    now = int(time.time())
    with closing(sqlite3.connect(DB, timeout=5)) as db, db:
        db.row_factory = sqlite3.Row
        if r.op == "create":
            if not r.consent or r.topic not in TOPICS or not r.id:
                raise HTTPException(400, "Consent, topic and request ID required")
            db.execute(
                "INSERT OR IGNORE INTO cases VALUES(?,?,?,?,?,?)",
                (r.id, r.owner, r.topic, "Pending", now, now),
            )
            if not db.execute(
                "SELECT 1 FROM cases WHERE id=? AND owner=? AND topic=?",
                (r.id, r.owner, r.topic),
            ).fetchone():
                raise HTTPException(409, "Request ID already taken")
        if r.op == "delete":
            db.execute("DELETE FROM cases WHERE id=? AND owner=?", (r.id, r.owner))
        if r.op == "update":
            db.execute(
                "UPDATE cases SET status=?,updated=? WHERE id=?", (r.status, now, r.id)
            )
        sql = "SELECT id,topic,status,created,updated FROM cases"
        rows = db.execute(
            sql + ("" if officer else " WHERE owner=?") + " ORDER BY created DESC",
            () if officer else (r.owner,),
        )
        return {"cases": [dict(row) for row in rows]}
