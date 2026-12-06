import json
import secrets
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.cache import cache, make_key, invalidate_groups_cache
from app.core.storage import UPLOAD_ROOT, save_upload
from app.core.dependencies import get_current_user
from app.core.media import MAX_IMAGE_SIZE, read_upload_limited_sync, safe_delete_upload_file, validate_image_file
from app.db.session import get_db
from app.models.group import Group
from app.models.membership import Membership
from app.models.user import User
from app.schemas.group import GroupCreate, GroupResponse, GroupUpdate, DirectPeerResponse
from app.services.permissions import active_membership, admin_membership
from app.services.visibility import is_blocked_between

router = APIRouter()

UPLOAD_DIR = UPLOAD_ROOT
GROUPS_DIR = UPLOAD_DIR / "groups"
GROUPS_DIR.mkdir(parents=True, exist_ok=True)


def serialize_group(group: Group, current_user_id: int) -> GroupResponse:
    is_archived = False
    is_muted = False
    if group.is_archived_by:
        try:
            archived_list = json.loads(group.is_archived_by)
            is_archived = current_user_id in archived_list
        except Exception:
            pass
    if group.is_muted_by:
        try:
            muted_list = json.loads(group.is_muted_by)
            is_muted = current_user_id in muted_list
        except Exception:
            pass

    direct_peer = None
    display_name = group.name
    display_avatar = group.avatar_url

    if group.group_type == "direct":
        peer_m = next((m for m in group.memberships if m.user_id != current_user_id and m.status == "active"), None)
        if peer_m and peer_m.user:
            pu = peer_m.user
            direct_peer = DirectPeerResponse(
                id=pu.id,
                username=pu.username,
                first_name=pu.first_name,
                last_name=pu.last_name,
                avatar_url=pu.avatar_url,
            )
            display_name = f"{pu.first_name} {pu.last_name}"
            display_avatar = pu.avatar_url

    return GroupResponse(
        id=group.id,
        name=display_name,
        # Direct chats are private 1-to-1 threads: never hand out a code that would let others join.
        invite_code="" if group.group_type == "direct" else group.invite_code,
        owner_id=group.owner_id,
        join_policy=group.join_policy,
        avatar_url=display_avatar,
        group_type=group.group_type,
        disappearing_timer=group.disappearing_timer,
        is_archived=is_archived,
        is_muted=is_muted,
        pinned_message_id=group.pinned_message_id,
        direct_peer=direct_peer,
    )


