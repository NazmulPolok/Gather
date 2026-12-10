"""Creates the fixed test data the Maestro flows rely on. Safe to run again (existing records are reused).

    python mobile/e2e/seed.py [http://localhost:8000]

Creates: users `e2e_peer` and `e2e_merchant`, the open space `e2e_space` (owned by the peer), and the
shop `E2E Store` with the product `E2E Mug` (owned by the merchant). Use only against a local or test backend.
"""

import json
import sys
import urllib.error
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000").rstrip("/")
PASSWORD = "E2e-Passw0rd!"


def call(method: str, path: str, body: dict | None = None, token: str | None = None):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(BASE + path, data=data, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            return response.status, json.loads(response.read() or b"null")
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read() or b"null")


def account(username: str, first: str) -> str:
    email = f"{username}@gathertest.com"
    status, body = call(
        "POST",
        "/api/auth/signup",
        {"first_name": first, "last_name": "E2E", "username": username, "email": email, "password": PASSWORD},
    )
    if status >= 400:
        status, body = call("POST", "/api/auth/login", {"email": email, "password": PASSWORD})
    if status >= 400:
        sys.exit(f"cannot sign in as {username}: {status} {body}")
    return body["access_token"]


peer = account("e2e_peer", "Pat")
merchant = account("e2e_merchant", "Mia")

status, _ = call(
    "POST",
    "/api/feed/communities",
    {"name": "E2E Space", "slug": "e2e_space", "description": "Seeded for end-to-end tests", "privacy_type": "public", "join_rule": "open"},
    peer,
)
print("space:", "created" if status < 300 else f"exists or refused ({status})")

status, _ = call("POST", "/api/shop", {"name": "E2E Store", "category": "Electronics"}, merchant)
print("shop:", "created" if status < 300 else f"exists or refused ({status})")
status, products = call("GET", "/api/shop/products?query=E2E%20Mug&limit=5")
if status < 300 and not any(p.get("name") == "E2E Mug" for p in products):
    status, _ = call(
        "POST",
        "/api/shop/products",
        {"name": "E2E Mug", "category": "Home", "price": 12.5, "image_url": "https://example.org/e2e-mug.png", "in_stock": True},
        merchant,
    )
    print("product:", "created" if status < 300 else f"refused ({status})")
else:
    print("product: exists")
print(f"password for both users: {PASSWORD}")
