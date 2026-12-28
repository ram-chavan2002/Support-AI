from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import case, func, select, text
from sqlalchemy.orm import Session

from app.core.deps import require_roles
from app.database import get_db
from app.models import Priority, Role, Status, Ticket, User
from app.schemas.auth import UserOut

router = APIRouter(prefix="/api/admin", tags=["Admin"])
admin_only = require_roles(Role.admin)

# # MySQL साठी: resolve होण्यास लागलेले तास
# RESOLUTION_HOURS = func.timestampdiff(text_sql := __import__("sqlalchemy").text("SECOND"),
#                                       Ticket.created_at, Ticket.resolved_at) / 3600.0
RESOLUTION_HOURS = func.timestampdiff(text("SECOND"), Ticket.created_at, Ticket.resolved_at) / 3600.0


class RoleIn(BaseModel):
    role: Role


@router.get("/stats")
def stats(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    total = db.scalar(select(func.count(Ticket.id))) or 0

    by_status = {s.value: 0 for s in Status}
    for st, count in db.execute(select(Ticket.status, func.count()).group_by(Ticket.status)):
        by_status[st.value] = count

    by_priority = {p.value: 0 for p in Priority}
    for pr, count in db.execute(select(Ticket.priority, func.count()).group_by(Ticket.priority)):
        by_priority[pr.value] = count

    by_category = {c: n for c, n in db.execute(
        select(Ticket.category, func.count()).group_by(Ticket.category))}

    avg_hours = db.scalar(select(func.avg(RESOLUTION_HOURS)).where(Ticket.resolved_at.is_not(None)))
    unassigned = db.scalar(select(func.count(Ticket.id)).where(
        Ticket.assignee_id.is_(None), Ticket.status == Status.open))

    rows = db.execute(
        select(
            User.id, User.full_name,
            func.sum(case((Ticket.status == Status.in_progress, 1), else_=0)).label("in_progress"),
            func.sum(case((Ticket.status.in_([Status.resolved, Status.closed]), 1), else_=0)).label("resolved"),
            func.avg(RESOLUTION_HOURS).label("avg_hours"),
        )
        .select_from(User)
        .outerjoin(Ticket, Ticket.assignee_id == User.id)
        .where(User.role.in_([Role.agent, Role.admin]))
        .group_by(User.id, User.full_name)
        .order_by(User.full_name)
    ).all()
    agents = [{"id": r.id, "name": r.full_name,
               "in_progress": int(r.in_progress or 0),
               "resolved": int(r.resolved or 0),
               "avg_resolution_hours": round(float(r.avg_hours), 2) if r.avg_hours else None}
              for r in rows]

    today = datetime.utcnow().date()
    start = datetime.combine(today - timedelta(days=6), datetime.min.time())
    created = {str(d): n for d, n in db.execute(
        select(func.date(Ticket.created_at), func.count())
        .where(Ticket.created_at >= start).group_by(func.date(Ticket.created_at))).all()}
    resolved = {str(d): n for d, n in db.execute(
        select(func.date(Ticket.resolved_at), func.count())
        .where(Ticket.resolved_at >= start).group_by(func.date(Ticket.resolved_at))).all()}
    last_7_days = []
    for i in range(6, -1, -1):
        d = (today - timedelta(days=i)).isoformat()
        last_7_days.append({"date": d, "created": created.get(d, 0), "resolved": resolved.get(d, 0)})

    return {
        "total": total,
        "pending": by_status["open"] + by_status["in_progress"],
        "unassigned_open": unassigned,
        "by_status": by_status,
        "by_priority": by_priority,
        "by_category": by_category,
        "avg_resolution_hours": round(float(avg_hours), 2) if avg_hours else None,
        "agents": agents,
        "last_7_days": last_7_days,
    }


@router.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    return db.scalars(select(User).order_by(User.id)).all()


@router.patch("/users/{user_id}/role", response_model=UserOut)
def change_role(user_id: int, data: RoleIn, db: Session = Depends(get_db),
                admin: User = Depends(admin_only)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    if user.id == admin.id:
        raise HTTPException(400, "You cannot change your own role")
    user.role = data.role
    db.commit()
    db.refresh(user)
    return user
@router.get("/agents")
def list_agents(db: Session = Depends(get_db), _: User = Depends(admin_only)):
    rows = db.scalars(
        select(User).where(User.role.in_([Role.agent, Role.admin]), User.is_active.is_(True))
        .order_by(User.full_name)
    ).all()
    return [{"id": u.id, "full_name": u.full_name, "role": u.role.value} for u in rows]