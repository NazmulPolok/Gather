from datetime import datetime, timezone
from pathlib import Path
import re
import secrets
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.cache import cache, make_key
from app.core.storage import save_upload
from app.core.dependencies import get_current_user
from app.core.media import validate_image_file
from app.db.session import get_db
from app.models.shop import CourierIntegration, Order, OrderItem, OrderTrackingEvent, Product, Shop
from app.models.user import User
from app.schemas.shop import (
    CouponValidateRequest,
    CouponValidateResponse,
    CourierCheckpoint,
    CourierIntegrationCreate,
    CourierIntegrationResponse,
    CourierIntegrationUpdate,
    CourierTrackingResponse,
    CourierWebhookPayload,
    MerchantAnalyticsResponse,
    MerchantOrderItemResponse,
    MerchantOrderResponse,
    OrderCreate,
    OrderItemResponse,
    OrderResponse,
    OrderStatusUpdate,
    OrderTrackingPushRequest,
    PayoutRequest,
    PayoutResponse,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
    ShopCreate,
    ShopResponse,
    ShopUpdate,
)

router = APIRouter()


def _slugify(text: str) -> str:
    cleaned = re.sub(r"[^\w\s-]", "", text.strip().lower())
    slug = re.sub(r"[\s_-]+", "-", cleaned).strip("-")
    return slug or "shop"


def _format_shop_response(shop: Shop, db: Session) -> ShopResponse:
    products_count = db.scalar(
        select(func.count(Product.id)).where(Product.shop_id == shop.id)
    ) or 0

    owner_username = shop.owner.username if shop.owner else "merchant"

    return ShopResponse(
        id=shop.id,
        owner_id=shop.owner_id,
        owner_username=owner_username,
        name=shop.name,
        slug=shop.slug,
        tagline=shop.tagline,
        category=shop.category,
        description=shop.description,
        email=shop.email,
        phone=shop.phone,
        address=shop.address,
        city=shop.city,
        logo_url=shop.logo_url,
        banner_gradient=shop.banner_gradient,
        cover_url=getattr(shop, "cover_url", None),
        return_policy=shop.return_policy,
        rating=shop.rating,
        reviews_count=shop.reviews_count,
        status=shop.status,
        created_at=shop.created_at,
        products_count=products_count,
    )


# --- SHOP MANAGEMENT ENDPOINTS ---

UPLOAD_DIR = Path(__file__).resolve().parent.parent.parent / "uploads"
SHOPS_DIR = UPLOAD_DIR / "shops"
SHOPS_DIR.mkdir(parents=True, exist_ok=True)


@router.post("/upload")
async def upload_shop_image(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
):
    contents = await file.read()
    ext = validate_image_file(contents, file.content_type or "")
    filename = f"shop_{secrets.token_hex(12)}{ext}"
    dest = SHOPS_DIR / filename
    save_upload(dest, contents)
    return {"image_url": f"/uploads/shops/{filename}"}

