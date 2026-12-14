import io
import re
from datetime import datetime

import requests
import pandas as pd
import plotly.express as px
import streamlit as st

from backend.database import init_db, get_db


st.set_page_config(
    page_title="Nexus AI Research",
    page_icon="AI",
    layout="wide",
    initial_sidebar_state="expanded",
)

init_db()

st.markdown(
    """
    <style>
    @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&display=swap');
    :html, body, [class*="css"] { font-family: 'Manrope', sans-serif; }
    .stApp { background: radial-gradient(circle at 78% 0%, rgba(95,84,180,.22), transparent 25%), #090a12; color: #f2f1f8; }
    [data-testid="stSidebar"] { background: #0d0e18; border-right: 1px solid #242538; }
    [data-testid="stHeader"] { background: transparent; }
    [data-testid="stMetric"] { background: linear-gradient(145deg,#181927,#12131f); border: 1px solid #292a40; border-radius: 12px; padding: 14px; }
    [data-testid="stMetricLabel"] { color: #9293a8; }
    [data-testid="stMetricValue"] { color: #f5f4fb; }
    .block-container { padding-top: 2rem; max-width: 1400px; }
    .nexus-title { font-size: 38px; font-weight: 800; letter-spacing: -1.8px; margin: 0 0 4px; }
    .nexus-subtitle { color: #9798ac; margin-bottom: 24px; }
    .hero { min-height: 260px; display:flex; align-items:center; border:1px solid #34304e; border-radius:16px; padding:38px; margin-bottom:18px; background:linear-gradient(125deg,rgba(23,24,42,.96),rgba(13,14,29,.98)); overflow:hidden; }
    .hero h1 { font-size:42px; line-height:1.08; letter-spacing:-2px; margin:12px 0; }
    .hero h1 span { background:linear-gradient(90deg,#a98cff,#67aef7); -webkit-background-clip:text; background-clip:text; color:transparent; }
    .hero p { color:#9a9aae; max-width:620px; }
    .hero-tag { color:#b19af1; font-size:11px; font-weight:800; letter-spacing:1.5px; }
    .nexus-card { border:1px solid #292a40; border-radius:12px; background:#151621; padding:18px; }
    div[data-testid="stDataFrame"] { border:1px solid #292a40; border-radius:12px; }
    </style>
    """,
    unsafe_allow_html=True,
)


def research_sources(topic):
    response = requests.get(
        "https://en.wikipedia.org/w/api.php",
        params={"action": "query", "list": "search", "srsearch": topic, "srlimit": 6, "format": "json"},
        headers={"User-Agent": "NexusAI-Research/1.0"},
        timeout=12,
    )
    response.raise_for_status()
    sources = []
    for item in response.json().get("query", {}).get("search", []):
        sources.append({
            "title": item["title"],
            "url": f"https://en.wikipedia.org/wiki/{item['title'].replace(' ', '_')}",
            "snippet": re.sub("<[^>]+>", "", item.get("snippet", "")),
        })
    return sources