@router.post("/direct/{peer_id}", response_model=GroupResponse)
def get_or_create_direct_chat(
    peer_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> GroupResponse:
    if peer_id == user.id:
        raise HTTPException(status_code=400, detail="Cannot start direct chat with yourself")

    peer = db.get(User, peer_id)
    if peer is None:
        raise HTTPException(status_code=404, detail="User not found")
    if is_blocked_between(db, user.id, peer.id):
        raise HTTPException(status_code=403, detail="You can't message this person.")

    # Find existing direct group where both are active members
    sub_user = select(Membership.group_id).where(Membership.user_id == user.id, Membership.status == "active")
    sub_peer = select(Membership.group_id).where(Membership.user_id == peer.id, Membership.status == "active")

    existing_query = (
        select(Group)
        .where(
            Group.group_type == "direct",
            Group.id.in_(sub_user),
            Group.id.in_(sub_peer),
        )
        .options(joinedload(Group.memberships).joinedload(Membership.user))
    )
    existing = db.scalars(existing_query).first()
    if existing:
        return serialize_group(existing, user.id)

    # Create new 1-to-1 direct conversation
    new_group = Group(
        name=f"{user.first_name} & {peer.first_name}",
        invite_code=secrets.token_hex(4).upper(),
        owner_id=user.id,
        join_policy="open",
        group_type="direct",
    )
    db.add(new_group)
    db.flush()

    m1 = Membership(group_id=new_group.id, user_id=user.id, role="member", status="active")
    m2 = Membership(group_id=new_group.id, user_id=peer.id, role="member", status="active")
    db.add_all([m1, m2])
    db.commit()
    db.refresh(new_group)

    invalidate_groups_cache(user.id)
    invalidate_groups_cache(peer.id)

    refetched = db.scalars(
        select(Group)
        .where(Group.id == new_group.id)
        .options(joinedload(Group.memberships).joinedload(Membership.user))
    ).first()

    return serialize_group(refetched or new_group, user.id)


@router.post("", response_model=GroupResponse, status_code=status.HTTP_201_CREATED)
def create_group(payload: GroupCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> GroupResponse:
    group = Group(
        name=payload.name,
        invite_code=secrets.token_hex(4).upper(),
        owner_id=user.id,
        join_policy=payload.join_policy,
        group_type=payload.group_type,
    )
    db.add(group)
    db.flush()
    db.add(Membership(group_id=group.id, user_id=user.id, role="admin", status="active"))
    db.commit()
    db.refresh(group)
    invalidate_groups_cache(user.id)
    return serialize_group(group, user.id)


@router.get("", response_model=list[GroupResponse])
def list_groups(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[GroupResponse]:
    cache_key = make_key("user_groups", user.id)
    cached = cache.get_json(cache_key)
    if cached is not None:
        try:
            return [GroupResponse.model_validate(g) for g in cached]
        except Exception:
            pass

    query = (
        select(Group)
        .join(Membership, Group.id == Membership.group_id)
        .where(Membership.user_id == user.id, Membership.status == "active")
        .options(joinedload(Group.memberships).joinedload(Membership.user))
        .order_by(Group.created_at.desc())
    )
    groups = list(db.scalars(query).unique().all())
    result = [serialize_group(g, user.id) for g in groups]
    cache.set_json(cache_key, [r.model_dump(mode="json") for r in result], ex=30)
    return result


@router.get("/{group_id}", response_model=GroupResponse)
def get_group(group_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> GroupResponse:
    active_membership(db, group_id, user.id)
    query = (
        select(Group)
        .where(Group.id == group_id)
        .options(joinedload(Group.memberships).joinedload(Membership.user))
    )
    group = db.scalars(query).first()
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    return serialize_group(group, user.id)


@router.patch("/{group_id}", response_model=GroupResponse)
def update_group(
    group_id: int,
    payload: GroupUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> GroupResponse:
    admin_membership(db, group_id, user.id)
    group = db.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(group, field, value)
    db.commit()
    db.refresh(group)
    invalidate_groups_cache()
    return serialize_group(group, user.id)


@router.post("/{group_id}/avatar", response_model=GroupResponse)
def upload_group_avatar(
    group_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> GroupResponse:
    admin_membership(db, group_id, user.id)
    group = db.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")

    contents = read_upload_limited_sync(file, MAX_IMAGE_SIZE)
    ext = validate_image_file(contents, file.content_type or "")
    filename = f"{secrets.token_hex(16)}{ext}"
    dest = GROUPS_DIR / filename
    save_upload(dest, contents)

    # Clean up previous group avatar if custom file
    safe_delete_upload_file(GROUPS_DIR, group.avatar_url, "/uploads/groups/")

    group.avatar_url = f"/uploads/groups/{filename}"
    db.commit()
    db.refresh(group)
    invalidate_groups_cache()
    return serialize_group(group, user.id)


@router.delete("/{group_id}/avatar", response_model=GroupResponse)
def delete_group_avatar(
    group_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> GroupResponse:
    admin_membership(db, group_id, user.id)
    group = db.get(Group, group_id)
    if group is None:
        raise HTTPException(status_code=404, detail="Group not found")

    safe_delete_upload_file(GROUPS_DIR, group.avatar_url, "/uploads/groups/")
    group.avatar_url = None
    db.commit()
    db.refresh(group)
    invalidate_groups_cache()
    return serialize_group(group, user.id)

