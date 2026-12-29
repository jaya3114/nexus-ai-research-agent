from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.health import router as health_router
from backend.api.research import router as research_router
from backend.config import settings
from backend.database import init_db


app = FastAPI(
    title=settings.app_name,
    description="Multi-agent AI research platform",
    version="1.0.0",
)

init_db()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api/v1", tags=["Health"])
app.include_router(research_router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "message": f"{settings.app_name} API",
        "status": "online",
        "version": "1.0.0",
    }