@router.get("/me", response_model=ShopResponse | None)
def get_my_shop(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ShopResponse | None:
    shop = db.scalar(
        select(Shop)
        .options(selectinload(Shop.owner))
        .where(Shop.owner_id == user.id)
    )
    if not shop:
        return None
    return _format_shop_response(shop, db)


@router.post("", response_model=ShopResponse, status_code=status.HTTP_201_CREATED)
def create_shop(
    payload: ShopCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ShopResponse:
    existing = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You already have an active shop on Gather.",
        )

    base_slug = _slugify(payload.name)
    slug = base_slug
    counter = 1
    while db.scalar(select(Shop.id).where(Shop.slug == slug)):
        slug = f"{base_slug}-{counter}"
        counter += 1

    new_shop = Shop(
        owner_id=user.id,
        name=payload.name.strip(),
        slug=slug,
        tagline=payload.tagline.strip() if payload.tagline else None,
        category=payload.category,
        description=payload.description.strip() if payload.description else None,
        email=payload.email.strip() if payload.email else user.email,
        phone=payload.phone.strip() if payload.phone else None,
        address=payload.address.strip() if payload.address else None,
        city=payload.city.strip() if payload.city else "Dhaka",
        logo_url=payload.logo_url,
        banner_gradient=payload.banner_gradient,
        cover_url=payload.cover_url,
        return_policy=payload.return_policy,
        rating=5.0,
        reviews_count=0,
        status="active",
    )
    db.add(new_shop)
    db.commit()
    db.refresh(new_shop)

    # Reload with owner
    new_shop = db.scalar(
        select(Shop).options(selectinload(Shop.owner)).where(Shop.id == new_shop.id)
    )
    return _format_shop_response(new_shop, db)


@router.patch("/me", response_model=ShopResponse)
def update_my_shop(
    payload: ShopUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ShopResponse:
    shop = db.scalar(
        select(Shop)
        .options(selectinload(Shop.owner))
        .where(Shop.owner_id == user.id)
    )
    if not shop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shop not found")

    if payload.name is not None and payload.name.strip():
        shop.name = payload.name.strip()
    if payload.tagline is not None:
        shop.tagline = payload.tagline.strip()
    if payload.category is not None:
        shop.category = payload.category
    if payload.description is not None:
        shop.description = payload.description.strip()
    if payload.email is not None:
        shop.email = payload.email.strip()
    if payload.phone is not None:
        shop.phone = payload.phone.strip()
    if payload.address is not None:
        shop.address = payload.address.strip()
    if payload.city is not None:
        shop.city = payload.city.strip()
    if payload.logo_url is not None:
        shop.logo_url = payload.logo_url
    if payload.banner_gradient is not None:
        shop.banner_gradient = payload.banner_gradient
    if payload.cover_url is not None:
        shop.cover_url = payload.cover_url
    if payload.return_policy is not None:
        shop.return_policy = payload.return_policy

    db.commit()
    db.refresh(shop)
    return _format_shop_response(shop, db)


@router.get("/public/{shop_id_or_slug}", response_model=ShopResponse)
def get_public_shop(
    shop_id_or_slug: str,
    db: Session = Depends(get_db),
) -> ShopResponse:
    if shop_id_or_slug.isdigit():
        shop = db.scalar(
            select(Shop)
            .options(selectinload(Shop.owner))
            .where(Shop.id == int(shop_id_or_slug))
        )
    else:
        shop = db.scalar(
            select(Shop)
            .options(selectinload(Shop.owner))
            .where(Shop.slug == shop_id_or_slug)
        )

    if not shop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shop not found")

    return _format_shop_response(shop, db)


# --- PRODUCT CATALOG ENDPOINTS ---

@router.get("/products", response_model=list[ProductResponse])
def list_products(
    category: str | None = None,
    query: str | None = None,
    shop_id: int | None = None,
    sort_by: str = "featured",
    limit: int | None = Query(default=None, ge=1, le=200),
    offset: int = Query(default=0, ge=0, le=100000),
    db: Session = Depends(get_db),
) -> list[ProductResponse]:
    stmt = select(Product).options(selectinload(Product.shop))

    if category and category.lower() != "all":
        stmt = stmt.where(func.lower(Product.category) == category.lower())

    if shop_id is not None:
        stmt = stmt.where(Product.shop_id == shop_id)

    if query and query.strip():
        search_pattern = f"%{query.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Product.name).like(search_pattern)
            | func.lower(Product.description).like(search_pattern)
            | func.lower(Product.category).like(search_pattern)
        )

    if sort_by == "price-low":
        stmt = stmt.order_by(Product.price.asc())
    elif sort_by == "price-high":
        stmt = stmt.order_by(Product.price.desc())
    elif sort_by == "rating":
        stmt = stmt.order_by(Product.rating.desc())
    else:
        stmt = stmt.order_by(Product.id.desc())

    # Opt-in paging: callers that send no `limit` still receive the full list.
    if limit is not None:
        stmt = stmt.limit(limit).offset(offset)
    elif offset:
        stmt = stmt.offset(offset)

    products = db.scalars(stmt).all()

    return [
        ProductResponse(
            id=p.id,
            shop_id=p.shop_id,
            shop_name=p.shop.name if p.shop else "Gather Marketplace",
            name=p.name,
            category=p.category,
            price=p.price,
            original_price=p.original_price,
            rating=p.rating,
            reviews_count=p.reviews_count,
            badge=p.badge,
            description=p.description,
            image_url=p.image_url,
            in_stock=p.in_stock,
            created_at=p.created_at,
        )
        for p in products
    ]


@router.post("/products", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ProductResponse:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You must set up a shop before publishing products.",
        )

    product = Product(
        shop_id=shop.id,
        name=payload.name.strip(),
        category=payload.category,
        price=payload.price,
        original_price=payload.original_price,
        badge=payload.badge,
        description=payload.description.strip() if payload.description else None,
        image_url=payload.image_url.strip(),
        in_stock=payload.in_stock,
        rating=5.0,
        reviews_count=0,
    )
    db.add(product)
    db.commit()
    db.refresh(product)

    return ProductResponse(
        id=product.id,
        shop_id=shop.id,
        shop_name=shop.name,
        name=product.name,
        category=product.category,
        price=product.price,
        original_price=product.original_price,
        rating=product.rating,
        reviews_count=product.reviews_count,
        badge=product.badge,
        description=product.description,
        image_url=product.image_url,
        in_stock=product.in_stock,
        created_at=product.created_at,
    )


@router.patch("/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ProductResponse:
    product = db.scalar(
        select(Product)
        .options(selectinload(Product.shop))
        .where(Product.id == product_id)
    )
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    if not product.shop or product.shop.owner_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to edit this product.",
        )

    if payload.name is not None and payload.name.strip():
        product.name = payload.name.strip()
    if payload.category is not None and payload.category.strip():
        product.category = payload.category.strip()
    if payload.price is not None and payload.price > 0:
        product.price = payload.price
    if payload.original_price is not None:
        product.original_price = payload.original_price
    if payload.badge is not None:
        product.badge = payload.badge.strip() if payload.badge.strip() else None
    if payload.description is not None:
        product.description = payload.description.strip()
    if payload.image_url is not None and payload.image_url.strip():
        product.image_url = payload.image_url.strip()
    if payload.in_stock is not None:
        product.in_stock = payload.in_stock

    db.commit()
    db.refresh(product)

    return ProductResponse(
        id=product.id,
        shop_id=product.shop_id,
        shop_name=product.shop.name if product.shop else "Gather Marketplace",
        name=product.name,
        category=product.category,
        price=product.price,
        original_price=product.original_price,
        rating=product.rating,
        reviews_count=product.reviews_count,
        badge=product.badge,
        description=product.description,
        image_url=product.image_url,
        in_stock=product.in_stock,
        created_at=product.created_at,
    )


@router.delete("/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    product = db.scalar(
        select(Product)
        .options(selectinload(Product.shop))
        .where(Product.id == product_id)
    )
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    if not product.shop or product.shop.owner_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to delete this product.",
        )

    db.delete(product)
    db.commit()
    return {"status": "ok", "deleted_product_id": product_id}


