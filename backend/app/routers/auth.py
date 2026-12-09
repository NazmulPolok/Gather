from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import formataddr
import hashlib
import hmac
import secrets
import smtplib
import ssl
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.storage import UPLOAD_ROOT, save_upload
from fastapi.security import HTTPAuthorizationCredentials
from app.core.dependencies import bearer_scheme, get_current_user
from app.core.rate_limit import login_limit, otp_limit, refresh_limit, signup_limit
from app.core.media import MAX_IMAGE_SIZE, read_upload_limited_sync, safe_delete_upload_file, validate_image_file
from app.core.security import create_access_token, hash_password, session_started_at, verify_password
from app.db.session import get_db
from app.models.community import CommunityMember
from app.models.friendship import Friendship
from app.models.password_reset_otp import PasswordResetOTP
from app.models.post import Post, PostReaction
from app.models.user import User
from app.schemas.auth import (
    DeleteAccountRequest,
    ForgotPasswordRequestOTP,
    ForgotPasswordVerifyOTP,
    LoginRequest,
    ProfileUpdate,
    PublicUserResponse,
    SignupRequest,
    TokenResponse,
    UserProfileResponse,
    UserResponse,
)

router = APIRouter()

UPLOAD_DIR = UPLOAD_ROOT
AVATARS_DIR = UPLOAD_DIR / "avatars"
AVATARS_DIR.mkdir(parents=True, exist_ok=True)


def _find_user_by_identifier(db: Session, identifier: str) -> User | None:
    return db.scalar(
        select(User).where(
            or_(
                func.lower(User.email) == identifier,
                func.lower(User.username) == identifier,
            )
        )
    )


def _otp_digest(email: str, otp: str) -> str:
    message = f"{email}:{otp}".encode()
    return hmac.new(settings.jwt_secret_key.encode(), message, hashlib.sha256).hexdigest()


def _send_password_reset_email(email: str, otp: str) -> None:
    if not settings.smtp_host or not settings.smtp_from:
        raise HTTPException(status_code=503, detail="Password reset email is not configured.")
    if bool(settings.smtp_user) != bool(settings.smtp_password):
        raise HTTPException(status_code=503, detail="Password reset email is not configured.")

    message = EmailMessage()
    message["Subject"] = "Your Gather password reset code"
    message["From"] = formataddr((settings.smtp_from_name, settings.smtp_from))
    message["To"] = email
    message.set_content(
        f"Hi,\n\n"
        f"Your Gather password reset code is:\n\n"
        f"  {otp}\n\n"
        "This code expires in 10 minutes.\n"
        "If you did not request this, you can safely ignore this email.\n\n"
        "— The Gather team"
    )

    try:
        use_tls = settings.smtp_tls or (settings.smtp_port == 587)
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
            if use_tls and smtp.has_extn("STARTTLS"):
                smtp.starttls(context=ssl.create_default_context())
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to send the verification email. Please try again later.",
        ) from exc


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, dependencies=[Depends(signup_limit)])
def signup(payload: SignupRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email = str(payload.email).strip().lower()
    user = User(
        email=email,
        first_name=payload.first_name,
        last_name=payload.last_name,
        username=payload.username,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="That email address or username is already in use") from exc
    db.refresh(user)
    return TokenResponse(access_token=create_access_token(user.id, user.token_version), user=user)


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(login_limit)])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email = str(payload.email).strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return TokenResponse(access_token=create_access_token(user.id, user.token_version), user=user)


@router.post("/forgot-password/request-otp", dependencies=[Depends(otp_limit)])
def request_password_reset_otp(payload: ForgotPasswordRequestOTP, db: Session = Depends(get_db)) -> dict[str, str]:
    if not settings.smtp_host or not settings.smtp_from:
        raise HTTPException(status_code=503, detail="Password reset email is not configured.")
    if bool(settings.smtp_user) != bool(settings.smtp_password):
        raise HTTPException(status_code=503, detail="Password reset email is not configured.")

    identifier = payload.email
    user = _find_user_by_identifier(db, identifier)
    response = {
        "status": "ok",
        "message": "If an account matches, a verification code will be emailed shortly.",
    }
    if user is None:
        return response

    now = datetime.now(timezone.utc)
    latest_otp = db.scalar(
        select(PasswordResetOTP)
        .where(PasswordResetOTP.email == user.email)
        .order_by(PasswordResetOTP.created_at.desc())
        .limit(1)
    )
    if latest_otp is not None and latest_otp.created_at is not None:
        created_at = latest_otp.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        if now - created_at < timedelta(seconds=60):
            return response

    existing = db.scalars(
        select(PasswordResetOTP).where(
            PasswordResetOTP.email == user.email,
            PasswordResetOTP.is_used.is_(False),
        )
    ).all()
    for item in existing:
        item.is_used = True

    otp_code = f"{secrets.randbelow(1_000_000):06d}"

    otp_record = PasswordResetOTP(
        email=user.email,
        otp_hash=_otp_digest(user.email, otp_code),
        expires_at=now + timedelta(minutes=10),
        is_used=False,
    )
    db.add(otp_record)
    try:
        db.flush()
        _send_password_reset_email(user.email, otp_code)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return response


