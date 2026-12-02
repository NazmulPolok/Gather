from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.core.cache import cache, invalidate_feed, make_key
from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.community import Community, CommunityMember
from app.models.post import Post, PostComment, PostReaction
from app.models.user import User
from app.models.watch import (
    WatchHistory,
    WatchLater,
    WatchPlaylist,
    WatchPlaylistItem,
    WatchSubscription,
    WatchSuperThanks,
)
from app.routers.feed import _build_community_summary
from app.schemas.feed import CommunitySummary
from app.schemas.watch import (
    WatchAnalyticsOut,
    WatchChannelUpdate,
    WatchHistoryItemOut,
    WatchHistoryUpsert,
    WatchPlaylistCreate,
    WatchPlaylistOut,
    WatchSubscriptionOut,
    WatchSubscriptionUpdate,
    WatchSuperThanksCreate,
    WatchSuperThanksOut,
    WatchTopVideoOut,
)

router = APIRouter()


def _get_community_or_404(db: Session, slug: str) -> Community:
    community = db.scalar(select(Community).where(Community.slug == slug.lower()))
    if not community:
        raise HTTPException(status_code=404, detail="Channel not found")
    return community


def _get_post_or_404(db: Session, post_id: int) -> Post:
    post = db.scalar(select(Post).where(Post.id == post_id, Post.is_deleted.is_(False)))
    if not post:
        raise HTTPException(status_code=404, detail="Video not found")
    return post


# ==========================================
# Subscriptions & Bell Notifications
# ==========================================

@router.get("/subscriptions", response_model=list[WatchSubscriptionOut])
def get_subscriptions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[WatchSubscriptionOut]:
    cache_key = make_key("watch_subscriptions", user.id)
    cached = cache.get_json(cache_key)
    if isinstance(cached, list):
        return [WatchSubscriptionOut(**item) for item in cached]

    rows = db.execute(
        select(WatchSubscription, Community.slug)
        .join(Community, WatchSubscription.community_id == Community.id)
        .where(WatchSubscription.user_id == user.id)
        .order_by(WatchSubscription.created_at.desc())
    ).all()
    items = [
        WatchSubscriptionOut(
            community_id=sub.community_id,
            slug=slug,
            notification_level=sub.notification_level,  # type: ignore[arg-type]
        )
        for sub, slug in rows
    ]
    cache.set_json(cache_key, [i.model_dump(mode="json") for i in items], ex=900)
    return items


