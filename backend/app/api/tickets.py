import os
import shutil
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from fastapi import (APIRouter, BackgroundTasks, Depends, File, Form, HTTPException,
                     Query, UploadFile)
from fastapi.responses import FileResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.config import settings
from app.core.constants import ALLOWED_EXT, CATEGORIES, MAX_FILES_PER_TICKET
from app.core.deps import get_current_user, require_roles
from app.database import get_db
from app.models import Activity, Attachment, Comment, Priority, Role, Status, Ticket, User
from app.schemas.ticket import (AssignIn, CommentIn, CommentOut, StatusIn,
                                TicketDetailOut, TicketListOut, TicketOut)

from app.services.ai_service import run_ai_analysis, suggest_reply, get_config

router = APIRouter(prefix="/api/tickets", tags=["Tickets"])

STAFF = (Role.agent, Role.admin)

STAFF_FLOW = {
    Status.open: {Status.in_progress},
    Status.in_progress: {Status.open, Status.resolved},
    Status.resolved: {Status.in_progress, Status.closed},
    Status.closed: {Status.in_progress},
}
CUSTOMER_FLOW = {Status.resolved: {Status.closed, Status.open}}


def get_ticket_or_404(db: Session, ticket_id: int, user: User) -> Ticket:
    ticket = db.get(Ticket, ticket_id)
    if not ticket or (user.role == Role.customer and ticket.requester_id != user.id):
        raise HTTPException(404, "Ticket not found")
    return ticket


def log(db: Session, ticket_id: int, user_id: int | None, action: str):
    db.add(Activity(ticket_id=ticket_id, user_id=user_id, action=action))


def save_upload(file: UploadFile) -> tuple[str, int]:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(400, f"File type '{ext}' is not allowed. Allowed: {', '.join(sorted(ALLOWED_EXT))}")
    file.file.seek(0, os.SEEK_END)
    size = file.file.tell()
    file.file.seek(0)
    if size > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(413, f"File is larger than {settings.MAX_UPLOAD_MB}MB")
    stored = f"{uuid4().hex}{ext}"
    with (Path(settings.UPLOAD_DIR) / stored).open("wb") as out:
        shutil.copyfileobj(file.file, out)
    return stored, size


@router.get("/categories")
def categories():
    return CATEGORIES


@router.post("", response_model=TicketOut, status_code=201)
def create_ticket(
    background: BackgroundTasks,
    title: str = Form(..., min_length=3, max_length=200),
    description: str = Form(..., min_length=10),
    category: str = Form("Other"),
    files: list[UploadFile] = File(default=[]),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    files = [f for f in files if f.filename]
    if len(files) > MAX_FILES_PER_TICKET:
        raise HTTPException(400, f"Maximum {MAX_FILES_PER_TICKET} files allowed")
    if category not in CATEGORIES:
        category = "Other"

    ticket = Ticket(title=title, description=description, category=category, requester_id=user.id)
    db.add(ticket)
    db.flush()

    for f in files:
        stored, size = save_upload(f)
        db.add(Attachment(ticket_id=ticket.id, file_name=f.filename, stored_name=stored,
                          content_type=f.content_type, size=size))
    log(db, ticket.id, user.id, "Ticket created")
    db.commit()
    db.refresh(ticket)

    background.add_task(run_ai_analysis, ticket.id)
    return ticket


@router.get("", response_model=TicketListOut)
def list_tickets(
    status_filter: Status | None = Query(None, alias="status"),
    priority: Priority | None = None,
    category: str | None = None,
    q: str | None = None,
    assigned_to_me: bool = False,
    unassigned: bool = False,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Ticket)
    if user.role == Role.customer:
        stmt = stmt.where(Ticket.requester_id == user.id)
    if status_filter:
        stmt = stmt.where(Ticket.status == status_filter)
    if priority:
        stmt = stmt.where(Ticket.priority == priority)
    if category:
        stmt = stmt.where(Ticket.category == category)
    if assigned_to_me:
        stmt = stmt.where(Ticket.assignee_id == user.id)
    if unassigned:
        stmt = stmt.where(Ticket.assignee_id.is_(None))
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Ticket.title.ilike(like), Ticket.description.ilike(like)))

    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    items = db.scalars(
        stmt.options(joinedload(Ticket.requester), joinedload(Ticket.assignee),
                     selectinload(Ticket.attachments))
        .order_by(Ticket.created_at.desc())
        .offset((page - 1) * size).limit(size)
    ).all()
    return TicketListOut(items=items, total=total, page=page, size=size)


