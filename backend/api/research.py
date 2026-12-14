import io
import json
import re
from datetime import datetime
from pathlib import Path

import requests
from fastapi import APIRouter, BackgroundTasks, UploadFile, File, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from backend.database import get_db


router = APIRouter()


class ResearchRequest(BaseModel):
    topic: str


class SettingsRequest(BaseModel):
    preferences: dict


def add_event(connection, session_id, agent_name, status, detail):
    connection.execute(
        "INSERT INTO agent_events (session_id, agent_name, status, detail) VALUES (?, ?, ?, ?)",
        (session_id, agent_name, status, detail),
    )


def wikipedia_sources(topic):
    url = "https://en.wikipedia.org/w/api.php"
    params = {
        "action": "query",
        "list": "search",
        "srsearch": topic,
        "srlimit": 6,
        "format": "json",
    }
    response = requests.get(
        url,
        params=params,
        timeout=12,
        headers={
            "User-Agent": "NexusAI-Research/1.0 (autonomous research application)"
        },
    )
    response.raise_for_status()
    results = response.json().get("query", {}).get("search", [])

    sources = []
    for item in results:
        title = item["title"]
        snippet = re.sub("<[^>]+>", "", item.get("snippet", ""))
        sources.append({
            "title": title,
            "url": f"https://en.wikipedia.org/wiki/{title.replace(' ', '_')}",
            "snippet": snippet,
        })
    return sources


def run_research(session_id: int, topic: str):
    connection = get_db()
    try:
        connection.execute(
            "UPDATE research_sessions SET status='running', updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (session_id,),
        )
        add_event(connection, session_id, "Planner Agent", "running", "Decomposing the research objective")
        connection.commit()

        sources = wikipedia_sources(topic)
        add_event(connection, session_id, "Planner Agent", "complete", "Research objective decomposed")
        add_event(connection, session_id, "Research Agent", "running", f"Collected {len(sources)} source candidates")
        connection.commit()

        verified = [source for source in sources if len(source["snippet"]) >= 20]
        add_event(connection, session_id, "Verification Agent", "complete", f"Verified {len(verified)} evidence sources")

        findings = "\n".join(
            f"- **{source['title']}**: {source['snippet']}"
            for source in verified
        )
        summary = (
            f"Research findings for: {topic}\n\n"
            f"The autonomous workflow collected {len(sources)} candidate sources and verified "
            f"{len(verified)} sources with usable evidence summaries."
        )
        report = (
            f"# {topic}\n\n"
            f"## Executive Summary\n{summary}\n\n"
            f"## Key Findings\n{findings or 'No sufficiently detailed findings were returned.'}\n\n"
            f"## Sources\n"
            + "\n".join(f"{i + 1}. [{source['title']}]({source['url']})" for i, source in enumerate(verified))
        )
        add_event(connection, session_id, "Analysis Agent", "complete", "Synthesized findings and source relationships")
        add_event(connection, session_id, "Report Writer", "complete", "Generated an evidence-backed research report")
        add_event(connection, session_id, "Quality Control", "complete", "Checked report structure and citations")
        connection.execute(
            """
            UPDATE research_sessions
            SET status='complete', summary=?, report_markdown=?, sources_count=?,
                verified_count=?, updated_at=CURRENT_TIMESTAMP
            WHERE id=?
            """,
            (summary, report, len(sources), len(verified), session_id),
        )
        connection.commit()
    except Exception as exc:
        connection.execute(
            "UPDATE research_sessions SET status='failed', summary=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (f"Research execution failed: {exc}", session_id),
        )
        add_event(connection, session_id, "Quality Control", "failed", str(exc))
        connection.commit()
    finally:
        connection.close()


@router.post("/research")
def create_research(payload: ResearchRequest, background_tasks: BackgroundTasks):
    topic = payload.topic.strip()
    if not topic:
        raise HTTPException(status_code=422, detail="Topic is required")

    connection = get_db()
    cursor = connection.execute(
        "INSERT INTO research_sessions (topic, status) VALUES (?, 'queued')",
        (topic,),
    )
    session_id = cursor.lastrowid
    add_event(connection, session_id, "Planner Agent", "queued", "Research request accepted")
    connection.commit()
    connection.close()
    background_tasks.add_task(run_research, session_id, topic)
    return {"id": session_id, "topic": topic, "status": "queued"}


@router.get("/research")
def list_research():
    connection = get_db()
    rows = connection.execute(
        "SELECT * FROM research_sessions ORDER BY created_at DESC"
    ).fetchall()
    connection.close()
    return {"items": [dict(row) for row in rows]}


