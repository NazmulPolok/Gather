from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class ShopCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    tagline: str | None = Field(None, max_length=255)
    category: str = Field("Electronics", max_length=64)
    description: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    city: str | None = "Dhaka"
    logo_url: str | None = None
    banner_gradient: str | None = None
    cover_url: str | None = None
    return_policy: str | None = "7 Days Replacement Warranty & 100% Genuine Guarantee"


class ShopUpdate(BaseModel):
    name: str | None = None
    tagline: str | None = None
    category: str | None = None
    description: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    city: str | None = None
    logo_url: str | None = None
    banner_gradient: str | None = None
    cover_url: str | None = None
    return_policy: str | None = None


class ShopResponse(BaseModel):
    id: int
    owner_id: int
    owner_username: str
    name: str
    slug: str
    tagline: str | None = None
    category: str
    description: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    city: str | None = None
    logo_url: str | None = None
    banner_gradient: str | None = None
    cover_url: str | None = None
    return_policy: str | None = None
    rating: float = 5.0
    reviews_count: int = 0
    status: str = "active"
    created_at: datetime
    products_count: int = 0

    model_config = ConfigDict(from_attributes=True)


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    category: str = Field(..., max_length=64)
    price: float = Field(..., gt=0)
    original_price: float | None = None
    badge: str | None = None
    description: str | None = None
    image_url: str = Field(..., max_length=512)
    in_stock: bool = True


class ProductUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    price: float | None = None
    original_price: float | None = None
    badge: str | None = None
    description: str | None = None
    image_url: str | None = None
    in_stock: bool | None = None


class ProductResponse(BaseModel):
    id: int
    shop_id: int | None = None
    shop_name: str | None = None
    name: str
    category: str
    price: float
    original_price: float | None = None
    rating: float = 5.0
    reviews_count: int = 0
    badge: str | None = None
    description: str | None = None
    image_url: str
    in_stock: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class OrderItemInput(BaseModel):
    product_id: int | None = None
    quantity: int = Field(default=1, ge=1, le=100)
    # Ignored by the server (prices and names are read from the product); kept for older clients.
    product_name: str | None = None
    price: float | None = None
    image_url: str | None = None


class OrderItemResponse(BaseModel):
    id: int
    product_id: int | None = None
    product_name: str
    price: float
    quantity: int
    image_url: str | None = None

    model_config = ConfigDict(from_attributes=True)


class OrderCreate(BaseModel):
    shipping_name: str = Field(..., min_length=2, max_length=100)
    shipping_phone: str = Field(..., min_length=5, max_length=50)
    shipping_address: str = Field(..., min_length=3, max_length=255)
    shipping_city: str = Field(..., min_length=2, max_length=100)
    payment_method: str = Field("cod", max_length=32)
    items: list[OrderItemInput] = Field(..., min_length=1)


class OrderResponse(BaseModel):
    id: int
    order_code: str
    user_id: int
    total_amount: float
    shipping_name: str
    shipping_phone: str
    shipping_address: str
    shipping_city: str
    payment_method: str
    status: str
    created_at: datetime
    items: list[OrderItemResponse] = []

    model_config = ConfigDict(from_attributes=True)


class OrderStatusUpdate(BaseModel):
    status: str = Field(..., max_length=32)


class MerchantOrderItemResponse(BaseModel):
    id: int
    product_id: int | None = None
    product_name: str
    price: float
    quantity: int
    image_url: str | None = None
    description: str | None = None

    model_config = ConfigDict(from_attributes=True)


class MerchantOrderResponse(BaseModel):
    id: int
    order_code: str
    user_id: int
    total_amount: float
    merchant_subtotal: float
    shipping_name: str
    shipping_phone: str
    shipping_address: str
    shipping_city: str
    payment_method: str
    status: str
    created_at: datetime
    items: list[MerchantOrderItemResponse] = []

    model_config = ConfigDict(from_attributes=True)


class MerchantAnalyticsResponse(BaseModel):
    total_orders: int
    total_revenue: float
    processing_count: int
    on_the_way_count: int
    delivered_count: int
    total_products: int


class CouponValidateRequest(BaseModel):
    code: str
    cart_subtotal: float


class CouponValidateResponse(BaseModel):
    is_valid: bool
    code: str
    discount_type: str
    discount_value: float
    min_spend: float
    discount_amount: float
    final_total: float
    message: str


class CourierCheckpoint(BaseModel):
    title: str
    desc: str
    time: str
    done: bool


class CourierTrackingResponse(BaseModel):
    order_code: str
    courier_name: str
    tracking_id: str
    status: str
    destination_city: str
    checkpoints: list[CourierCheckpoint]


class CourierIntegrationCreate(BaseModel):
    provider_name: str = Field(..., min_length=2, max_length=80)
    integration_type: str = Field(default="both", pattern="^(api|webhook|both)$")
    api_base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(default=None, max_length=255)
    api_secret: str | None = Field(default=None, max_length=255)
    outbound_webhook_url: str | None = Field(default=None, max_length=512)
    is_active: bool = True


class CourierIntegrationUpdate(BaseModel):
    provider_name: str | None = Field(default=None, min_length=2, max_length=80)
    integration_type: str | None = Field(default=None, pattern="^(api|webhook|both)$")
    api_base_url: str | None = Field(default=None, max_length=512)
    api_key: str | None = Field(default=None, max_length=255)
    api_secret: str | None = Field(default=None, max_length=255)
    outbound_webhook_url: str | None = Field(default=None, max_length=512)
    is_active: bool | None = None


class CourierIntegrationResponse(BaseModel):
    id: int
    shop_id: int
    provider_name: str
    integration_type: str
    api_base_url: str | None = None
    api_key_masked: str | None = None
    has_api_secret: bool = False
    webhook_token: str
    inbound_webhook_url: str
    outbound_webhook_url: str | None = None
    is_active: bool
    last_synced_at: datetime | None = None
    created_at: datetime


class OrderTrackingPushRequest(BaseModel):
    courier_name: str = Field(..., min_length=2, max_length=80)
    tracking_id: str = Field(..., min_length=2, max_length=100)
    status: str = Field(..., min_length=2, max_length=64)
    location: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=500)


class CourierWebhookPayload(BaseModel):
    order_code: str = Field(..., min_length=2, max_length=32)
    tracking_id: str | None = Field(default=None, max_length=100)
    status: str = Field(..., min_length=2, max_length=64)
    location: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=500)


class PayoutRequest(BaseModel):
    amount: float = Field(..., gt=0)
    payout_method: str = Field(..., max_length=32)
    account_number: str = Field(..., max_length=100)
    bank_name: str | None = None


class PayoutResponse(BaseModel):
    status: str
    reference_id: str
    amount: float
    payout_method: str
    account_number: str
    estimated_arrival: str
    message: str

