
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.health import router as health_router
from backend.database import init_db
from backend.api.research import router as research_router


app = FastAPI(
    title="Autonomous AI Research Agent",
    description="Multi-agent AI research platform",
    version="1.0.0"
)

init_db()


# Allow React frontend to communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routes
app.include_router(
    health_router,
    prefix="/api/v1",
    tags=["Health"]
)
app.include_router(research_router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "message": "Autonomous AI Research Agent API",
        "status": "online",
        "version": "1.0.0"
    }
