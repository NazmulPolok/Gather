from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.rate_limit import report_limit
from app.db.session import get_db
from app.models.message import Message
from app.models.post import PostComment
from app.models.report import ContentReport
from app.models.user import User
from app.schemas.report import ReportCreate, ReportResponse
from app.services.permissions import active_membership
from app.services.visibility import get_visible_post_or_404

router = APIRouter(prefix="/api/reports", tags=["reports"])

RECORDED = "Thank you. Your report was recorded for review. Nothing is removed automatically."


def _resolve_target(db: Session, payload: ReportCreate, reporter: User) -> tuple[int | None, int | None]:
    """Checks that the reporter may see the target and returns (target_user_id, group_id)."""
    if payload.target_type == "message":
        message = db.get(Message, payload.target_id)
        if message is None:
            raise HTTPException(status_code=404, detail="Message not found")
        active_membership(db, message.group_id, reporter.id)
        if message.sender_id == reporter.id:
            raise HTTPException(status_code=400, detail="You cannot report your own content")
        # Anonymous senders stay anonymous: the report keeps the id for moderators, never for other members.
        return message.sender_id, message.group_id

    if payload.target_type == "comment":
        comment = db.get(PostComment, payload.target_id)
        if comment is None:
            raise HTTPException(status_code=404, detail="Comment not found")
        get_visible_post_or_404(db, comment.post_id, reporter.id, detail="Comment not found")
        if comment.author_id == reporter.id:
            raise HTTPException(status_code=400, detail="You cannot report your own content")
        return comment.author_id, None

    target = db.get(User, payload.target_id)
    if target is None or target.username.startswith("deleted_"):
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == reporter.id:
        raise HTTPException(status_code=400, detail="You cannot report your own content")
    return target.id, None


@router.post("", response_model=ReportResponse, dependencies=[Depends(report_limit)])
def create_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ReportResponse:
    """Record a report about a message, a comment or an account the caller can see."""
    target_user_id, group_id = _resolve_target(db, payload, user)

    existing = db.scalar(
        select(ContentReport.id).where(
            ContentReport.reporter_id == user.id,
            ContentReport.target_type == payload.target_type,
            ContentReport.target_id == payload.target_id,
        )
    )
    if existing is None:
        db.add(
            ContentReport(
                reporter_id=user.id,
                target_type=payload.target_type,
                target_id=payload.target_id,
                target_user_id=target_user_id,
                group_id=group_id,
                reason=payload.reason,
                details=payload.details,
            )
        )
        try:
            db.commit()
        except IntegrityError:  # a concurrent duplicate: already recorded
            db.rollback()
    return ReportResponse(status="reported", message=RECORDED)
