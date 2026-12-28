from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user, require_roles
from app.database import get_db
from app.models import Article, Role, User

router = APIRouter(prefix="/api/articles", tags=["Knowledge Base"])
admin_only = require_roles(Role.admin)


class ArticleIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    category: str = "Other"
    content: str = Field(min_length=10)


def _out(a: Article) -> dict:
    return {
        "id": a.id, "title": a.title, "category": a.category, "content": a.content,
        "author": a.author.full_name if a.author else "",
        "updated_at": a.updated_at.isoformat(),
    }


@router.get("")
def list_articles(q: str | None = None, category: str | None = None,
                  db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    stmt = select(Article).options(joinedload(Article.author))
    if category:
        stmt = stmt.where(Article.category == category)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Article.title.ilike(like), Article.content.ilike(like)))
    rows = db.scalars(stmt.order_by(Article.updated_at.desc())).all()
    return [_out(a) for a in rows]


@router.post("", status_code=201)
def create_article(data: ArticleIn, db: Session = Depends(get_db), admin: User = Depends(admin_only)):
    a = Article(title=data.title, category=data.category, content=data.content, author_id=admin.id)
    db.add(a)
    db.commit()
    db.refresh(a)
    return _out(a)


@router.put("/{article_id}")
def update_article(article_id: int, data: ArticleIn, db: Session = Depends(get_db),
                   _: User = Depends(admin_only)):
    a = db.get(Article, article_id)
    if not a:
        raise HTTPException(404, "Article not found")
    a.title, a.category, a.content = data.title, data.category, data.content
    db.commit()
    db.refresh(a)
    return _out(a)


@router.delete("/{article_id}", status_code=204)
def delete_article(article_id: int, db: Session = Depends(get_db), _: User = Depends(admin_only)):
    a = db.get(Article, article_id)
    if not a:
        raise HTTPException(404, "Article not found")
    db.delete(a)
    db.commit()