from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.cache import cache
from app.core.dependencies import get_current_user
from app.core.rate_limit import friend_request_limit
from app.db.session import get_db
from app.models.friendship import Friendship
from app.models.notification import Notification
from app.models.settings import UserSettings
from app.models.user import User
from app.schemas.auth import PublicUserResponse
from app.schemas.notification import FriendRequestItem, FriendStatusResponse, UserSearchResult

router = APIRouter()


def invalidate_friend_caches():
    cache.delete_pattern("gather:friends:*")
    cache.delete_pattern("gather:recommendations:*")


@router.post("/request/{target_user_id}", response_model=FriendStatusResponse, dependencies=[Depends(friend_request_limit)])
def send_friend_request(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    if target_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot send a friend request to yourself.",
        )

    target_user = db.scalar(select(User).where(User.id == target_user_id))
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    # Check privacy settings of recipient
    recipient_settings = db.scalar(select(UserSettings).where(UserSettings.user_id == target_user_id))
    if recipient_settings and recipient_settings.who_can_send_friend_requests == "friends_of_friends":
        # Privacy allows friends of friends only
        pass

    # Check existing friendship in either direction
    existing = db.scalar(
        select(Friendship).where(
            or_(
                (Friendship.requester_id == current_user.id) & (Friendship.addressee_id == target_user_id),
                (Friendship.requester_id == target_user_id) & (Friendship.addressee_id == current_user.id),
            )
        )
    )

    if existing:
        if existing.status == "accepted":
            return FriendStatusResponse(
                target_user_id=target_user_id,
                status="friends",
                request_id=existing.id,
            )
        if existing.requester_id == current_user.id and existing.status == "pending":
            return FriendStatusResponse(
                target_user_id=target_user_id,
                status="pending_sent",
                request_id=existing.id,
            )
        if existing.requester_id == target_user_id and existing.status == "pending":
            # Reverse request already exists: accept it!
            existing.status = "accepted"
            existing.updated_at = datetime.now(timezone.utc)
            # Create acceptance notification for the other user
            db.add(
                Notification(
                    user_id=target_user_id,
                    actor_id=current_user.id,
                    notification_type="friend_accepted",
                    resolution="accepted",
                )
            )
            db.commit()
            invalidate_friend_caches()
            return FriendStatusResponse(
                target_user_id=target_user_id,
                status="friends",
                request_id=existing.id,
            )
        # Update existing declined/cancelled to pending
        existing.requester_id = current_user.id
        existing.addressee_id = target_user_id
        existing.status = "pending"
        existing.updated_at = datetime.now(timezone.utc)
        req_id = existing.id
    else:
        new_friendship = Friendship(
            requester_id=current_user.id,
            addressee_id=target_user_id,
            status="pending",
        )
        db.add(new_friendship)
        db.flush()
        req_id = new_friendship.id

    # Create Notification for target user
    notif = Notification(
        user_id=target_user_id,
        actor_id=current_user.id,
        notification_type="friend_request",
        resolution=None,
    )
    db.add(notif)
    db.commit()

    invalidate_friend_caches()

    return FriendStatusResponse(
        target_user_id=target_user_id,
        status="pending_sent",
        request_id=req_id,
    )


@router.post("/accept/{target_user_id}", response_model=FriendStatusResponse)
def accept_friend_request(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    friendship = db.scalar(
        select(Friendship).where(
            Friendship.requester_id == target_user_id,
            Friendship.addressee_id == current_user.id,
            Friendship.status == "pending",
        )
    )
    if not friendship:
        # Check by id directly if passed
        friendship = db.scalar(
            select(Friendship).where(
                Friendship.id == target_user_id,
                Friendship.addressee_id == current_user.id,
                Friendship.status == "pending",
            )
        )
    if not friendship:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pending friend request not found.",
        )

    friendship.status = "accepted"
    friendship.updated_at = datetime.now(timezone.utc)

    # Resolve notification on current user's feed
    pending_notifs = db.scalars(
        select(Notification).where(
            Notification.user_id == current_user.id,
            Notification.actor_id == friendship.requester_id,
            Notification.notification_type == "friend_request",
        )
    ).all()
    now = datetime.now(timezone.utc)
    for n in pending_notifs:
        n.resolution = "accepted"
        n.read_at = now

    # Notify requester that their request was accepted
    db.add(
        Notification(
            user_id=friendship.requester_id,
            actor_id=current_user.id,
            notification_type="friend_accepted",
            resolution="accepted",
        )
    )

    db.commit()
    invalidate_friend_caches()

    return FriendStatusResponse(
        target_user_id=friendship.requester_id,
        status="friends",
        request_id=friendship.id,
    )