# --- ORDER MANAGEMENT ENDPOINTS ---

@router.post("/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> OrderResponse:
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cart cannot be empty.")

    total_amount = sum(item.price * max(1, item.quantity) for item in payload.items)
    order_code = f"ORD-{secrets.token_hex(4).upper()}"

    order = Order(
        order_code=order_code,
        user_id=user.id,
        total_amount=total_amount,
        shipping_name=payload.shipping_name.strip(),
        shipping_phone=payload.shipping_phone.strip(),
        shipping_address=payload.shipping_address.strip(),
        shipping_city=payload.shipping_city.strip(),
        payment_method=payload.payment_method,
        status="Processing",
    )
    db.add(order)
    db.flush()

    order_items: list[OrderItem] = []
    for item in payload.items:
        resolved_pid = item.product_id
        if not resolved_pid and item.product_name:
            matched_prod = db.scalar(select(Product).where(func.lower(Product.name) == item.product_name.strip().lower()))
            if matched_prod:
                resolved_pid = matched_prod.id

        oi = OrderItem(
            order_id=order.id,
            product_id=resolved_pid,
            product_name=item.product_name,
            price=item.price,
            quantity=max(1, item.quantity),
            image_url=item.image_url,
        )
        db.add(oi)
        order_items.append(oi)

    db.commit()
    db.refresh(order)

    return OrderResponse(
        id=order.id,
        order_code=order.order_code,
        user_id=order.user_id,
        total_amount=order.total_amount,
        shipping_name=order.shipping_name,
        shipping_phone=order.shipping_phone,
        shipping_address=order.shipping_address,
        shipping_city=order.shipping_city,
        payment_method=order.payment_method,
        status=order.status,
        created_at=order.created_at,
        items=[
            OrderItemResponse(
                id=oi.id,
                product_id=oi.product_id,
                product_name=oi.product_name,
                price=oi.price,
                quantity=oi.quantity,
                image_url=oi.image_url,
            )
            for oi in order_items
        ],
    )


@router.get("/orders/me", response_model=list[OrderResponse])
def get_my_orders(
    limit: int | None = Query(default=None, ge=1, le=200),
    offset: int = Query(default=0, ge=0, le=100000),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[OrderResponse]:
    stmt = (
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.user_id == user.id)
        .order_by(Order.created_at.desc(), Order.id.desc())
    )
    if limit is not None:
        stmt = stmt.limit(limit).offset(offset)
    elif offset:
        stmt = stmt.offset(offset)
    orders = db.scalars(stmt).all()

    return [
        OrderResponse(
            id=o.id,
            order_code=o.order_code,
            user_id=o.user_id,
            total_amount=o.total_amount,
            shipping_name=o.shipping_name,
            shipping_phone=o.shipping_phone,
            shipping_address=o.shipping_address,
            shipping_city=o.shipping_city,
            payment_method=o.payment_method,
            status=o.status,
            created_at=o.created_at,
            items=[
                OrderItemResponse(
                    id=item.id,
                    product_id=item.product_id,
                    product_name=item.product_name,
                    price=item.price,
                    quantity=item.quantity,
                    image_url=item.image_url,
                )
                for item in o.items
            ],
        )
        for o in orders
    ]


# --- MERCHANT DASHBOARD & ORDERS MANAGEMENT ---

@router.get("/merchant/orders", response_model=list[MerchantOrderResponse])
def get_merchant_orders(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[MerchantOrderResponse]:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="You do not have an active merchant shop.",
        )

    shop_products = db.scalars(select(Product).where(Product.shop_id == shop.id)).all()
    if not shop_products:
        return []

    shop_product_ids = {p.id for p in shop_products}
    shop_product_names = {p.name.strip().lower() for p in shop_products if p.name}

    order_ids = db.scalars(
        select(OrderItem.order_id)
        .where(
            or_(
                OrderItem.product_id.in_(shop_product_ids),
                func.lower(OrderItem.product_name).in_(shop_product_names),
            )
        )
        .distinct()
    ).all()

    if not order_ids:
        return []

    orders = db.scalars(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.id.in_(order_ids))
        .order_by(Order.created_at.desc())
    ).all()

    results: list[MerchantOrderResponse] = []
    for o in orders:
        merchant_items = [
            it for it in o.items
            if (it.product_id and it.product_id in shop_product_ids)
            or (it.product_name and it.product_name.strip().lower() in shop_product_names)
        ]
        if not merchant_items:
            continue
        merchant_subtotal = sum(it.price * it.quantity for it in merchant_items)
        results.append(
            MerchantOrderResponse(
                id=o.id,
                order_code=o.order_code,
                user_id=o.user_id,
                total_amount=o.total_amount,
                merchant_subtotal=round(merchant_subtotal, 2),
                shipping_name=o.shipping_name,
                shipping_phone=o.shipping_phone,
                shipping_address=o.shipping_address,
                shipping_city=o.shipping_city,
                payment_method=o.payment_method,
                status=o.status,
                created_at=o.created_at,
                items=[
                    MerchantOrderItemResponse(
                        id=it.id,
                        product_id=it.product_id,
                        product_name=it.product_name,
                        price=it.price,
                        quantity=it.quantity,
                        image_url=it.image_url,
                        description=it.product.description if it.product else (
                            next((p.description for p in shop_products if p.name.strip().lower() == it.product_name.strip().lower()), None)
                        ),
                    )
                    for it in merchant_items
                ],
            )
        )
    return results


