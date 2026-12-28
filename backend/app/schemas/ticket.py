from datetime import datetime
from pydantic import BaseModel, Field
from app.models.ticket import Status, Priority


class ORM(BaseModel):
    model_config = {"from_attributes": True}


class UserBrief(ORM):
    id: int
    full_name: str
    email: str


class AttachmentOut(ORM):
    id: int
    file_name: str
    content_type: str | None
    size: int


class CommentOut(ORM):
    id: int
    message: str
    is_internal_note: bool
    created_at: datetime
    author: UserBrief


class ActivityOut(ORM):
    id: int
    action: str
    created_at: datetime
    user: UserBrief | None


class TicketOut(ORM):
    id: int
    title: str
    description: str
    category: str
    status: Status
    priority: Priority
    ai_summary: str | None
    ai_category: str | None
    ai_confidence: float | None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None
    requester: UserBrief
    assignee: UserBrief | None
    attachments: list[AttachmentOut]


class TicketDetailOut(TicketOut):
    comments: list[CommentOut]
    activities: list[ActivityOut]


class TicketListOut(BaseModel):
    items: list[TicketOut]
    total: int
    page: int
    size: int


class CommentIn(BaseModel):
    message: str = Field(min_length=1, max_length=5000)
    is_internal_note: bool = False


class StatusIn(BaseModel):
    status: Status


class AssignIn(BaseModel):
    assignee_id: int