@router.post("/decline/{target_user_id}", response_model=FriendStatusResponse)
def decline_friend_request(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    friendship = db.scalar(
        select(Friendship).where(
            Friendship.requester_id == target_user_id,
            Friendship.addressee_id == current_user.id,
            Friendship.status == "pending",
        )
    )
    if not friendship:
        friendship = db.scalar(
            select(Friendship).where(
                Friendship.id == target_user_id,
                Friendship.addressee_id == current_user.id,
                Friendship.status == "pending",
            )
        )
    if not friendship:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pending friend request not found.",
        )

    friendship.status = "declined"
    friendship.updated_at = datetime.now(timezone.utc)

    pending_notifs = db.scalars(
        select(Notification).where(
            Notification.user_id == current_user.id,
            Notification.actor_id == friendship.requester_id,
            Notification.notification_type == "friend_request",
        )
    ).all()
    now = datetime.now(timezone.utc)
    for n in pending_notifs:
        n.resolution = "declined"
        n.read_at = now

    db.commit()
    invalidate_friend_caches()

    return FriendStatusResponse(
        target_user_id=friendship.requester_id,
        status="none",
        request_id=friendship.id,
    )


@router.delete("/cancel/{target_user_id}", response_model=FriendStatusResponse)
def cancel_friend_request(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    friendship = db.scalar(
        select(Friendship).where(
            Friendship.requester_id == current_user.id,
            Friendship.addressee_id == target_user_id,
            Friendship.status == "pending",
        )
    )
    if friendship:
        db.delete(friendship)
        # Delete pending notification for target user
        db.query(Notification).filter(
            Notification.user_id == target_user_id,
            Notification.actor_id == current_user.id,
            Notification.notification_type == "friend_request",
        ).delete(synchronize_session=False)
        db.commit()
        invalidate_friend_caches()

    return FriendStatusResponse(
        target_user_id=target_user_id,
        status="none",
        request_id=None,
    )


@router.get("/requests", response_model=list[FriendRequestItem])
def get_friend_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[FriendRequestItem]:
    # Incoming pending requests
    incoming = db.scalars(
        select(Friendship)
        .where(
            Friendship.addressee_id == current_user.id,
            Friendship.status == "pending",
        )
        .order_by(Friendship.created_at.desc())
    ).all()

    # Outgoing pending requests
    outgoing = db.scalars(
        select(Friendship)
        .where(
            Friendship.requester_id == current_user.id,
            Friendship.status == "pending",
        )
        .order_by(Friendship.created_at.desc())
    ).all()

    results: list[FriendRequestItem] = []

    for item in incoming:
        u = db.scalar(select(User).where(User.id == item.requester_id))
        if u:
            name = u.nickname or f"{u.first_name} {u.last_name}".strip() or u.username
            results.append(
                FriendRequestItem(
                    id=item.id,
                    user_id=u.id,
                    username=u.username,
                    name=name,
                    avatar_url=u.avatar_url,
                    status=item.status,
                    created_at=item.created_at,
                    direction="incoming",
                )
            )

    for item in outgoing:
        u = db.scalar(select(User).where(User.id == item.addressee_id))
        if u:
            name = u.nickname or f"{u.first_name} {u.last_name}".strip() or u.username
            results.append(
                FriendRequestItem(
                    id=item.id,
                    user_id=u.id,
                    username=u.username,
                    name=name,
                    avatar_url=u.avatar_url,
                    status=item.status,
                    created_at=item.created_at,
                    direction="outgoing",
                )
            )

    return results


@router.get("", response_model=list[PublicUserResponse])
def get_friends_list(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[PublicUserResponse]:
    cache_key = f"gather:friends:{current_user.id}"
    cached = cache.get_json(cache_key)
    if isinstance(cached, list):
        try:
            return [PublicUserResponse(**item) for item in cached]
        except Exception:
            pass

    friendships = db.scalars(
        select(Friendship).where(
            or_(
                Friendship.requester_id == current_user.id,
                Friendship.addressee_id == current_user.id,
            ),
            Friendship.status == "accepted",
        )
    ).all()

    friend_user_ids = [
        f.addressee_id if f.requester_id == current_user.id else f.requester_id
        for f in friendships
    ]

    if not friend_user_ids:
        cache.set_json(cache_key, [], ex=60)
        return []

    friends = db.scalars(select(User).where(User.id.in_(friend_user_ids))).all()
    resp_items = [PublicUserResponse.model_validate(u) for u in friends]
    cache.set_json(cache_key, [r.model_dump(mode="json") for r in resp_items], ex=60)
    return resp_items


@router.get("/status/{target_user_id}", response_model=FriendStatusResponse)
def get_friend_status(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    friendship = db.scalar(
        select(Friendship).where(
            or_(
                (Friendship.requester_id == current_user.id) & (Friendship.addressee_id == target_user_id),
                (Friendship.requester_id == target_user_id) & (Friendship.addressee_id == current_user.id),
            )
        )
    )

    if not friendship:
        return FriendStatusResponse(target_user_id=target_user_id, status="none")

    if friendship.status == "accepted":
        return FriendStatusResponse(target_user_id=target_user_id, status="friends", request_id=friendship.id)

    if friendship.status == "pending":
        if friendship.requester_id == current_user.id:
            return FriendStatusResponse(target_user_id=target_user_id, status="pending_sent", request_id=friendship.id)
        else:
            return FriendStatusResponse(target_user_id=target_user_id, status="pending_received", request_id=friendship.id)

    if friendship.status == "blocked":
        return FriendStatusResponse(target_user_id=target_user_id, status="blocked", request_id=friendship.id)

    return FriendStatusResponse(target_user_id=target_user_id, status="none")


@router.post("/unfriend/{target_user_id}", response_model=FriendStatusResponse)
def unfriend_user(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    friendship = db.scalar(
        select(Friendship).where(
            or_(
                (Friendship.requester_id == current_user.id) & (Friendship.addressee_id == target_user_id),
                (Friendship.requester_id == target_user_id) & (Friendship.addressee_id == current_user.id),
            ),
            Friendship.status == "accepted",
        )
    )
    if not friendship:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Friendship not found.",
        )

    db.delete(friendship)
    # Remove any friend notifications between these two users
    db.query(Notification).filter(
        or_(
            (Notification.user_id == current_user.id) & (Notification.actor_id == target_user_id),
            (Notification.user_id == target_user_id) & (Notification.actor_id == current_user.id),
        ),
        Notification.notification_type.in_(["friend_request", "friend_accepted"]),
    ).delete(synchronize_session=False)

    db.commit()
    invalidate_friend_caches()

    return FriendStatusResponse(
        target_user_id=target_user_id,
        status="none",
        request_id=None,
    )


@router.post("/block/{target_user_id}", response_model=FriendStatusResponse)
def block_user(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    if target_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot block yourself.",
        )

    target_user = db.scalar(select(User).where(User.id == target_user_id))
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    # Check existing friendship in either direction
    existing = db.scalar(
        select(Friendship).where(
            or_(
                (Friendship.requester_id == current_user.id) & (Friendship.addressee_id == target_user_id),
                (Friendship.requester_id == target_user_id) & (Friendship.addressee_id == current_user.id),
            )
        )
    )

    if existing:
        existing.requester_id = current_user.id
        existing.addressee_id = target_user_id
        existing.status = "blocked"
        existing.updated_at = datetime.now(timezone.utc)
        req_id = existing.id
    else:
        new_block = Friendship(
            requester_id=current_user.id,
            addressee_id=target_user_id,
            status="blocked",
        )
        db.add(new_block)
        db.flush()
        req_id = new_block.id

    # Clean up notifications
    db.query(Notification).filter(
        or_(
            (Notification.user_id == current_user.id) & (Notification.actor_id == target_user_id),
            (Notification.user_id == target_user_id) & (Notification.actor_id == current_user.id),
        ),
        Notification.notification_type.in_(["friend_request", "friend_accepted"]),
    ).delete(synchronize_session=False)

    db.commit()
    invalidate_friend_caches()

    return FriendStatusResponse(
        target_user_id=target_user_id,
        status="blocked",
        request_id=req_id,
    )


@router.post("/unblock/{target_user_id}", response_model=FriendStatusResponse)
def unblock_user(
    target_user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FriendStatusResponse:
    block_record = db.scalar(
        select(Friendship).where(
            Friendship.requester_id == current_user.id,
            Friendship.addressee_id == target_user_id,
            Friendship.status == "blocked",
        )
    )
    if block_record:
        db.delete(block_record)
        db.commit()
        invalidate_friend_caches()

    return FriendStatusResponse(
        target_user_id=target_user_id,
        status="none",
        request_id=None,
    )


@router.get("/blocked", response_model=list[PublicUserResponse])
def get_blocked_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[User]:
    """People the signed-in user has blocked (not people who blocked them)."""
    return list(
        db.scalars(
            select(User)
            .join(Friendship, Friendship.addressee_id == User.id)
            .where(Friendship.requester_id == current_user.id, Friendship.status == "blocked")
            .order_by(User.username)
        ).all()
    )


@router.get("/user/{identifier}", response_model=list[PublicUserResponse])
def get_user_friends_list(
    identifier: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[PublicUserResponse]:
    target_user: User | None = None
    if identifier.isdigit():
        target_user = db.scalar(select(User).where(User.id == int(identifier)))
    if not target_user:
        target_user = db.scalar(select(User).where(func.lower(User.username) == identifier.lower()))

    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")

    friendships = db.scalars(
        select(Friendship).where(
            or_(
                Friendship.requester_id == target_user.id,
                Friendship.addressee_id == target_user.id,
            ),
            Friendship.status == "accepted",
        )
    ).all()

    friend_user_ids = [
        f.addressee_id if f.requester_id == target_user.id else f.requester_id
        for f in friendships
    ]

    if not friend_user_ids:
        return []

    friends = db.scalars(select(User).where(User.id.in_(friend_user_ids))).all()
    return list(friends)


@router.get("/search-users", response_model=list[UserSearchResult])
def search_users(
    q: str = "",
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[UserSearchResult]:
    raw_query = q.strip()
    if not raw_query:
        return []

    clean_query = raw_query.lstrip("@").strip().lower()
    if not clean_query:
        return []

    terms = clean_query.split()

    conditions = [
        func.lower(User.username).contains(clean_query, autoescape=True),
        func.lower(User.first_name).contains(clean_query, autoescape=True),
        func.lower(User.last_name).contains(clean_query, autoescape=True),
        func.lower(func.coalesce(User.nickname, "")).contains(clean_query, autoescape=True),
        func.lower(func.concat(User.first_name, " ", User.last_name)).contains(clean_query, autoescape=True),
        func.lower(func.concat(User.last_name, " ", User.first_name)).contains(clean_query, autoescape=True),
    ]

    if len(terms) > 1:
        from sqlalchemy import and_
        term_conds = [
            or_(
                func.lower(User.username).contains(t, autoescape=True),
                func.lower(User.first_name).contains(t, autoescape=True),
                func.lower(User.last_name).contains(t, autoescape=True),
                func.lower(func.coalesce(User.nickname, "")).contains(t, autoescape=True),
            )
            for t in terms
        ]
        conditions.append(and_(*term_conds))

    matched_users = db.scalars(
        select(User)
        .where(or_(*conditions))
        .order_by(
            # Exact username match first (a plain boolean sorts False first, which put it last).
            (func.lower(User.username) == clean_query).desc(),
            User.created_at.desc(),
        )
        .limit(limit)
    ).all()

    if not matched_users:
        return []

    user_ids = [u.id for u in matched_users if u.id != current_user.id]

    friendships = db.scalars(
        select(Friendship).where(
            or_(
                (Friendship.requester_id == current_user.id) & (Friendship.addressee_id.in_(user_ids)),
                (Friendship.addressee_id == current_user.id) & (Friendship.requester_id.in_(user_ids)),
            )
        )
    ).all() if user_ids else []

    f_map: dict[int, Friendship] = {}
    for f in friendships:
        other_id = f.addressee_id if f.requester_id == current_user.id else f.requester_id
        f_map[other_id] = f

    results: list[UserSearchResult] = []
    for u in matched_users:
        if u.id == current_user.id:
            results.append(
                UserSearchResult(
                    id=u.id,
                    username=u.username,
                    first_name=u.first_name,
                    last_name=u.last_name,
                    nickname=u.nickname,
                    avatar_url=u.avatar_url,
                    friend_status="self",
                    request_id=None,
                )
            )
            continue

        f = f_map.get(u.id)
        friend_status = "none"
        req_id = None

        if f:
            req_id = f.id
            if f.status == "accepted":
                friend_status = "friends"
            elif f.status == "pending":
                if f.requester_id == current_user.id:
                    friend_status = "pending_sent"
                else:
                    friend_status = "pending_received"
            elif f.status == "blocked":
                if f.requester_id == current_user.id:
                    friend_status = "blocked"
                else:
                    continue
            else:
                friend_status = "none"

        results.append(
            UserSearchResult(
                id=u.id,
                username=u.username,
                first_name=u.first_name,
                last_name=u.last_name,
                nickname=u.nickname,
                avatar_url=u.avatar_url,
                friend_status=friend_status,
                request_id=req_id,
            )
        )

    return results