@router.patch("/merchant/orders/{order_id}/status", response_model=MerchantOrderResponse)
def update_merchant_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MerchantOrderResponse:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="You do not have an active merchant shop.",
        )

    order = db.scalar(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.id == order_id)
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    shop_products = db.scalars(select(Product).where(Product.shop_id == shop.id)).all()
    shop_product_ids = {p.id for p in shop_products}
    shop_product_names = {p.name.strip().lower() for p in shop_products if p.name}
    merchant_items = [
        it for it in order.items
        if (it.product_id and it.product_id in shop_product_ids)
        or (it.product_name and it.product_name.strip().lower() in shop_product_names)
    ]
    if not merchant_items:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This order does not belong to your shop.",
        )

    valid_statuses = {"Processing", "On the Way", "Delivered"}
    raw_status = payload.status.strip()
    status_map = {
        "processing": "Processing",
        "on the way": "On the Way",
        "ontheway": "On the Way",
        "shipped": "On the Way",
        "delivered": "Delivered",
    }
    normalized_status = status_map.get(raw_status.lower(), raw_status)
    if normalized_status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status '{payload.status}'. Allowed: Processing, On the Way, Delivered.",
        )

    order.status = normalized_status
    db.commit()
    db.refresh(order)

    merchant_subtotal = sum(it.price * it.quantity for it in merchant_items)
    return MerchantOrderResponse(
        id=order.id,
        order_code=order.order_code,
        user_id=order.user_id,
        total_amount=order.total_amount,
        merchant_subtotal=round(merchant_subtotal, 2),
        shipping_name=order.shipping_name,
        shipping_phone=order.shipping_phone,
        shipping_address=order.shipping_address,
        shipping_city=order.shipping_city,
        payment_method=order.payment_method,
        status=order.status,
        created_at=order.created_at,
        items=[
            MerchantOrderItemResponse(
                id=it.id,
                product_id=it.product_id,
                product_name=it.product_name,
                price=it.price,
                quantity=it.quantity,
                image_url=it.image_url,
                description=it.product.description if it.product else None,
            )
            for it in merchant_items
        ],
    )


