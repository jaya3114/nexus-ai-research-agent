# Nexus AI Research Agent

Autonomous AI research platform with a **FastAPI** backend and a **React + Vite** frontend.

## Project Structure

```text
.
├── backend/
│   ├── __init__.py
│   ├── main.py          # FastAPI app, CORS, routes
│   ├── config.py        # Environment-based settings
│   ├── database.py      # SQLite schema & connection
│   └── api/
│       ├── __init__.py
│       ├── health.py    # Health check endpoint
│       └── research.py  # Research, activity, analytics, documents, settings, PDF export
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── .env.example
│   ├── public/
│   │   └── favicon.svg
│   └── src/
│       ├── main.jsx
│       ├── index.css
│       ├── App.jsx
│       ├── App.css
│       └── services/
│           └── api.js
├── .env.example
└── requirements.txt
```

## Local Development

### 1. Backend (FastAPI)

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8001
```

### 2. Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

## Environment Variables for Domain Deployment

### Backend (`.env` or host environment)

| Variable | Description | Default |
| --- | --- | --- |
| `APP_NAME` | FastAPI application title | `Autonomous AI Research Agent` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000` |
| `DATABASE_PATH` | Optional path to the SQLite database file | `backend/nexus.db` |
| `OPENAI_API_KEY` | OpenAI API key (for future LLM integration) | — |
| `TAVILY_API_KEY` | Tavily API key (for future web search integration) | — |

### Frontend (`frontend/.env` or build environment)

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Deployed FastAPI backend base URL | `http://127.0.0.1:8001` |

## Production Build

```bash
# Frontend static build (output: frontend/dist)
cd frontend && npm run build

# Backend server
uvicorn backend.main:app --host 0.0.0.0 --port $PORT
```
