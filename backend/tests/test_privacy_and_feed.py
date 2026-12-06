"""Email exposure, user search, and who can see which posts."""
import pytest


def _befriend(client, a, b):
    assert client.post(f"/api/friends/request/{b[1]['id']}", headers=a[0]).status_code == 200
    assert client.post(f"/api/friends/accept/{a[1]['id']}", headers=b[0]).status_code == 200


def test_friend_lists_never_include_email(client, alice, bob, carol):
    _befriend(client, alice, bob)
    others = client.get(f"/api/friends/user/{alice[1]['username']}", headers=carol[0]).json()
    own = client.get("/api/friends", headers=alice[0]).json()
    assert len(others) == 1 and "email" not in others[0]
    assert len(own) == 1 and "email" not in own[0]


def test_own_account_still_has_email(client, alice):
    assert client.get("/api/auth/me", headers=alice[0]).json()["email"] == "alice@gathertest.com"


def test_search_ignores_email_and_ranks_exact_username_first(client, make_user, alice, carol):
    make_user("alice_fan")
    assert client.get("/api/friends/search-users?q=gathertest", headers=carol[0]).json() == []
    results = client.get("/api/friends/search-users?q=alice", headers=carol[0]).json()
    assert results[0]["username"] == "alice"


def test_search_treats_wildcards_literally(client, alice, carol):
    assert client.get("/api/friends/search-users?q=%25", headers=carol[0]).json() == []
    assert client.get("/api/friends/search-users?q=_", headers=carol[0]).json() == []


@pytest.fixture
def alice_posts(client, alice):
    assert client.post("/api/communities", json={"name": "Alice page", "slug": "alicepage"}, headers=alice[0]).status_code == 201
    ids = {}
    for audience in ("public", "friends", "only_me"):
        r = client.post("/api/feed/posts", json={"community_slug": "alicepage", "title": f"{audience} post", "audience": audience}, headers=alice[0])
        assert r.status_code == 201, r.text
        ids[audience] = r.json()["id"]
    archived = client.post("/api/feed/posts", json={"community_slug": "alicepage", "title": "archived post"}, headers=alice[0]).json()["id"]
    client.post(f"/api/feed/posts/{archived}/archive", headers=alice[0])
    ids["archived"] = archived
    return ids


def _profile_titles(client, alice, viewer):
    return sorted(p["title"] for p in client.get(f"/api/feed/users/{alice[1]['username']}/posts", headers=viewer[0]).json())


def test_profile_posts_respect_audience(client, alice, bob, carol, alice_posts):
    _befriend(client, alice, bob)
    assert _profile_titles(client, alice, carol) == ["public post"]
    assert _profile_titles(client, alice, bob) == ["friends post", "public post"]
    assert len(_profile_titles(client, alice, alice)) == 4


@pytest.mark.parametrize("audience", ["friends", "only_me", "archived"])
def test_hidden_posts_are_404_everywhere_for_strangers(client, carol, alice_posts, audience):
    pid = alice_posts[audience]
    codes = [
        client.get(f"/api/feed/posts/{pid}", headers=carol[0]).status_code,
        client.get(f"/api/feed/posts/{pid}/comments", headers=carol[0]).status_code,
        client.post(f"/api/feed/posts/{pid}/comments", json={"content": "x"}, headers=carol[0]).status_code,
        client.post(f"/api/feed/posts/{pid}/react", headers=carol[0]).status_code,
        client.post(f"/api/feed/posts/{pid}/view", headers=carol[0]).status_code,
        client.post(f"/api/feed/posts/{pid}/save", headers=carol[0]).status_code,
        client.post(f"/api/watch/history/{pid}", json={"progress": 10, "last_position_seconds": 1}, headers=carol[0]).status_code,
    ]
    assert set(codes) == {404}, codes


def test_friends_post_visible_to_friend_only(client, alice, bob, alice_posts):
    _befriend(client, alice, bob)
    assert client.get(f"/api/feed/posts/{alice_posts['friends']}", headers=bob[0]).status_code == 200
    assert client.get(f"/api/feed/posts/{alice_posts['only_me']}", headers=bob[0]).status_code == 404


def test_public_post_and_feed_still_work(client, alice, carol, alice_posts):
    assert client.get(f"/api/feed/posts/{alice_posts['public']}", headers=carol[0]).status_code == 200
    titles = [p["title"] for p in client.get("/api/feed", headers=carol[0]).json()]
    assert titles == ["public post"]