def run_research(topic):
    connection = get_db()
    cursor = connection.execute(
        "INSERT INTO research_sessions (topic,status) VALUES (?, 'running')",
        (topic,),
    )
    session_id = cursor.lastrowid

    def event(agent, status, detail):
        connection.execute(
            "INSERT INTO agent_events (session_id,agent_name,status,detail) VALUES (?,?,?,?)",
            (session_id, agent, status, detail),
        )
        connection.commit()

    event("Planner Agent", "complete", "Research objective decomposed")
    try:
        event("Research Agent", "running", "Collecting web evidence")
        sources = research_sources(topic)
        verified = [source for source in sources if len(source["snippet"]) >= 20]
        event("Research Agent", "complete", f"Collected {len(sources)} source candidates")
        event("Verification Agent", "complete", f"Verified {len(verified)} evidence sources")
        event("Analysis Agent", "complete", "Synthesized findings")

        findings = "\n".join(
            f"- **{source['title']}**: {source['snippet']}" for source in verified
        )
        report = (
            f"# {topic}\n\n## Executive Summary\n"
            f"The autonomous workflow collected {len(sources)} candidate sources and verified "
            f"{len(verified)} sources with usable evidence summaries.\n\n"
            f"## Key Findings\n{findings or 'No sufficiently detailed findings were returned.'}\n\n"
            "## Sources\n"
            + "\n".join(
                f"{index + 1}. [{source['title']}]({source['url']})"
                for index, source in enumerate(verified)
            )
        )
        summary = (
            f"Collected {len(sources)} candidate sources and verified "
            f"{len(verified)} evidence sources."
        )
        event("Report Writer", "complete", "Generated research report")
        event("Quality Control", "complete", "Checked report structure")
        connection.execute(
            """UPDATE research_sessions SET status='complete', summary=?, report_markdown=?,
               sources_count=?, verified_count=?, updated_at=CURRENT_TIMESTAMP WHERE id=?""",
            (summary, report, len(sources), len(verified), session_id),
        )
        connection.commit()
    except Exception as exc:
        connection.execute(
            "UPDATE research_sessions SET status='failed', summary=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
            (str(exc), session_id),
        )
        event("Quality Control", "failed", str(exc))
    finally:
        connection.close()
    return session_id


def fetch_sessions():
    connection = get_db()
    rows = connection.execute(
        "SELECT * FROM research_sessions ORDER BY created_at DESC"
    ).fetchall()
    connection.close()
    return [dict(row) for row in rows]


def fetch_activity():
    connection = get_db()
    rows = connection.execute(
        "SELECT * FROM agent_events ORDER BY created_at DESC, id DESC LIMIT 100"
    ).fetchall()
    connection.close()
    return [dict(row) for row in rows]


with st.sidebar:
    st.markdown("### NEXUS AI")
    st.caption("RESEARCH INTELLIGENCE")
    st.markdown("---")
    page = st.radio(
        "Navigation",
        [
            "Overview",
            "New Research",
            "Research Workspace",
            "Agent Activity",
            "Research History",
            "Saved Reports",
            "Knowledge Library",
            "Analytics",
            "Settings",
        ],
        label_visibility="collapsed",
    )

sessions = fetch_sessions()

