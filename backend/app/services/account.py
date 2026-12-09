"""Account deletion.

Policy (also documented in CODEX.md):

* The account row is kept as an anonymous tombstone ("Deleted user") so other people's conversations,
  and posts and comments in communities, stay intact. Every personal field is removed: email, name,
  username, nickname, avatar (file deleted), password. The password hash is replaced by an unusable
  random one and ``token_version`` is bumped, so no token works and nobody can sign in again.
* Memberships end. Groups the user owned go to another active member (admins first); a group with nobody
  else left is deleted.
* Friendships and blocks, notifications, settings, sessions, push tokens, e2ee keys, community and watch
  data, saved posts and reactions, and the user's shop (products cascade) are deleted.
* Orders the user placed are kept (anonymized with the account) as purchase records.
"""
import secrets

from sqlalchemy import case, delete, or_, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.community import CommunityMember
from app.models.e2ee import CallSession, UserE2EEKey
from app.models.friendship import Friendship
from app.models.group import Group
from app.models.membership import Membership
from app.models.notification import Notification
from app.models.post import PostReaction
from app.models.push import PushToken
from app.models.settings import PostInteraction, SavedPost, UserSession, UserSettings
from app.models.shop import Shop
from app.models.user import User
from app.models.watch import (
    WatchHistory,
    WatchLater,
    WatchPlaylist,
    WatchSubscription,
    WatchSuperThanks,
)


def _leave_all_groups(db: Session, user: User) -> None:
    memberships = db.scalars(select(Membership).where(Membership.user_id == user.id)).all()
    for membership in memberships:
        group = db.get(Group, membership.group_id)
        if group is None:
            continue
        if membership.status == "active" and (membership.role == "admin" or group.owner_id == user.id):
            successor = db.scalar(
                select(Membership)
                .where(
                    Membership.group_id == group.id,
                    Membership.user_id != user.id,
                    Membership.status == "active",
                )
                .order_by(case((Membership.role == "admin", 0), else_=1), Membership.id)
            )
            if successor is None:
                db.delete(group)  # nobody left: the group goes with its messages
                continue
            successor.role = "admin"
            group.owner_id = successor.user_id
        db.delete(membership)
    # Groups owned by the user where they had no active membership row (defensive).
    for group in db.scalars(select(Group).where(Group.owner_id == user.id)).all():
        heir = db.scalar(
            select(Membership).where(
                Membership.group_id == group.id, Membership.user_id != user.id, Membership.status == "active"
            )
        )
        if heir is None:
            db.delete(group)
        else:
            group.owner_id = heir.user_id
    db.flush()


def delete_account(db: Session, user: User) -> str | None:
    """Anonymize and clean up. Returns the old avatar URL so the caller can delete the file."""
    user_id = user.id
    old_avatar = user.avatar_url

    _leave_all_groups(db, user)

    for model, column in (
        (PushToken, PushToken.user_id),
        (UserSettings, UserSettings.user_id),
        (UserSession, UserSession.user_id),
        (UserE2EEKey, UserE2EEKey.user_id),
        (CallSession, CallSession.caller_id),
        (CommunityMember, CommunityMember.user_id),
        (WatchSubscription, WatchSubscription.user_id),
        (WatchHistory, WatchHistory.user_id),
        (WatchLater, WatchLater.user_id),
        (WatchSuperThanks, WatchSuperThanks.sender_id),
        (SavedPost, SavedPost.user_id),
        (PostInteraction, PostInteraction.user_id),
        (PostInteraction, PostInteraction.target_user_id),
        (PostReaction, PostReaction.user_id),
    ):
        db.execute(delete(model).where(column == user_id))
    db.execute(delete(WatchPlaylist).where(WatchPlaylist.user_id == user_id))
    db.execute(
        delete(Notification).where(or_(Notification.user_id == user_id, Notification.actor_id == user_id))
    )
    db.execute(
        delete(Friendship).where(or_(Friendship.requester_id == user_id, Friendship.addressee_id == user_id))
    )
    db.execute(delete(Shop).where(Shop.owner_id == user_id))

    user.email = f"deleted-{user_id}@deleted.invalid"
    user.first_name = "Deleted"
    user.last_name = "user"
    user.username = f"deleted_{user_id}"
    user.nickname = None
    user.avatar_url = None
    user.password_hash = hash_password(secrets.token_urlsafe(48))
    user.is_email_verified = False
    user.token_version += 1
    db.commit()

    return old_avatar
