from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.database import get_db
from app.models import Activity, Comment, Role, Setting, Ticket, User

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


def _key(user: User) -> str:
    return f"notif_seen:{user.id}"


@router.get("")
def list_notifications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = db.get(Setting, _key(user))
    seen = datetime.fromisoformat(row.value) if row and row.value else None

    comments = select(Comment).options(joinedload(Comment.author), joinedload(Comment.ticket)).where(
        Comment.author_id != user.id)
    activities = select(Activity).options(joinedload(Activity.user), joinedload(Activity.ticket)).where(
        Activity.user_id.is_not(None), Activity.user_id != user.id)

    if user.role == Role.customer:
        ids = select(Ticket.id).where(Ticket.requester_id == user.id)
        comments = comments.where(Comment.ticket_id.in_(ids), Comment.is_internal_note.is_(False))
        activities = activities.where(Activity.ticket_id.in_(ids))
    elif user.role == Role.agent:
        ids = select(Ticket.id).where(Ticket.assignee_id == user.id)
        comments = comments.where(Comment.ticket_id.in_(ids))
        activities = activities.where(Activity.ticket_id.in_(ids))

    items = []
    for c in db.scalars(comments.order_by(Comment.created_at.desc()).limit(50)).all():
        items.append({
            "id": f"c{c.id}", "ticket_id": c.ticket_id, "created_at": c.created_at,
            "text": f"{c.author.full_name} {'added an internal note' if c.is_internal_note else 'replied'} on \"{c.ticket.title}\"",
        })
    for a in db.scalars(activities.order_by(Activity.created_at.desc()).limit(50)).all():
        items.append({
            "id": f"a{a.id}", "ticket_id": a.ticket_id, "created_at": a.created_at,
            "text": f"{a.action} (#{a.ticket_id}, by {a.user.full_name})",
        })

    items.sort(key=lambda i: i["created_at"], reverse=True)
    items = items[:50]
    return [{**i, "created_at": i["created_at"].isoformat(),
             "unread": seen is None or i["created_at"] > seen} for i in items]


@router.post("/read")
def mark_read(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    now = datetime.utcnow().isoformat()
    row = db.get(Setting, _key(user))
    if row:
        row.value = now
    else:
        db.add(Setting(key=_key(user), value=now))
    db.commit()
    return {"ok": True}