@router.post("/forgot-password/verify-otp", response_model=TokenResponse, dependencies=[Depends(otp_limit)])
def verify_password_reset_otp(payload: ForgotPasswordVerifyOTP, db: Session = Depends(get_db)) -> TokenResponse:
    identifier = payload.email
    user = _find_user_by_identifier(db, identifier)
    if user is None:
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")

    now = datetime.now(timezone.utc)
    otp_record = db.scalar(
        select(PasswordResetOTP)
        .where(
            PasswordResetOTP.email == user.email,
            PasswordResetOTP.is_used.is_(False),
        )
        .order_by(PasswordResetOTP.created_at.desc())
        .with_for_update()
    )

    expires_at = otp_record.expires_at if otp_record is not None else None
    if expires_at is not None and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if otp_record is None or expires_at is None or expires_at < now or otp_record.attempts >= 5:
        if otp_record is not None and not otp_record.is_used:
            otp_record.is_used = True
            db.commit()
        raise HTTPException(status_code=400, detail="Invalid or expired verification code.")

    if not hmac.compare_digest(otp_record.otp_hash, _otp_digest(user.email, payload.otp)):
        otp_record.attempts += 1
        if otp_record.attempts >= 5:
            otp_record.is_used = True
        db.commit()
        raise HTTPException(status_code=400, detail="Invalid verification code. Please check and try again.")

    otp_record.is_used = True
    user.password_hash = hash_password(payload.new_password)
    # Revoke every token issued with the old password (stolen or still open on other devices).
    user.token_version += 1
    db.commit()
    db.refresh(user)

    return TokenResponse(access_token=create_access_token(user.id, user.token_version), user=user)