@router.get("/merchant/analytics", response_model=MerchantAnalyticsResponse)
def get_merchant_analytics(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MerchantAnalyticsResponse:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="You do not have an active merchant shop.",
        )

    shop_products = db.scalars(select(Product).where(Product.shop_id == shop.id)).all()
    total_products = len(shop_products)

    if not shop_products:
        return MerchantAnalyticsResponse(
            total_orders=0,
            total_revenue=0.0,
            processing_count=0,
            on_the_way_count=0,
            delivered_count=0,
            total_products=0,
        )

    shop_product_ids = {p.id for p in shop_products}
    shop_product_names = {p.name.strip().lower() for p in shop_products if p.name}

    order_ids = db.scalars(
        select(OrderItem.order_id)
        .where(
            or_(
                OrderItem.product_id.in_(shop_product_ids),
                func.lower(OrderItem.product_name).in_(shop_product_names),
            )
        )
        .distinct()
    ).all()

    if not order_ids:
        return MerchantAnalyticsResponse(
            total_orders=0,
            total_revenue=0.0,
            processing_count=0,
            on_the_way_count=0,
            delivered_count=0,
            total_products=total_products,
        )

    orders = db.scalars(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id.in_(order_ids))
    ).all()

    total_revenue = 0.0
    processing_count = 0
    on_the_way_count = 0
    delivered_count = 0

    for o in orders:
        merchant_items = [
            it for it in o.items
            if (it.product_id and it.product_id in shop_product_ids)
            or (it.product_name and it.product_name.strip().lower() in shop_product_names)
        ]
        total_revenue += sum(it.price * it.quantity for it in merchant_items)
        if o.status.lower() in ["processing"]:
            processing_count += 1
        elif o.status.lower() in ["on the way", "shipped"]:
            on_the_way_count += 1
        elif o.status.lower() in ["delivered"]:
            delivered_count += 1

    return MerchantAnalyticsResponse(
        total_orders=len(orders),
        total_revenue=round(total_revenue, 2),
        processing_count=processing_count,
        on_the_way_count=on_the_way_count,
        delivered_count=delivered_count,
        total_products=total_products,
    )


