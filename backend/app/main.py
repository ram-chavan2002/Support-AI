from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database import Base, engine
from app import models  # noqa
from app.api import auth, tickets, admin, articles, notifications, profile
from app.api import settings as settings_api

Path(settings.UPLOAD_DIR).mkdir(exist_ok=True)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Support AI API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(tickets.router)
app.include_router(admin.router)
app.include_router(settings_api.router)
app.include_router(articles.router)
app.include_router(notifications.router)
app.include_router(profile.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}