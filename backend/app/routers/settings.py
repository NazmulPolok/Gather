from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.security import create_access_token
from app.db.session import get_db
from app.models.post import Post, PostComment, PostReaction
from app.models.settings import UserSettings
from app.models.user import User
from app.schemas.auth import TokenResponse
from app.schemas.settings import (
    UserSessionResponse,
    UserSettingsResponse,
    UserSettingsUpdate,
)

router = APIRouter()


@router.get("/settings", response_model=UserSettingsResponse)
def get_user_settings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = db.scalar(select(UserSettings).where(UserSettings.user_id == current_user.id))
    if not settings:
        settings = UserSettings(
            user_id=current_user.id,
            who_can_see_posts="public",
            who_can_comment="public",
            who_can_tag="everyone",
            who_can_send_friend_requests="everyone",
            who_can_see_friends_list="public",
            post_notifications_enabled=True,
            sound_enabled=True,
            language="en",
            font_size="standard",
        )
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


@router.patch("/settings", response_model=UserSettingsResponse)
def update_user_settings(
    payload: UserSettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = db.scalar(select(UserSettings).where(UserSettings.user_id == current_user.id))
    if not settings:
        settings = UserSettings(user_id=current_user.id)
        db.add(settings)

    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(settings, field, val)
    settings.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(settings)
    return settings


def _describe_user_agent(user_agent: str) -> tuple[str, str]:
    """Rough, honest device/browser labels from the User-Agent header."""
    ua = user_agent.lower()
    if "iphone" in ua:
        device = "iPhone"
    elif "ipad" in ua:
        device = "iPad"
    elif "android" in ua:
        device = "Android device"
    elif "windows" in ua:
        device = "Windows PC"
    elif "mac os" in ua or "macintosh" in ua:
        device = "Mac"
    elif "linux" in ua:
        device = "Linux PC"
    else:
        device = "Unknown device"
    if "edg/" in ua:
        browser = "Microsoft Edge"
    elif "chrome/" in ua and "chromium" not in ua:
        browser = "Chrome"
    elif "firefox/" in ua:
        browser = "Firefox"
    elif "safari/" in ua:
        browser = "Safari"
    else:
        browser = "Unknown browser"
    return device, browser


@router.get("/sessions", response_model=list[UserSessionResponse])
def get_user_sessions(
    request: Request,
    current_user: User = Depends(get_current_user),
):
    """Only the device making this request.

    Logins are stateless JWTs and are not recorded server-side yet, so other devices cannot be
    listed or signed out. Previously this endpoint seeded invented sessions (e.g. an iPhone in Dhaka).
    """
    now = datetime.now(timezone.utc)
    device, browser = _describe_user_agent(request.headers.get("user-agent", ""))
    return [
        UserSessionResponse(
            id="current",
            device=device,
            browser=browser,
            ip_address=request.client.host if request.client else None,
            location=None,
            is_current=True,
            last_active_at=now,
            created_at=now,
        )
    ]


_SESSION_TRACKING_UNAVAILABLE = (
    "Signing out a single device is not available yet: individual sessions are not tracked. "
    "Use \"Sign out of all other devices\" instead."
)


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def terminate_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
):
    raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail=_SESSION_TRACKING_UNAVAILABLE)


@router.post("/sessions/logout-others", response_model=TokenResponse)
def logout_other_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Revoke every token for this account, then issue a new one so this device stays signed in."""
    current_user.token_version += 1
    db.commit()
    db.refresh(current_user)
    return TokenResponse(
        access_token=create_access_token(current_user.id, current_user.token_version),
        user=current_user,
    )


@router.get("/activity-log")
def get_activity_log(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Retrieve user's posts, reactions, and comments
    recent_posts = db.scalars(
        select(Post)
        .where(Post.author_id == current_user.id)
        .order_by(desc(Post.created_at))
        .limit(10)
    ).all()

    recent_comments = db.scalars(
        select(PostComment)
        .where(PostComment.author_id == current_user.id)
        .order_by(desc(PostComment.created_at))
        .limit(10)
    ).all()

    recent_reactions = db.scalars(
        select(PostReaction)
        .where(PostReaction.user_id == current_user.id)
        .order_by(desc(PostReaction.created_at))
        .limit(10)
    ).all()

    items = []
    for p in recent_posts:
        items.append({
            "id": f"post_{p.id}",
            "type": "post",
            "action": f"Published post: \"{p.title[:40]}\"",
            "timestamp": p.created_at.isoformat(),
            "target_id": p.id,
        })
    for c in recent_comments:
        items.append({
            "id": f"comment_{c.id}",
            "type": "comment",
            "action": f"Commented: \"{c.content[:40]}\"",
            "timestamp": c.created_at.isoformat(),
            "target_id": c.post_id,
        })
    for r in recent_reactions:
        items.append({
            "id": f"reaction_{r.id}",
            "type": "reaction",
            "action": f"Reacted with {r.reaction_type} on a post",
            "timestamp": r.created_at.isoformat(),
            "target_id": r.post_id,
        })

    items.sort(key=lambda x: x["timestamp"], reverse=True)
    return {"activities": items[:25]}