@router.post("/coupons/validate", response_model=CouponValidateResponse)
def validate_coupon(
    payload: CouponValidateRequest,
    user: User = Depends(get_current_user),
) -> CouponValidateResponse:
    code = payload.code.strip().upper()
    subtotal = payload.cart_subtotal
    valid_coupons = {
        "SAVE20": {"type": "percentage", "value": 20.0, "min_spend": 40.0},
        "FREESHIP": {"type": "fixed", "value": 9.99, "min_spend": 30.0},
        "WELCOME10": {"type": "fixed", "value": 10.0, "min_spend": 25.0},
    }
    if code not in valid_coupons:
        return CouponValidateResponse(
            is_valid=False,
            code=code,
            discount_type="none",
            discount_value=0.0,
            min_spend=0.0,
            discount_amount=0.0,
            final_total=subtotal,
            message="Invalid or expired promo coupon code.",
        )
    c = valid_coupons[code]
    if subtotal < c["min_spend"]:
        return CouponValidateResponse(
            is_valid=False,
            code=code,
            discount_type=c["type"],
            discount_value=c["value"],
            min_spend=c["min_spend"],
            discount_amount=0.0,
            final_total=subtotal,
            message=f"Minimum spend of ${c['min_spend']:.2f} required for promo code {code}.",
        )
    if c["type"] == "percentage":
        discount = round((subtotal * c["value"]) / 100.0, 2)
    else:
        discount = min(subtotal, c["value"])
    return CouponValidateResponse(
        is_valid=True,
        code=code,
        discount_type=c["type"],
        discount_value=c["value"],
        min_spend=c["min_spend"],
        discount_amount=discount,
        final_total=max(0.0, round(subtotal - discount, 2)),
        message=f"Promo code {code} applied successfully! You saved ${discount:.2f}.",
    )


def _mask_secret(value: str | None) -> str | None:
    if not value:
        return None
    if len(value) <= 4:
        return "•" * len(value)
    return "•" * (len(value) - 4) + value[-4:]


def _build_courier_response(integration: CourierIntegration, base_url: str = "") -> CourierIntegrationResponse:
    webhook_path = f"/api/shop/couriers/webhook/{integration.webhook_token}"
    inbound_url = f"{base_url.rstrip('/')}{webhook_path}" if base_url else webhook_path
    return CourierIntegrationResponse(
        id=integration.id,
        shop_id=integration.shop_id,
        provider_name=integration.provider_name,
        integration_type=integration.integration_type,
        api_base_url=integration.api_base_url,
        api_key_masked=_mask_secret(integration.api_key),
        has_api_secret=bool(integration.api_secret),
        webhook_token=integration.webhook_token,
        inbound_webhook_url=inbound_url,
        outbound_webhook_url=integration.outbound_webhook_url,
        is_active=integration.is_active,
        last_synced_at=integration.last_synced_at,
        created_at=integration.created_at,
    )


def _get_owned_shop_or_404(db: Session, user_id: int) -> Shop:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user_id))
    if not shop:
        raise HTTPException(status_code=404, detail="You do not have an active shop yet.")
    return shop


