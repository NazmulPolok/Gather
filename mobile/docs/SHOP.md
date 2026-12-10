# Shop (Phase 9)

Customer shopping and merchant tools, built only on what `backend/app/routers/shop.py` really does.

## What is real

| Area | Behavior |
|---|---|
| Catalog | `GET /api/shop/products` (category, search, sort, paging). No single-product endpoint: the detail screen reads the loaded lists, else fetches the newest 200. |
| Cart | Device only, MMKV key `cart:{userId}`. Lines keep a display snapshot; quantities 1 to 100. |
| Checkout | Cash on delivery only. The request carries `product_id` + `quantity` and shipping details. Names and prices are read from the database, so a tampered cart cannot change the price. |
| Shipping | Free when the subtotal is over $50, otherwise $9.99. Shown as an **estimate**; the order's `total_amount` from the server is authoritative. |
| Orders | `GET /api/shop/orders/me`, refreshed every 30 s while the screen is focused and the app is in the foreground. Status stepper: Processing, On the Way, Delivered. |
| Tracking | `GET /api/shop/orders/{code}/tracking`: courier, tracking number and checkpoints exactly as returned; "Not assigned yet" / "No tracking updates yet" when empty. The server caches this for 60 s. |
| Merchant | Shown only when `GET /api/shop/me` returns a shop owned by the signed-in user. Dashboard (server analytics), orders with status changes (optimistic with rollback), products (add, edit, stock toggle, delete, photo upload), shop settings and shop creation. |
| Push | New order to the merchant; status change to the buyer (not for a no-op change, not to yourself). Respects the "message previews" setting. Tap opens the order (buyer) or merchant orders. |
| Share | Product detail "Share to chat" sends the web-compatible marker `🛍️ [Product: NAME \| $PRICE] - IMAGE_URL` as an ordinary message. |

## Deliberately not built

Ratings and reviews (no backend), promo codes (merchant coupons are localStorage on the web), online payment (no gateway), payouts, courier integrations, staff/themes/apps/plan pages (web localStorage only), per-product detail endpoint, order cancellation (none on the server).

## Manual QA script

1. Shop tab: products load; search, category chips and sort change the list; pull to refresh; scroll loads more.
2. Open a product, Add to cart; cart badge updates; kill and reopen the app: cart is still there. Sign in as another user: that user's own cart.
3. Cart: change quantity, remove, see estimated shipping flip to Free above $50.
4. Checkout with empty fields: inline errors. Fill in and Place order: lands on the order screen; cart is empty; order is in My orders.
5. As the merchant (second account, shop created via Open your shop): you get a push for the new order; Orders shows it; mark On the Way: the buyer gets a push and the stepper moves within 30 s.
6. Turn the server off and mark a status: the change rolls back with an error toast.
7. Add a product with a photo; mark out of stock: customers see "Out of stock" and cannot add it. Delete it.
8. Share a product to a chat; open the chat on web: it renders as a product card.
9. Owner opening their own product sees Edit instead of Add to cart.
