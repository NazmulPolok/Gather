"""Server-side pricing, order visibility, merchant scoping, courier webhooks, and honest money features."""
import pytest

SHIP = {"shipping_name": "Buyer", "shipping_phone": "0123456", "shipping_address": "1 Road", "shipping_city": "Sylhet"}


def _shop_with_product(client, headers, name="Shop", product="Widget", price=10):
    assert client.post("/api/shop", json={"name": name}, headers=headers).status_code == 201
    r = client.post("/api/shop/products", json={"name": product, "category": "Tools", "price": price, "image_url": "/p.png"}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def _order(client, headers, items):
    return client.post("/api/shop/orders", json={**SHIP, "items": items}, headers=headers)


def test_client_price_is_ignored(client, alice, bob):
    widget = _shop_with_product(client, alice[0])
    r = _order(client, bob[0], [{"product_id": widget["id"], "product_name": "Widget", "price": 0.01, "quantity": 2}])
    assert r.status_code == 201
    assert r.json()["items"][0]["price"] == 10
    assert r.json()["total_amount"] == 29.99  # 2 x 10 + 9.99 shipping


def test_free_shipping_over_threshold_and_lines_merged(client, alice, bob):
    widget = _shop_with_product(client, alice[0], price=30)
    r = _order(client, bob[0], [{"product_id": widget["id"], "quantity": 1}, {"product_id": widget["id"], "quantity": 1}])
    assert r.json()["total_amount"] == 60.0
    assert len(r.json()["items"]) == 1 and r.json()["items"][0]["quantity"] == 2


@pytest.mark.parametrize("items,expected", [
    ([{"product_id": 1, "quantity": 0}], 422),
    ([{"product_id": 1, "quantity": -3}], 422),
    ([{"product_id": 1, "quantity": 101}], 422),
    ([{"product_id": 1, "quantity": 60}, {"product_id": 1, "quantity": 60}], 400),
    ([{"product_name": "Widget", "price": 1, "quantity": 1}], 400),
    ([{"product_id": 999999, "quantity": 1}], 400),
])
def test_invalid_order_items_rejected(client, alice, bob, items, expected):
    _shop_with_product(client, alice[0])  # product id 1
    assert _order(client, bob[0], items).status_code == expected


def test_out_of_stock_rejected(client, alice, bob):
    widget = _shop_with_product(client, alice[0])
    client.patch(f"/api/shop/products/{widget['id']}", json={"in_stock": False}, headers=alice[0])
    assert _order(client, bob[0], [{"product_id": widget["id"], "quantity": 1}]).status_code == 400


@pytest.fixture
def placed(client, alice, bob, carol):
    """Alice sells a Widget, Bob runs a shop with a same-named Widget, Carol buys Alice's."""
    widget = _shop_with_product(client, alice[0], name="Alice shop")
    _shop_with_product(client, bob[0], name="Bob shop")
    r = _order(client, carol[0], [{"product_id": widget["id"], "quantity": 1}])
    return r.json()["order_code"]


def test_order_tracking_visibility(client, alice, bob, carol, placed):
    assert client.get(f"/api/shop/orders/{placed}/tracking", headers=carol[0]).status_code == 200
    assert client.get(f"/api/shop/orders/{placed}/tracking", headers=alice[0]).status_code == 200
    assert client.get(f"/api/shop/orders/{placed}/tracking", headers=bob[0]).status_code == 404
    assert client.get("/api/shop/orders/ORD-NOPE0000/tracking", headers=carol[0]).status_code == 404


def test_tracking_contains_only_real_data(client, carol, placed):
    t = client.get(f"/api/shop/orders/{placed}/tracking", headers=carol[0]).json()
    assert t["courier_name"] == "Not assigned yet" and t["tracking_id"] == "Not assigned yet"
    assert [c["title"] for c in t["checkpoints"]] == ["Order placed"]
    assert t["destination_city"] == "Sylhet"


def test_merchants_only_see_their_own_orders(client, alice, bob, placed):
    assert client.get("/api/shop/merchant/orders", headers=bob[0]).json() == []
    assert len(client.get("/api/shop/merchant/orders", headers=alice[0]).json()) == 1


def test_courier_webhook_scoped_to_its_shop(client, alice, bob, placed):
    bob_token = client.post("/api/shop/merchant/couriers", json={"provider_name": "Bob Courier"}, headers=bob[0]).json()["webhook_token"]
    alice_token = client.post("/api/shop/merchant/couriers", json={"provider_name": "Alice Courier"}, headers=alice[0]).json()["webhook_token"]
    assert client.post(f"/api/shop/couriers/webhook/{bob_token}", json={"order_code": placed, "status": "Delivered"}).status_code == 404
    assert client.post(f"/api/shop/couriers/webhook/{alice_token}", json={"order_code": placed, "status": "On the Way"}).status_code == 200


def test_payouts_and_coupons_are_not_faked(client, alice, bob):
    _shop_with_product(client, alice[0])
    r = client.post("/api/shop/merchant/payouts", json={"amount": 50, "payout_method": "bank", "account_number": "1"}, headers=alice[0])
    assert r.status_code == 501
    c = client.post("/api/shop/coupons/validate", json={"code": "SAVE20", "cart_subtotal": 100}, headers=bob[0]).json()
    assert c["is_valid"] is False and c["final_total"] == 100
