"""Order pushes: a merchant hears about a new order, the buyer hears about a status change."""
import pytest

from app.services import push

TOKEN_ALICE = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]"
TOKEN_BOB = "ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]"
TOKEN_CAROL = "ExponentPushToken[cccccccccccccccccccccc]"

SHIP = {"shipping_name": "Buyer", "shipping_phone": "0123456", "shipping_address": "1 Road", "shipping_city": "Sylhet"}


@pytest.fixture
def sent(monkeypatch):
    """Run pushes inline and capture every Expo request instead of calling the network."""
    calls: list[list[dict]] = []

    def fake_post(_url, payload):
        calls.append(payload)
        return {"data": [{"status": "ok", "id": f"t{i}"} for i, _ in enumerate(payload)]}

    monkeypatch.setattr(push, "run", lambda fn, *a: fn(*a))
    monkeypatch.setattr(push, "_post", fake_post)
    return calls


def items(calls):
    return [item for batch in calls for item in batch]


def register(client, headers, token):
    r = client.post("/api/push/tokens", json={"token": token, "platform": "android"}, headers=headers)
    assert r.status_code == 200, r.text


def open_shop(client, headers, name, product="Widget", price=10):
    assert client.post("/api/shop", json={"name": name}, headers=headers).status_code == 201
    r = client.post(
        "/api/shop/products",
        json={"name": product, "category": "Tools", "price": price, "image_url": "/p.png"},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    return r.json()


def order(client, headers, product_ids):
    r = client.post(
        "/api/shop/orders",
        json={**SHIP, "items": [{"product_id": pid, "quantity": 1} for pid in product_ids]},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    return r.json()


def set_status(client, headers, order_id, status):
    return client.patch(f"/api/shop/merchant/orders/{order_id}/status", json={"status": status}, headers=headers)


def test_new_order_pushes_to_the_merchant_only(client, alice, bob, sent):
    widget = open_shop(client, alice[0], "Alice shop")
    register(client, alice[0], TOKEN_ALICE)
    register(client, bob[0], TOKEN_BOB)
    placed = order(client, bob[0], [widget["id"]])
    got = items(sent)
    assert [g["to"] for g in got] == [TOKEN_ALICE]
    assert got[0]["title"] == "New order"
    assert placed["order_code"] in got[0]["body"]
    assert got[0]["data"] == {"type": "order", "role": "merchant", "orderCode": placed["order_code"]}
    assert got[0]["channelId"] == "shop"


def test_status_change_pushes_to_the_buyer_only(client, alice, bob, sent):
    widget = open_shop(client, alice[0], "Alice shop")
    register(client, alice[0], TOKEN_ALICE)
    register(client, bob[0], TOKEN_BOB)
    placed = order(client, bob[0], [widget["id"]])
    sent.clear()
    assert set_status(client, alice[0], placed["id"], "On the Way").status_code == 200
    got = items(sent)
    assert [g["to"] for g in got] == [TOKEN_BOB]
    assert got[0]["body"] == f"Order {placed['order_code']} is now On the Way"
    assert got[0]["data"] == {"type": "order", "role": "buyer", "orderCode": placed["order_code"]}


def test_setting_the_same_status_again_sends_nothing(client, alice, bob, sent):
    widget = open_shop(client, alice[0], "Alice shop")
    register(client, bob[0], TOKEN_BOB)
    placed = order(client, bob[0], [widget["id"]])
    sent.clear()
    assert set_status(client, alice[0], placed["id"], "Processing").status_code == 200
    assert items(sent) == []


def test_invalid_status_and_foreign_orders_send_nothing(client, alice, bob, carol, sent):
    widget = open_shop(client, alice[0], "Alice shop")
    open_shop(client, carol[0], "Carol shop", product="Gadget")
    register(client, bob[0], TOKEN_BOB)
    placed = order(client, bob[0], [widget["id"]])
    sent.clear()
    assert set_status(client, alice[0], placed["id"], "Teleported").status_code == 400
    assert set_status(client, carol[0], placed["id"], "Delivered").status_code == 403
    assert items(sent) == []


def test_a_merchant_buying_from_their_own_shop_is_not_notified(client, alice, sent):
    widget = open_shop(client, alice[0], "Alice shop")
    register(client, alice[0], TOKEN_ALICE)
    order(client, alice[0], [widget["id"]])
    assert items(sent) == []


def test_an_order_across_two_shops_notifies_each_merchant_once(client, alice, bob, carol, sent):
    a = open_shop(client, alice[0], "Alice shop")
    b = open_shop(client, bob[0], "Bob shop", product="Gadget")
    register(client, alice[0], TOKEN_ALICE)
    register(client, bob[0], TOKEN_BOB)
    register(client, carol[0], TOKEN_CAROL)
    order(client, carol[0], [a["id"], b["id"]])
    assert sorted(g["to"] for g in items(sent)) == sorted([TOKEN_ALICE, TOKEN_BOB])


def test_previews_off_hides_the_order_code(client, alice, bob, sent):
    widget = open_shop(client, alice[0], "Alice shop")
    register(client, alice[0], TOKEN_ALICE)
    assert client.patch("/api/user/settings", json={"notification_previews": False}, headers=alice[0]).status_code == 200
    placed = order(client, bob[0], [widget["id"]])
    got = items(sent)
    assert len(got) == 1
    assert placed["order_code"] not in got[0]["body"]
    assert got[0]["body"] == "Open Gather to see it"


def test_people_without_a_device_cause_no_request(client, alice, bob, sent):
    widget = open_shop(client, alice[0], "Alice shop")
    order(client, bob[0], [widget["id"]])
    assert sent == []


def test_dispatch_ignores_unknown_orders_and_kinds(sent):
    push.dispatch_order_event("new_order", 999999)
    push.dispatch_order_event("something_else", 1)
    assert sent == []