@router.get("/attachments/{attachment_id}")
def download_attachment(attachment_id: int, db: Session = Depends(get_db),
                        user: User = Depends(get_current_user)):
    att = db.get(Attachment, attachment_id)
    if not att:
        raise HTTPException(404, "File not found")
    get_ticket_or_404(db, att.ticket_id, user)
    path = Path(settings.UPLOAD_DIR) / att.stored_name
    if not path.exists():
        raise HTTPException(404, "File missing on server")
    return FileResponse(path, filename=att.file_name, media_type=att.content_type)


@router.get("/{ticket_id}", response_model=TicketDetailOut)
def get_ticket(ticket_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ticket = get_ticket_or_404(db, ticket_id, user)
    detail = TicketDetailOut.model_validate(ticket)
    if user.role == Role.customer:
        detail.comments = [c for c in detail.comments if not c.is_internal_note]
    return detail


@router.post("/{ticket_id}/accept", response_model=TicketOut)
def accept_ticket(ticket_id: int, db: Session = Depends(get_db),
                  user: User = Depends(require_roles(*STAFF))):
    ticket = get_ticket_or_404(db, ticket_id, user)
    if ticket.assignee_id and ticket.assignee_id != user.id:
        raise HTTPException(409, "Ticket is already assigned to another agent")
    ticket.assignee_id = user.id
    if ticket.status == Status.open:
        ticket.status = Status.in_progress
    log(db, ticket.id, user.id, f"Accepted by {user.full_name}")
    db.commit()
    db.refresh(ticket)
    return ticket


@router.patch("/{ticket_id}/status", response_model=TicketOut)
def update_status(ticket_id: int, data: StatusIn, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    ticket = get_ticket_or_404(db, ticket_id, user)
    flow = CUSTOMER_FLOW if user.role == Role.customer else STAFF_FLOW
    if data.status not in flow.get(ticket.status, set()):
        raise HTTPException(400, f"Changing status from {ticket.status.value} to {data.status.value} is not allowed")

    old = ticket.status
    ticket.status = data.status
    if data.status == Status.resolved:
        ticket.resolved_at = datetime.utcnow()
    elif data.status in (Status.open, Status.in_progress):
        ticket.resolved_at = None
    if user.role != Role.customer and not ticket.assignee_id and data.status == Status.in_progress:
        ticket.assignee_id = user.id
    log(db, ticket.id, user.id, f"Status changed: {old.value} → {data.status.value}")
    db.commit()
    db.refresh(ticket)
    return ticket


@router.patch("/{ticket_id}/assign", response_model=TicketOut)
def assign_ticket(ticket_id: int, data: AssignIn, db: Session = Depends(get_db),
                  user: User = Depends(require_roles(Role.admin))):
    ticket = get_ticket_or_404(db, ticket_id, user)
    agent = db.get(User, data.assignee_id)
    if not agent or agent.role not in STAFF:
        raise HTTPException(400, "Invalid agent")
    ticket.assignee_id = agent.id
    log(db, ticket.id, user.id, f"Assigned to {agent.full_name}")
    db.commit()
    db.refresh(ticket)
    return ticket


@router.post("/{ticket_id}/comments", response_model=CommentOut, status_code=201)
def add_comment(ticket_id: int, data: CommentIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    ticket = get_ticket_or_404(db, ticket_id, user)
    if ticket.status == Status.closed:
        raise HTTPException(400, "Ticket is closed")
    if data.is_internal_note and user.role == Role.customer:
        raise HTTPException(403, "Customers cannot write internal notes")
    comment = Comment(ticket_id=ticket.id, author_id=user.id, message=data.message,
                      is_internal_note=data.is_internal_note)
    db.add(comment)
    ticket.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(comment)
    return comment  
@router.post("/{ticket_id}/suggest-reply")
def suggest_reply_endpoint(ticket_id: int, db: Session = Depends(get_db),
                           user: User = Depends(require_roles(*STAFF))):
    ticket = get_ticket_or_404(db, ticket_id, user)
    key, model = get_config(db)
    public = [(c.author.full_name, c.message) for c in ticket.comments if not c.is_internal_note]
    return suggest_reply(ticket.title, ticket.description, ticket.category, public, key, model)