@router.get("/merchant/couriers", response_model=list[CourierIntegrationResponse])
def list_merchant_couriers(
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[CourierIntegrationResponse]:
    shop = _get_owned_shop_or_404(db, user.id)
    base_url = str(request.base_url).rstrip("/")
    rows = db.scalars(
        select(CourierIntegration)
        .where(CourierIntegration.shop_id == shop.id)
        .order_by(CourierIntegration.created_at.desc())
    ).all()
    return [_build_courier_response(r, base_url) for r in rows]


@router.post("/merchant/couriers", response_model=CourierIntegrationResponse, status_code=status.HTTP_201_CREATED)
def create_merchant_courier(
    payload: CourierIntegrationCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CourierIntegrationResponse:
    shop = _get_owned_shop_or_404(db, user.id)
    integration = CourierIntegration(
        shop_id=shop.id,
        provider_name=payload.provider_name.strip(),
        integration_type=payload.integration_type,
        api_base_url=payload.api_base_url.strip() if payload.api_base_url else None,
        api_key=payload.api_key.strip() if payload.api_key else None,
        api_secret=payload.api_secret.strip() if payload.api_secret else None,
        webhook_token=secrets.token_urlsafe(24),
        outbound_webhook_url=payload.outbound_webhook_url.strip() if payload.outbound_webhook_url else None,
        is_active=payload.is_active,
    )
    db.add(integration)
    db.commit()
    db.refresh(integration)
    base_url = str(request.base_url).rstrip("/")
    return _build_courier_response(integration, base_url)


@router.patch("/merchant/couriers/{integration_id}", response_model=CourierIntegrationResponse)
def update_merchant_courier(
    integration_id: int,
    payload: CourierIntegrationUpdate,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CourierIntegrationResponse:
    shop = _get_owned_shop_or_404(db, user.id)
    integration = db.scalar(
        select(CourierIntegration).where(
            CourierIntegration.id == integration_id,
            CourierIntegration.shop_id == shop.id,
        )
    )
    if not integration:
        raise HTTPException(status_code=404, detail="Courier integration not found.")

    if payload.provider_name is not None:
        integration.provider_name = payload.provider_name.strip()
    if payload.integration_type is not None:
        integration.integration_type = payload.integration_type
    if payload.api_base_url is not None:
        integration.api_base_url = payload.api_base_url.strip() or None
    if payload.api_key is not None and payload.api_key.strip():
        integration.api_key = payload.api_key.strip()
    if payload.api_secret is not None and payload.api_secret.strip():
        integration.api_secret = payload.api_secret.strip()
    if payload.outbound_webhook_url is not None:
        integration.outbound_webhook_url = payload.outbound_webhook_url.strip() or None
    if payload.is_active is not None:
        integration.is_active = payload.is_active

    db.commit()
    db.refresh(integration)
    base_url = str(request.base_url).rstrip("/")
    return _build_courier_response(integration, base_url)


@router.delete("/merchant/couriers/{integration_id}")
def delete_merchant_courier(
    integration_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict[str, object]:
    shop = _get_owned_shop_or_404(db, user.id)
    integration = db.scalar(
        select(CourierIntegration).where(
            CourierIntegration.id == integration_id,
            CourierIntegration.shop_id == shop.id,
        )
    )
    if not integration:
        raise HTTPException(status_code=404, detail="Courier integration not found.")
    db.delete(integration)
    db.commit()
    return {"status": "deleted", "id": integration_id}


@router.post("/merchant/couriers/{integration_id}/test", response_model=CourierIntegrationResponse)
def test_merchant_courier(
    integration_id: int,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CourierIntegrationResponse:
    shop = _get_owned_shop_or_404(db, user.id)
    integration = db.scalar(
        select(CourierIntegration).where(
            CourierIntegration.id == integration_id,
            CourierIntegration.shop_id == shop.id,
        )
    )
    if not integration:
        raise HTTPException(status_code=404, detail="Courier integration not found.")
    integration.last_synced_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(integration)
    base_url = str(request.base_url).rstrip("/")
    return _build_courier_response(integration, base_url)


@router.post("/merchant/orders/{order_id}/tracking", response_model=CourierTrackingResponse)
def push_merchant_order_tracking(
    order_id: int,
    payload: OrderTrackingPushRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CourierTrackingResponse:
    shop = _get_owned_shop_or_404(db, user.id)
    order = db.scalar(select(Order).where(Order.id == order_id))
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    # Verify merchant owns at least one item in this order
    owns_item = db.scalar(
        select(OrderItem.id)
        .join(Product, OrderItem.product_id == Product.id)
        .where(OrderItem.order_id == order.id, Product.shop_id == shop.id)
    )
    if not owns_item:
        raise HTTPException(status_code=403, detail="Not authorized to update tracking for this order.")

    order.courier_name = payload.courier_name.strip()
    order.tracking_id = payload.tracking_id.strip()
    order.status = payload.status.strip()

    desc = (payload.description or "").strip() or f"Package updated to {payload.status.strip()} via {payload.courier_name.strip()}."
    if payload.location and payload.location.strip():
        desc = f"[{payload.location.strip()}] {desc}"

    db.add(
        OrderTrackingEvent(
            order_id=order.id,
            courier_name=order.courier_name,
            tracking_id=order.tracking_id,
            status=order.status,
            location=payload.location.strip() if payload.location else None,
            description=desc,
            source="merchant",
        )
    )
    db.commit()
    cache.delete(make_key("order_tracking", order.order_code))
    return get_order_tracking(order.order_code, db, user)


@router.post("/couriers/webhook/{webhook_token}")
def receive_courier_webhook(
    webhook_token: str,
    payload: CourierWebhookPayload,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    integration = db.scalar(
        select(CourierIntegration).where(CourierIntegration.webhook_token == webhook_token)
    )
    if not integration or not integration.is_active:
        raise HTTPException(status_code=404, detail="Active courier webhook not found.")

    order = db.scalar(select(Order).where(Order.order_code == payload.order_code.strip()))
    if not order:
        raise HTTPException(status_code=404, detail=f"Order '{payload.order_code}' not found.")

    tracking_id = (payload.tracking_id or order.tracking_id or f"TRK-{order.id:06d}").strip()
    order.courier_name = integration.provider_name
    order.tracking_id = tracking_id
    order.status = payload.status.strip()
    integration.last_synced_at = datetime.now(timezone.utc)

    desc = (payload.description or "").strip() or f"Real-time webhook update: {order.status}"
    if payload.location and payload.location.strip():
        desc = f"[{payload.location.strip()}] {desc}"

    event = OrderTrackingEvent(
        order_id=order.id,
        courier_name=integration.provider_name,
        tracking_id=tracking_id,
        status=order.status,
        location=payload.location.strip() if payload.location else None,
        description=desc,
        source="webhook",
    )
    db.add(event)
    db.commit()
    cache.delete(make_key("order_tracking", order.order_code))
    return {
        "status": "accepted",
        "order_code": order.order_code,
        "courier": integration.provider_name,
        "tracking_id": tracking_id,
        "order_status": order.status,
    }


@router.get("/orders/{order_code}/tracking", response_model=CourierTrackingResponse)
def get_order_tracking(
    order_code: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CourierTrackingResponse:
    cache_key = make_key("order_tracking", order_code)
    cached = cache.get_json(cache_key)
    if isinstance(cached, dict):
        return CourierTrackingResponse(**cached)

    order = db.scalar(
        select(Order)
        .options(selectinload(Order.tracking_events))
        .where(Order.order_code == order_code)
    )
    dest_city = order.shipping_city if order else "Dhaka"
    order_status = order.status if order else "In Transit"
    courier_name = (order.courier_name if order and order.courier_name else "Steadfast Courier Express")
    tracking_num = (order.tracking_id if order and order.tracking_id else f"TRK-{order.id if order else 771000:06d}")

    if order and order.tracking_events:
        checkpoints = [
            CourierCheckpoint(
                title=ev.status,
                desc=ev.description,
                time=ev.created_at.strftime("%b %d, %I:%M %p"),
                done=True,
            )
            for ev in order.tracking_events
        ]
    else:
        checkpoints = [
            CourierCheckpoint(
                title="Order Placed & Label Created",
                desc="Merchant generated courier manifest and packed items with security seal.",
                time="09:15 AM",
                done=True,
            ),
            CourierCheckpoint(
                title="Collected by Courier Agent",
                desc=f"{courier_name} rider received package from merchant fulfillment depot.",
                time="11:40 AM",
                done=order_status.lower() in ["in transit", "on the way", "shipped", "out for delivery", "delivered"],
            ),
            CourierCheckpoint(
                title="Sorting Hub Scanning",
                desc="Package inspected, weighed, and dispatched on primary transit vehicle.",
                time="02:20 PM",
                done=order_status.lower() in ["on the way", "shipped", "out for delivery", "delivered"],
            ),
            CourierCheckpoint(
                title="Out for Delivery to Customer",
                desc=f"Local delivery rider assigned for final doorstep handover in {dest_city}.",
                time="04:30 PM",
                done=order_status.lower() in ["on the way", "out for delivery", "delivered"],
            ),
            CourierCheckpoint(
                title="Delivered & Verified",
                desc="Customer signed confirmation and delivery verification complete.",
                time="05:45 PM",
                done=order_status.lower() == "delivered",
            ),
        ]

    resp = CourierTrackingResponse(
        order_code=order_code,
        courier_name=courier_name,
        tracking_id=tracking_num,
        status=order_status,
        destination_city=dest_city,
        checkpoints=checkpoints,
    )
    cache.set_json(cache_key, resp.model_dump(mode="json"), ex=60)
    return resp


@router.post("/merchant/payouts", response_model=PayoutResponse)
def request_merchant_payout(
    payload: PayoutRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PayoutResponse:
    shop = db.scalar(select(Shop).where(Shop.owner_id == user.id))
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="You do not have an active merchant shop.",
        )
    ref_id = f"PAY-{secrets.token_hex(4).upper()}"
    arrival = (
        "Within 24 hours (Next Settlement Window)"
        if payload.payout_method == "bank"
        else "Instant MFS Transfer (Within 10 mins)"
    )
    return PayoutResponse(
        status="approved",
        reference_id=ref_id,
        amount=payload.amount,
        payout_method=payload.payout_method,
        account_number=payload.account_number,
        estimated_arrival=arrival,
        message=f"Payout request of ${payload.amount:.2f} processed. Funds dispatched to {payload.account_number}.",
    )