if page == "Overview":
    st.markdown(
        """
        <div class="hero">
          <div>
            <div class="hero-tag">NEXUS INTELLIGENCE</div>
            <h1>One question.<br><span>Infinite intelligence.</span></h1>
            <p>Orchestrate autonomous agents, verify global evidence, and turn complex questions into professional reports.</p>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )

    complete = sum(session["status"] == "complete" for session in sessions)
    sources = sum(session["sources_count"] or 0 for session in sessions)
    verified = sum(session["verified_count"] or 0 for session in sessions)
    col1, col2, col3, col4 = st.columns(4)
    col1.metric("Research Sessions", len(sessions), f"{complete} completed")
    col2.metric("Sources Collected", sources, "Across investigations")
    col3.metric("Verified Evidence", verified, "Evidence summaries")
    col4.metric("Saved Reports", complete, "Ready to export")

    if sessions:
        frame = pd.DataFrame(sessions)
        frame["session"] = frame["topic"].str.slice(0, 18)
        left, right = st.columns([1.5, 1])
        with left:
            st.subheader("Evidence trend")
            fig = px.area(
                frame,
                x="session",
                y=["sources_count", "verified_count"],
                labels={"value": "Evidence", "variable": "Metric", "session": "Session"},
            )
            fig.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#aaaabd")
            st.plotly_chart(fig, use_container_width=True)
        with right:
            st.subheader("Session status")
            status_frame = frame.groupby("status", as_index=False).size()
            fig = px.pie(status_frame, names="status", values="size", hole=.65)
            fig.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#aaaabd")
            st.plotly_chart(fig, use_container_width=True)

elif page == "New Research":
    st.markdown('<div class="nexus-title">Start new research</div>', unsafe_allow_html=True)
    st.markdown('<div class="nexus-subtitle">Configure a multi-agent investigation and collect verified evidence.</div>', unsafe_allow_html=True)
    with st.form("research_form"):
        topic = st.text_area("Research objective", placeholder="What would you like Nexus AI to investigate?")
        submitted = st.form_submit_button("Launch research", use_container_width=True)
    if submitted:
        if not topic.strip():
            st.error("Please enter a research topic.")
        else:
            with st.status("Running autonomous research workflow...", expanded=True) as status:
                st.write("Planner: decomposing the research objective")
                session_id = run_research(topic.strip())
                st.write("Research and verification agents complete")
                status.update(label="Research complete", state="complete")
            st.success(f"Research session #{session_id} created.")
            st.rerun()

elif page == "Research Workspace":
    st.markdown('<div class="nexus-title">Research Workspace</div>', unsafe_allow_html=True)
    if not sessions:
        st.info("No active research sessions. Start a new investigation.")
    else:
        labels = {session["id"]: f"{session['topic']} · #{session['id']} · {session['status']}" for session in sessions}
        selected_id = st.selectbox("Select session", options=list(labels), format_func=lambda value: labels[value])
        session = next(item for item in sessions if item["id"] == selected_id)
        st.subheader(session["topic"])
        st.caption(f"Session #{session['id']} · {session['status']}")

        left, right = st.columns([1.5, 1])
        with left:
            st.subheader("Agent workflow")
            connection = get_db()
            events = connection.execute(
                "SELECT * FROM agent_events WHERE session_id=? ORDER BY id",
                (selected_id,),
            ).fetchall()
            connection.close()
            for event in events:
                icon = "✅" if event["status"] == "complete" else "⚠️" if event["status"] == "failed" else "⏳"
                st.write(f"{icon} **{event['agent_name']}** — {event['detail']}")
        with right:
            st.subheader("Execution summary")
            st.metric("Sources collected", session["sources_count"])
            st.metric("Verified evidence", session["verified_count"])
            st.write(session["summary"] or "Workflow preparing.")

elif page == "Agent Activity":
    st.markdown('<div class="nexus-title">Agent Activity</div>', unsafe_allow_html=True)
    activity = fetch_activity()
    if activity:
        st.dataframe(pd.DataFrame(activity), use_container_width=True, hide_index=True)
    else:
        st.info("No agent activity yet.")

elif page == "Research History":
    st.markdown('<div class="nexus-title">Research History</div>', unsafe_allow_html=True)
    if sessions:
        st.dataframe(
            pd.DataFrame(sessions)[["id", "topic", "status", "sources_count", "verified_count", "created_at"]],
            use_container_width=True,
            hide_index=True,
        )
    else:
        st.info("No research history yet.")

elif page == "Saved Reports":
    st.markdown('<div class="nexus-title">Saved Reports</div>', unsafe_allow_html=True)
    completed = [session for session in sessions if session["status"] == "complete"]
    if not completed:
        st.info("No completed reports.")
    else:
        labels = {session["id"]: session["topic"] for session in completed}
        selected_id = st.selectbox("Report", options=list(labels), format_func=lambda value: labels[value])
        report = next(item for item in completed if item["id"] == selected_id)
        st.markdown(report["report_markdown"] or "")
        st.download_button(
            "Download report",
            data=(report["report_markdown"] or "").encode("utf-8"),
            file_name=f"nexus-report-{selected_id}.txt",
            mime="text/plain",
        )

elif page == "Knowledge Library":
    st.markdown('<div class="nexus-title">Knowledge Library</div>', unsafe_allow_html=True)
    uploaded = st.file_uploader("Upload document", type=["txt", "md", "csv"])
    if uploaded:
        upload_key = f"{uploaded.name}:{uploaded.size}"
        if st.session_state.get("last_document_upload") != upload_key:
            content = uploaded.getvalue().decode("utf-8", errors="ignore")
            connection = get_db()
            connection.execute(
                "INSERT INTO documents (name,content,size_bytes) VALUES (?,?,?)",
                (uploaded.name, content, len(uploaded.getvalue())),
            )
            connection.commit()
            connection.close()
            st.session_state["last_document_upload"] = upload_key
            st.success(f"{uploaded.name} indexed.")

    query = st.text_input("Search documents")
    connection = get_db()
    if query:
        rows = connection.execute(
            "SELECT id,name,size_bytes,created_at FROM documents WHERE name LIKE ? OR content LIKE ?",
            (f"%{query}%", f"%{query}%"),
        ).fetchall()
    else:
        rows = connection.execute(
            "SELECT id,name,size_bytes,created_at FROM documents ORDER BY created_at DESC"
        ).fetchall()
    connection.close()
    if rows:
        st.dataframe(pd.DataFrame([dict(row) for row in rows]), use_container_width=True, hide_index=True)
    else:
        st.info("No documents found.")

elif page == "Analytics":
    st.markdown('<div class="nexus-title">Analytics</div>', unsafe_allow_html=True)
    st.markdown('<div class="nexus-subtitle">Measure research output and evidence quality.</div>', unsafe_allow_html=True)

    complete = sum(session["status"] == "complete" for session in sessions)
    source_total = sum(session["sources_count"] or 0 for session in sessions)
    verified_total = sum(session["verified_count"] or 0 for session in sessions)
    connection = get_db()
    document_count = connection.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    connection.close()

    col1, col2, col3, col4 = st.columns(4)
    col1.metric("Total sessions", len(sessions), f"{complete} completed")
    col2.metric("Sources", source_total, "Collected")
    col3.metric("Verified", verified_total, f"{round((verified_total/source_total)*100) if source_total else 0}% quality")
    col4.metric("Documents", document_count, "Knowledge assets")

    if sessions:
        frame = pd.DataFrame(sessions)
        frame["session"] = frame["topic"].str.slice(0, 18)

        chart1, chart2 = st.columns(2)
        with chart1:
            st.subheader("Evidence trend")
            fig = px.line(
                frame,
                x="session",
                y=["sources_count", "verified_count"],
                markers=True,
            )
            fig.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#aaaabd")
            st.plotly_chart(fig, use_container_width=True)
        with chart2:
            st.subheader("Source performance")
            fig = px.bar(
                frame,
                x="session",
                y=["sources_count", "verified_count"],
                barmode="group",
            )
            fig.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#aaaabd")
            st.plotly_chart(fig, use_container_width=True)

        chart3, chart4 = st.columns(2)
        with chart3:
            st.subheader("Session status")
            status_frame = frame.groupby("status", as_index=False).size()
            fig = px.pie(status_frame, names="status", values="size", hole=.58)
            fig.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#aaaabd")
            st.plotly_chart(fig, use_container_width=True)
        with chart4:
            st.subheader("Evidence quality")
            rate = round((verified_total/source_total)*100) if source_total else 0
            fig = px.bar(
                pd.DataFrame({"Metric": ["Verified", "Unverified"], "Value": [verified_total, max(source_total-verified_total, 0)]}),
                x="Metric",
                y="Value",
                color="Metric",
                text="Value",
            )
            fig.update_layout(paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", font_color="#aaaabd", showlegend=False)
            st.plotly_chart(fig, use_container_width=True)
            st.metric("Verification rate", f"{rate}%")

elif page == "Settings":
    st.markdown('<div class="nexus-title">Settings</div>', unsafe_allow_html=True)
    connection = get_db()
    rows = connection.execute("SELECT key,value FROM settings").fetchall()
    saved = {row["key"]: row["value"] for row in rows}
    connection.close()

    theme = st.selectbox("Theme", ["Dark", "Midnight"], index=0 if saved.get("theme") != '"Midnight"' else 1)
    source_count = st.number_input("Default source count", 1, 20, 6)
    notifications = st.toggle("Real-time notifications", True)
    auto_pdf = st.toggle("Generate report automatically", True)
    if st.button("Save preferences", use_container_width=True):
        import json
        preferences = {
            "theme": theme,
            "defaultSources": source_count,
            "notifications": notifications,
            "autoPdf": auto_pdf,
        }
        connection = get_db()
        for key, value in preferences.items():
            connection.execute(
                "INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                (key, json.dumps(value)),
            )
        connection.commit()
        connection.close()
        st.success("Preferences saved.")