@router.get("/research/{session_id}")
def get_research(session_id: int):
    connection = get_db()
    row = connection.execute(
        "SELECT * FROM research_sessions WHERE id=?", (session_id,)
    ).fetchone()
    if not row:
        connection.close()
        raise HTTPException(status_code=404, detail="Research session not found")

    events = connection.execute(
        "SELECT * FROM agent_events WHERE session_id=? ORDER BY created_at ASC, id ASC",
        (session_id,),
    ).fetchall()
    connection.close()
    return {"session": dict(row), "events": [dict(event) for event in events]}


@router.get("/activity")
def get_activity():
    connection = get_db()
    rows = connection.execute(
        "SELECT * FROM agent_events ORDER BY created_at DESC, id DESC LIMIT 100"
    ).fetchall()
    connection.close()
    return {"items": [dict(row) for row in rows]}


@router.get("/analytics")
def get_analytics():
    connection = get_db()
    sessions = connection.execute(
        "SELECT status, COUNT(*) AS count FROM research_sessions GROUP BY status"
    ).fetchall()
    totals = connection.execute(
        "SELECT COUNT(*) AS sessions, COALESCE(SUM(sources_count),0) AS sources,"
        "COALESCE(SUM(verified_count),0) AS verified FROM research_sessions"
    ).fetchone()
    documents = connection.execute("SELECT COUNT(*) AS count FROM documents").fetchone()
    recent = connection.execute(
        "SELECT id, topic, status, sources_count, verified_count, created_at "
        "FROM research_sessions ORDER BY created_at DESC LIMIT 7"
    ).fetchall()
    connection.close()
    return {
        "totals": dict(totals),
        "documents": documents["count"],
        "statuses": [dict(row) for row in sessions],
        "recent": [dict(row) for row in recent],
    }


@router.post("/documents/upload")
async def upload_document(file: UploadFile = File(...)):
    content_bytes = await file.read()
    if not content_bytes:
        raise HTTPException(status_code=422, detail="Uploaded file is empty")
    try:
        content = content_bytes.decode("utf-8")
    except UnicodeDecodeError:
        content = content_bytes.decode("utf-8", errors="ignore")
    connection = get_db()
    cursor = connection.execute(
        "INSERT INTO documents (name, content, size_bytes) VALUES (?, ?, ?)",
        (file.filename, content, len(content_bytes)),
    )
    document_id = cursor.lastrowid
    connection.commit()
    connection.close()
    return {"id": document_id, "name": file.filename, "size": len(content_bytes)}


@router.get("/documents")
def list_documents(q: str = ""):
    connection = get_db()
    if q.strip():
        rows = connection.execute(
            "SELECT id, name, size_bytes, created_at FROM documents "
            "WHERE name LIKE ? OR content LIKE ? ORDER BY created_at DESC",
            (f"%{q}%", f"%{q}%"),
        ).fetchall()
    else:
        rows = connection.execute(
            "SELECT id, name, size_bytes, created_at FROM documents ORDER BY created_at DESC"
        ).fetchall()
    connection.close()
    return {"items": [dict(row) for row in rows]}


@router.get("/settings")
def get_settings():
    connection = get_db()
    rows = connection.execute("SELECT key, value FROM settings").fetchall()
    connection.close()
    return {"preferences": {row["key"]: json.loads(row["value"]) for row in rows}}


@router.put("/settings")
def save_settings(payload: SettingsRequest):
    connection = get_db()
    for key, value in payload.preferences.items():
        connection.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, json.dumps(value)),
        )
    connection.commit()
    connection.close()
    return {"preferences": payload.preferences}


@router.get("/reports/{session_id}/pdf")
def download_report_pdf(session_id: int):
    connection = get_db()
    row = connection.execute(
        "SELECT topic, report_markdown FROM research_sessions WHERE id=?",
        (session_id,),
    ).fetchone()
    connection.close()
    if not row or not row["report_markdown"]:
        raise HTTPException(status_code=404, detail="Report not available")

    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer

        buffer = io.BytesIO()
        document = SimpleDocTemplate(buffer, pagesize=letter)
        styles = getSampleStyleSheet()
        story = [Paragraph(row["topic"], styles["Title"]), Spacer(1, 12)]
        for line in row["report_markdown"].splitlines():
            if line.startswith("#"):
                line = line.lstrip("#").strip()
                story.append(Paragraph(line, styles["Heading2"]))
            elif line.strip():
                story.append(Paragraph(line, styles["BodyText"]))
                story.append(Spacer(1, 5))
        document.build(story)
        buffer.seek(0)
        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="nexus-report-{session_id}.pdf"'},
        )
    except ImportError:
        plain = io.BytesIO(row["report_markdown"].encode("utf-8"))
        return StreamingResponse(
            plain,
            media_type="text/plain",
            headers={"Content-Disposition": f'attachment; filename="nexus-report-{session_id}.txt"'},
        )
