from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import require_roles
from app.database import get_db
from app.models import Role, Setting, User
from app.services.ai_service import analyze_ticket, get_config

router = APIRouter(prefix="/api/admin/settings", tags=["Settings"])
admin_only = require_roles(Role.admin)


class AISettingsIn(BaseModel):
    api_key: str | None = None   # रिकामी = आहे ती key तशीच ठेवा
    model: str | None = None


def _set(db: Session, key: str, value: str):
    row = db.get(Setting, key)
    if row:
        row.value = value
    else:
        db.add(Setting(key=key, value=value))


def _mask(key: str) -> str:
    return f"{key[:7]}...{key[-4:]}" if len(key) > 12 else "••••"


def _view(db: Session) -> dict:
    key, model = get_config(db)
    db_key = db.get(Setting, "llm_api_key")
    if db_key and db_key.value:
        source = "database"
    elif settings.LLM_API_KEY:
        source = "env"
    else:
        source = "none"
    return {"has_key": bool(key), "masked_key": _mask(key) if key else "", "model": model, "source": source}


@router.get("/ai")
def get_ai_settings(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    return _view(db)


@router.put("/ai")
def save_ai_settings(data: AISettingsIn, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    if data.api_key and data.api_key.strip():
        _set(db, "llm_api_key", data.api_key.strip())
    if data.model and data.model.strip():
        _set(db, "llm_model", data.model.strip())
    db.commit()
    return _view(db)


@router.delete("/ai/key")
def remove_key(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    _set(db, "llm_api_key", "")
    db.commit()
    return _view(db)


@router.post("/ai/test")
def test_ai(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    key, model = get_config(db)
    if not key:
        raise HTTPException(400, "API key सेट केलेली नाही")
    try:
        result = analyze_ticket("Payment charged twice", "My card was charged twice for one order.",
                                "Billing", key, model, raise_errors=True)
    except Exception as e:
        raise HTTPException(400, f"AI call अयशस्वी: {e}")
    return {"ok": True, "sample_result": result}