@router.post("/refresh", response_model=TokenResponse, dependencies=[Depends(refresh_limit)])
def refresh_token(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    user: User = Depends(get_current_user),
) -> TokenResponse:
    """Swap a still-valid token for a fresh one so an active session does not expire every few minutes.

    Revoked (token_version bumped) or expired tokens are rejected by ``get_current_user``. The original
    sign-in time is carried over, and the session ends ``session_max_days`` after it.
    """
    started = session_started_at(credentials.credentials) if credentials else None
    if started is None or datetime.now(timezone.utc) - started > timedelta(days=settings.session_max_days):
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return TokenResponse(access_token=create_access_token(user.id, user.token_version, auth_time=started), user=user)


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.delete("/me", dependencies=[Depends(login_limit)])
def delete_my_account(
    payload: DeleteAccountRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Permanently delete the signed-in account after re-entering the password (see services/account.py)."""
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=403, detail="Incorrect password")
    from app.services.account import delete_account

    old_avatar = delete_account(db, user)
    safe_delete_upload_file(AVATARS_DIR, old_avatar, "/uploads/avatars/")
    return {"status": "deleted"}


@router.post("/avatar", response_model=UserResponse)
def upload_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> User:
    contents = read_upload_limited_sync(file, MAX_IMAGE_SIZE)
    ext = validate_image_file(contents, file.content_type or "")
    filename = f"{secrets.token_hex(16)}{ext}"
    dest = AVATARS_DIR / filename
    save_upload(dest, contents)

    # Clean up old uploaded avatar if it was a custom upload
    safe_delete_upload_file(AVATARS_DIR, user.avatar_url, "/uploads/avatars/")

    user.avatar_url = f"/uploads/avatars/{filename}"
    db.commit()
    db.refresh(user)
    return user


@router.delete("/avatar", response_model=UserResponse)
def delete_avatar(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> User:
    safe_delete_upload_file(AVATARS_DIR, user.avatar_url, "/uploads/avatars/")
    user.avatar_url = None
    db.commit()
    db.refresh(user)
    return user


@router.patch("/profile", response_model=UserResponse)
def update_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> User:
    fields_set = payload.model_fields_set
    if "nickname" in fields_set:
        clean_nick = payload.nickname.strip() if payload.nickname and payload.nickname.strip() else None
        user.nickname = clean_nick
    if "avatar_url" in fields_set:
        # Switching to a preset (or none) frees the previously uploaded avatar file.
        safe_delete_upload_file(AVATARS_DIR, user.avatar_url, "/uploads/avatars/")
        user.avatar_url = payload.avatar_url or None
    user.last_seen_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    return user


@router.get("/users/{username}/profile", response_model=UserProfileResponse)
def get_user_profile(
    username: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserProfileResponse:
    target_user = db.scalar(select(User).where(func.lower(User.username) == username.lower()))
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    post_count = db.scalar(select(func.count(Post.id)).where(Post.author_id == target_user.id)) or 0
    total_upvotes = db.scalar(
        select(func.count(PostReaction.id)).join(Post, PostReaction.post_id == Post.id).where(Post.author_id == target_user.id)
    ) or 0
    community_count = db.scalar(
        select(func.count(CommunityMember.id)).where(CommunityMember.user_id == target_user.id)
    ) or 0

    return UserProfileResponse(
        id=target_user.id,
        username=target_user.username,
        first_name=target_user.first_name,
        last_name=target_user.last_name,
        nickname=target_user.nickname,
        avatar_url=target_user.avatar_url,
        created_at=target_user.created_at,
        post_count=post_count,
        total_upvotes=total_upvotes,
        community_count=community_count,
    )


@router.get("/recommendations", response_model=list[PublicUserResponse])
def get_user_recommendations(
    limit: int = 6,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[PublicUserResponse]:
    # 1. Fetch direct accepted friends of current_user
    direct_friendships = db.scalars(
        select(Friendship).where(
            or_(
                Friendship.requester_id == current_user.id,
                Friendship.addressee_id == current_user.id,
            ),
            Friendship.status == "accepted",
        )
    ).all()

    direct_friend_ids: set[int] = {
        f.addressee_id if f.requester_id == current_user.id else f.requester_id
        for f in direct_friendships
    }

    # If the user has no friends, there are strictly no friends of friends.
    if not direct_friend_ids:
        return []

    # 2. Identify excluded user IDs (self, current friends, and blocked relations)
    blocked_or_existing = db.scalars(
        select(Friendship).where(
            or_(
                Friendship.requester_id == current_user.id,
                Friendship.addressee_id == current_user.id,
            )
        )
    ).all()

    excluded_ids: set[int] = {current_user.id} | direct_friend_ids
    for rel in blocked_or_existing:
        other_id = rel.addressee_id if rel.requester_id == current_user.id else rel.requester_id
        if rel.status in ("accepted", "blocked"):
            excluded_ids.add(other_id)

    # 3. Find accepted friendships where one party is among direct friends
    fof_friendships = db.scalars(
        select(Friendship).where(
            or_(
                Friendship.requester_id.in_(direct_friend_ids),
                Friendship.addressee_id.in_(direct_friend_ids),
            ),
            Friendship.status == "accepted",
        )
    ).all()

    # candidate_id -> set of direct friend IDs that connect to them (mutual friends)
    mutual_map: dict[int, set[int]] = {}
    for f in fof_friendships:
        p1, p2 = f.requester_id, f.addressee_id
        if p1 in direct_friend_ids and p2 not in excluded_ids:
            mutual_map.setdefault(p2, set()).add(p1)
        if p2 in direct_friend_ids and p1 not in excluded_ids:
            mutual_map.setdefault(p1, set()).add(p2)

    # Strictly friends of friends: if no candidates share a mutual friend, return empty
    if not mutual_map:
        return []

    # 4. Rank candidates by number of mutual friends (descending)
    sorted_candidate_ids = sorted(
        mutual_map.keys(),
        key=lambda cid: len(mutual_map[cid]),
        reverse=True,
    )[:limit]

    # 5. Fetch candidate user profiles & direct friends for human-readable mutual previews
    candidate_users = db.scalars(
        select(User).where(User.id.in_(sorted_candidate_ids))
    ).all()
    user_by_id = {u.id: u for u in candidate_users}

    direct_friends = db.scalars(
        select(User).where(User.id.in_(direct_friend_ids))
    ).all()
    friend_name_map = {
        u.id: u.nickname or f"{u.first_name} {u.last_name}".strip() or u.username
        for u in direct_friends
    }

    result: list[PublicUserResponse] = []
    for cid in sorted_candidate_ids:
        u = user_by_id.get(cid)
        if not u:
            continue
        mutual_set = mutual_map.get(cid, set())
        sample_names = [friend_name_map[fid] for fid in mutual_set if fid in friend_name_map][:2]

        result.append(
            PublicUserResponse(
                id=u.id,
                first_name=u.first_name,
                last_name=u.last_name,
                username=u.username,
                avatar_url=u.avatar_url,
                nickname=u.nickname,
                created_at=u.created_at,
                last_seen_at=u.last_seen_at,
                mutual_friends_count=len(mutual_set),
                mutual_friends_sample=sample_names,
            )
        )

    return result


@router.post("/heartbeat")
def heartbeat(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    now = datetime.now(timezone.utc)
    user.last_seen_at = now
    db.commit()
    return {"status": "ok", "last_seen_at": now.isoformat()}
