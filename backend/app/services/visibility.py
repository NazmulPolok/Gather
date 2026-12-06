"""Who may see a post.

One rule, used by every endpoint that loads a post by id, so a post hidden from
the feed cannot be read through a direct link, its comments or its reactions.
"""
from fastapi import HTTPException
from sqlalchemy import ColumnElement, and_, exists, or_, select
from sqlalchemy.orm import Session

from app.models.friendship import Friendship
from app.models.post import Post


def are_friends(db: Session, user_a: int, user_b: int) -> bool:
    return bool(
        db.scalar(
            select(Friendship.id).where(
                Friendship.status == "accepted",
                or_(
                    and_(Friendship.requester_id == user_a, Friendship.addressee_id == user_b),
                    and_(Friendship.requester_id == user_b, Friendship.addressee_id == user_a),
                ),
            )
        )
    )


def is_blocked_between(db: Session, user_a: int, user_b: int) -> bool:
    """True if either user has blocked the other."""
    return bool(
        db.scalar(
            select(Friendship.id).where(
                Friendship.status == "blocked",
                or_(
                    and_(Friendship.requester_id == user_a, Friendship.addressee_id == user_b),
                    and_(Friendship.requester_id == user_b, Friendship.addressee_id == user_a),
                ),
            )
        )
    )


def can_view_post(db: Session, post: Post, viewer_id: int) -> bool:
    """Authors always see their own posts (including archived and trashed ones)."""
    if post.author_id == viewer_id:
        return True
    if post.is_deleted or post.is_archived:
        return False
    audience = post.audience or "public"
    if audience == "public":
        return True
    if audience == "friends":
        return are_friends(db, post.author_id, viewer_id)
    return False  # "only_me" and any unknown value


def visible_posts_clause(viewer_id: int) -> ColumnElement[bool]:
    """SQL form of ``can_view_post`` for list queries."""
    is_friend = exists().where(
        Friendship.status == "accepted",
        or_(
            and_(Friendship.requester_id == viewer_id, Friendship.addressee_id == Post.author_id),
            and_(Friendship.addressee_id == viewer_id, Friendship.requester_id == Post.author_id),
        ),
    )
    return or_(
        Post.author_id == viewer_id,
        and_(
            Post.is_deleted.is_(False),
            Post.is_archived.is_(False),
            or_(Post.audience == "public", and_(Post.audience == "friends", is_friend)),
        ),
    )


def get_visible_post_or_404(db: Session, post_id: int, viewer_id: int, detail: str = "Post not found") -> Post:
    """Load a post the viewer may see. Hidden posts get the same 404 as missing ones."""
    post = db.get(Post, post_id)
    if post is None or not can_view_post(db, post, viewer_id):
        raise HTTPException(status_code=404, detail=detail)
    return post