@router.post("/subscriptions/{slug}")
def toggle_subscription(
    slug: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    community = _get_community_or_404(db, slug)
    existing = db.scalar(
        select(WatchSubscription).where(
            WatchSubscription.user_id == user.id,
            WatchSubscription.community_id == community.id,
        )
    )
    if existing:
        db.delete(existing)
        # Also remove non-admin membership so subscriber count stays in sync
        membership = db.scalar(
            select(CommunityMember).where(
                CommunityMember.community_id == community.id,
                CommunityMember.user_id == user.id,
            )
        )
        if membership and membership.role != "admin" and community.created_by_id != user.id:
            db.delete(membership)
        db.commit()
        cache.delete_pattern("gather:communities:*")
        cache.delete(make_key("watch_subscriptions", user.id))
        cache.delete_pattern("gather:watch_analytics:*")
        return {"subscribed": False, "slug": community.slug, "notification_level": None}

    sub = WatchSubscription(user_id=user.id, community_id=community.id, notification_level="all")
    db.add(sub)
    membership = db.scalar(
        select(CommunityMember).where(
            CommunityMember.community_id == community.id,
            CommunityMember.user_id == user.id,
        )
    )
    if not membership:
        db.add(CommunityMember(community_id=community.id, user_id=user.id, role="member"))
    db.commit()
    cache.delete_pattern("gather:communities:*")
    cache.delete(make_key("watch_subscriptions", user.id))
    cache.delete_pattern("gather:watch_analytics:*")
    return {"subscribed": True, "slug": community.slug, "notification_level": "all"}


@router.patch("/subscriptions/{slug}", response_model=WatchSubscriptionOut)
def update_subscription_bell(
    slug: str,
    payload: WatchSubscriptionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WatchSubscriptionOut:
    community = _get_community_or_404(db, slug)
    sub = db.scalar(
        select(WatchSubscription).where(
            WatchSubscription.user_id == user.id,
            WatchSubscription.community_id == community.id,
        )
    )
    if not sub:
        sub = WatchSubscription(
            user_id=user.id,
            community_id=community.id,
            notification_level=payload.notification_level,
        )
        db.add(sub)
    else:
        sub.notification_level = payload.notification_level
    db.commit()
    db.refresh(sub)
    cache.delete(make_key("watch_subscriptions", user.id))
    return WatchSubscriptionOut(
        community_id=sub.community_id,
        slug=community.slug,
        notification_level=sub.notification_level,  # type: ignore[arg-type]
    )


# ==========================================
# Watch History
# ==========================================

@router.get("/history", response_model=list[WatchHistoryItemOut])
def get_watch_history(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[WatchHistoryItemOut]:
    cache_key = make_key("watch_history", user.id)
    cached = cache.get_json(cache_key)
    if isinstance(cached, list):
        return [WatchHistoryItemOut(**item) for item in cached]

    rows = db.scalars(
        select(WatchHistory)
        .where(WatchHistory.user_id == user.id)
        .order_by(WatchHistory.watched_at.desc())
        .limit(100)
    ).all()
    items = [
        WatchHistoryItemOut(
            post_id=item.post_id,
            progress=item.progress,
            last_position_seconds=item.last_position_seconds,
            watched_at=item.watched_at,
        )
        for item in rows
    ]
    cache.set_json(cache_key, [i.model_dump(mode="json") for i in items], ex=1800)
    return items


@router.post("/history/{post_id}", response_model=WatchHistoryItemOut)
def record_watch_history(
    post_id: int,
    payload: WatchHistoryUpsert,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WatchHistoryItemOut:
    _get_post_or_404(db, post_id)
    existing = db.scalar(
        select(WatchHistory).where(
            WatchHistory.user_id == user.id,
            WatchHistory.post_id == post_id,
        )
    )
    if existing:
        existing.progress = max(existing.progress, payload.progress)
        existing.last_position_seconds = payload.last_position_seconds
        existing.watched_at = func.now()  # type: ignore[assignment]
        item = existing
    else:
        item = WatchHistory(
            user_id=user.id,
            post_id=post_id,
            progress=payload.progress,
            last_position_seconds=payload.last_position_seconds,
        )
        db.add(item)
    db.commit()
    db.refresh(item)
    cache.delete(make_key("watch_history", user.id))
    return WatchHistoryItemOut(
        post_id=item.post_id,
        progress=item.progress,
        last_position_seconds=item.last_position_seconds,
        watched_at=item.watched_at,
    )


@router.delete("/history")
def clear_watch_history(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, str]:
    db.execute(delete(WatchHistory).where(WatchHistory.user_id == user.id))
    db.commit()
    cache.delete(make_key("watch_history", user.id))
    return {"status": "cleared"}


# ==========================================
# Watch Later Queue
# ==========================================

@router.get("/later", response_model=list[int])
def get_watch_later(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[int]:
    cache_key = make_key("watch_later", user.id)
    cached = cache.get_json(cache_key)
    if isinstance(cached, list):
        return [int(x) for x in cached]

    rows = list(
        db.scalars(
            select(WatchLater.post_id)
            .where(WatchLater.user_id == user.id)
            .order_by(WatchLater.created_at.desc())
        ).all()
    )
    cache.set_json(cache_key, rows, ex=1800)
    return rows


@router.post("/later/{post_id}")
def toggle_watch_later(
    post_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    _get_post_or_404(db, post_id)
    existing = db.scalar(
        select(WatchLater).where(
            WatchLater.user_id == user.id,
            WatchLater.post_id == post_id,
        )
    )
    if existing:
        db.delete(existing)
        db.commit()
        cache.delete(make_key("watch_later", user.id))
        return {"saved": False, "post_id": post_id}
    db.add(WatchLater(user_id=user.id, post_id=post_id))
    db.commit()
    cache.delete(make_key("watch_later", user.id))
    return {"saved": True, "post_id": post_id}


# ==========================================
# Playlists
# ==========================================

@router.get("/playlists", response_model=list[WatchPlaylistOut])
def get_playlists(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[WatchPlaylistOut]:
    cache_key = make_key("watch_playlists", user.id)
    cached = cache.get_json(cache_key)
    if isinstance(cached, list):
        return [WatchPlaylistOut(**item) for item in cached]

    playlists = db.scalars(
        select(WatchPlaylist)
        .where(WatchPlaylist.user_id == user.id)
        .order_by(WatchPlaylist.created_at.desc())
    ).all()
    items = [
        WatchPlaylistOut(
            id=pl.id,
            name=pl.name,
            post_ids=[item.post_id for item in pl.items],
            created_at=pl.created_at,
        )
        for pl in playlists
    ]
    cache.set_json(cache_key, [i.model_dump(mode="json") for i in items], ex=1800)
    return items


@router.post("/playlists", response_model=WatchPlaylistOut)
def create_playlist(
    payload: WatchPlaylistCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WatchPlaylistOut:
    pl = WatchPlaylist(user_id=user.id, name=payload.name.strip())
    db.add(pl)
    db.commit()
    db.refresh(pl)
    cache.delete(make_key("watch_playlists", user.id))
    return WatchPlaylistOut(
        id=pl.id,
        name=pl.name,
        post_ids=[],
        created_at=pl.created_at,
    )


@router.delete("/playlists/{playlist_id}")
def delete_playlist(
    playlist_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    pl = db.scalar(select(WatchPlaylist).where(WatchPlaylist.id == playlist_id))
    if not pl:
        raise HTTPException(status_code=404, detail="Playlist not found")
    if pl.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this playlist")
    db.delete(pl)
    db.commit()
    cache.delete(make_key("watch_playlists", user.id))
    return {"status": "deleted", "playlist_id": playlist_id}


@router.post("/playlists/{playlist_id}/items/{post_id}")
def toggle_playlist_item(
    playlist_id: int,
    post_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    pl = db.scalar(select(WatchPlaylist).where(WatchPlaylist.id == playlist_id))
    if not pl:
        raise HTTPException(status_code=404, detail="Playlist not found")
    if pl.user_id != user.id:
        raise HTTPException(status_code=403, detail="Not authorized to modify this playlist")
    _get_post_or_404(db, post_id)

    existing = db.scalar(
        select(WatchPlaylistItem).where(
            WatchPlaylistItem.playlist_id == playlist_id,
            WatchPlaylistItem.post_id == post_id,
        )
    )
    if existing:
        db.delete(existing)
        db.commit()
        cache.delete(make_key("watch_playlists", user.id))
        return {"in_playlist": False, "playlist_id": playlist_id, "post_id": post_id}

    db.add(WatchPlaylistItem(playlist_id=playlist_id, post_id=post_id))
    db.commit()
    cache.delete(make_key("watch_playlists", user.id))
    return {"in_playlist": True, "playlist_id": playlist_id, "post_id": post_id}


# ==========================================
# Channel Customization & Creator Analytics
# ==========================================

@router.get("/channels/check-handle")
def check_channel_handle(
    slug: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict[str, object]:
    normalized = slug.strip().lower()
    if not normalized:
        return {"available": False, "slug": normalized}
    existing = db.scalar(select(Community.id).where(Community.slug == normalized))
    return {"available": existing is None, "slug": normalized}


@router.patch("/channels/{slug}", response_model=CommunitySummary)
def update_channel(
    slug: str,
    payload: WatchChannelUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CommunitySummary:
    community = _get_community_or_404(db, slug)
    is_creator = community.created_by_id == user.id
    role = db.scalar(
        select(CommunityMember.role).where(
            CommunityMember.community_id == community.id,
            CommunityMember.user_id == user.id,
        )
    )
    if not (is_creator or role == "admin"):
        raise HTTPException(status_code=403, detail="Only channel admins can update channel settings")

    if payload.name is not None:
        community.name = payload.name.strip()
    if payload.description is not None:
        community.description = payload.description.strip() or None
    if payload.category is not None:
        community.category = payload.category.strip() or "General"
    if payload.privacy_type is not None:
        community.privacy_type = payload.privacy_type

    db.commit()
    db.refresh(community)
    cache.delete_pattern("gather:communities:*")
    invalidate_feed(community_slug=community.slug)
    return _build_community_summary(community, user.id, db)


@router.get("/analytics", response_model=WatchAnalyticsOut)
def get_creator_analytics(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WatchAnalyticsOut:
    admin_comm_ids_subq = select(CommunityMember.community_id).where(
        CommunityMember.user_id == user.id,
        CommunityMember.role == "admin",
    )
    owned_communities = db.scalars(
        select(Community).where(
            or_(
                Community.created_by_id == user.id,
                Community.id.in_(admin_comm_ids_subq),
            )
        )
    ).all()

    if not owned_communities:
        return WatchAnalyticsOut(
            channels_count=0,
            total_videos=0,
            total_views=0,
            total_likes=0,
            total_comments=0,
            total_subscribers=0,
            total_super_thanks=0,
            top_videos=[],
        )

    comm_ids = [c.id for c in owned_communities]
    comm_map = {c.id: c for c in owned_communities}

    watch_posts = db.scalars(
        select(Post)
        .where(
            Post.community_id.in_(comm_ids),
            Post.is_deleted.is_(False),
            Post.video_url.is_not(None),
        )
        .order_by(Post.views_count.desc(), Post.created_at.desc())
    ).all()

    post_ids = [p.id for p in watch_posts]
    total_views = sum(p.views_count or 0 for p in watch_posts)

    likes_map: dict[int, int] = {}
    comments_map: dict[int, int] = {}
    total_super_thanks = 0

    if post_ids:
        for pid, cnt in db.execute(
            select(PostReaction.post_id, func.count(PostReaction.id))
            .where(PostReaction.post_id.in_(post_ids))
            .group_by(PostReaction.post_id)
        ).all():
            likes_map[pid] = int(cnt)

        for pid, cnt in db.execute(
            select(PostComment.post_id, func.count(PostComment.id))
            .where(PostComment.post_id.in_(post_ids))
            .group_by(PostComment.post_id)
        ).all():
            comments_map[pid] = int(cnt)

        total_super_thanks = int(
            db.scalar(
                select(func.coalesce(func.sum(WatchSuperThanks.amount), 0)).where(
                    WatchSuperThanks.post_id.in_(post_ids)
                )
            )
            or 0
        )

    total_subscribers = int(
        db.scalar(
            select(func.count(CommunityMember.id)).where(
                CommunityMember.community_id.in_(comm_ids),
                CommunityMember.role.in_(["member", "admin"]),
            )
        )
        or 0
    )

    top_videos = [
        WatchTopVideoOut(
            post_id=p.id,
            title=p.title,
            channel_slug=comm_map[p.community_id].slug,
            channel_name=comm_map[p.community_id].name,
            views_count=p.views_count or 0,
            likes_count=likes_map.get(p.id, 0),
            comments_count=comments_map.get(p.id, 0),
        )
        for p in watch_posts[:5]
    ]

    return WatchAnalyticsOut(
        channels_count=len(owned_communities),
        total_videos=len(watch_posts),
        total_views=total_views,
        total_likes=sum(likes_map.values()),
        total_comments=sum(comments_map.values()),
        total_subscribers=total_subscribers,
        total_super_thanks=total_super_thanks,
        top_videos=top_videos,
    )


# ==========================================
# Super Thanks / Creator Tips
# ==========================================

@router.post("/posts/{post_id}/super-thanks", response_model=WatchSuperThanksOut)
def create_super_thanks(
    post_id: int,
    payload: WatchSuperThanksCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> WatchSuperThanksOut:
    _get_post_or_404(db, post_id)
    tip = WatchSuperThanks(
        post_id=post_id,
        sender_id=user.id,
        amount=payload.amount,
        message=payload.message.strip() if payload.message else None,
    )
    db.add(tip)
    db.commit()
    db.refresh(tip)
    sender_name = f"{user.first_name} {user.last_name}".strip() or user.username
    return WatchSuperThanksOut(
        id=tip.id,
        post_id=tip.post_id,
        sender_username=user.username,
        sender_name=sender_name,
        amount=tip.amount,
        message=tip.message,
        created_at=tip.created_at,
    )


@router.get("/posts/{post_id}/super-thanks", response_model=list[WatchSuperThanksOut])
def list_super_thanks(
    post_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[WatchSuperThanksOut]:
    _get_post_or_404(db, post_id)
    rows = db.execute(
        select(WatchSuperThanks, User)
        .join(User, WatchSuperThanks.sender_id == User.id)
        .where(WatchSuperThanks.post_id == post_id)
        .order_by(WatchSuperThanks.created_at.desc())
    ).all()
    return [
        WatchSuperThanksOut(
            id=tip.id,
            post_id=tip.post_id,
            sender_username=sender.username,
            sender_name=f"{sender.first_name} {sender.last_name}".strip() or sender.username,
            amount=tip.amount,
            message=tip.message,
            created_at=tip.created_at,
        )
        for tip, sender in rows
    ]
