import type {
  AdminMarket,
  AdminProduct,
  AdminSession,
  AdminUser,
  Cart,
  CartItem,
  Category,
  Market,
  Order,
  Product,
  ProductListing,
  User,
} from "@/shared/api/contract-models";

const SAMPLE_TIME = "2026-12-05T08:30:00Z";

export const VIETNAM_MARKET: Market = {
  code: "vn",
  name: "Việt Nam",
  locale: "vi-VN",
  currency: "VND",
  country_code: "VN",
  is_default: true,
};

export const WORLD_MARKET: Market = {
  code: "intl",
  name: "International",
  locale: "en-US",
  currency: "USD",
  country_code: null,
  is_default: false,
};

export const SAMPLE_MARKETS = [VIETNAM_MARKET, WORLD_MARKET];

/** The same markets as admins see them. */
export const ADMIN_MARKETS: AdminMarket[] = SAMPLE_MARKETS.map((market, marketIndex) => ({
  ...market,
  is_active: true,
  position: marketIndex + 1,
  updated_at: SAMPLE_TIME,
}));

/** Sample answers of the API. Pass what matters for the test. */
export function makeCategory(changedPart: Partial<Category> = {}): Category {
  return {
    id: "category-1",
    slug: "am-thanh",
    name: { vi: "Âm thanh", en: "Audio" },
    parent_id: null,
    position: 1,
    created_at: SAMPLE_TIME,
    updated_at: SAMPLE_TIME,
    ...changedPart,
  };
}

export function makeProduct(changedPart: Partial<Product> = {}): Product {
  return {
    id: "product-1",
    category_id: "category-1",
    sku: "SPK-0001",
    name: "Speaker",
    description: "A small speaker.",
    price: 1999,
    currency: "USD",
    is_in_stock: true,
    image_url: null,
    created_at: SAMPLE_TIME,
    updated_at: SAMPLE_TIME,
    ...changedPart,
  };
}

export function makeUser(changedPart: Partial<User> = {}): User {
  return {
    id: "user-1",
    username: null,
    first_name: "An",
    middle_name: "Văn",
    last_name: "Nguyễn",
    email: "an@example.com",
    phone: null,
    phone_country_code: null,
    roles: ["customer"],
    created_at: SAMPLE_TIME,
    updated_at: SAMPLE_TIME,
    ...changedPart,
  };
}

/** A line for a product with the id `product-1`, unless the test says otherwise. */
export function makeCartItem(changedPart: Partial<CartItem> = {}): CartItem {
  const { quantity = 1, unit_price: unitPrice = 1000, product_id: productId = "product-1" } = changedPart;
  const { id, sku, name, image_url } = makeProduct({ id: productId });
  return {
    id: `line-of-${productId}`,
    product_id: productId,
    product: { id, sku, name, image_url },
    quantity,
    unit_price: unitPrice,
    line_total: unitPrice * quantity,
    is_available: true,
    available_quantity: quantity,
    created_at: SAMPLE_TIME,
    ...changedPart,
  };
}

export function makeCart(...cartItems: CartItem[]): Cart {
  const totalPrice = cartItems
    .filter((cartItem) => cartItem.is_available)
    .reduce((runningTotal, cartItem) => runningTotal + cartItem.line_total, 0);
  return {
    market_code: "intl",
    items: cartItems,
    item_count: cartItems.reduce((runningCount, cartItem) => runningCount + cartItem.quantity, 0),
    currency: "USD",
    subtotal: totalPrice,
    total: totalPrice,
  };
}

/** An order of one speaker, waiting for payment. */
export function makeOrder(changedPart: Partial<Order> = {}): Order {
  const { sku } = makeProduct();
  return {
    id: "order-1",
    code: "ORD-2612-0001",
    user_id: "user-1",
    status: "pending_payment",
    market_code: "vn",
    currency: "VND",
    subtotal: 200_000,
    shipping_fee: 0,
    total: 200_000,
    shipping_address: {
      recipient_name: "Nguyễn Văn An",
      phone: "+84901234567",
      address_line_1: "12 Lý Tự Trọng",
      address_line_2: null,
      city: "Hồ Chí Minh",
      region: null,
      postal_code: null,
      country_code: "VN",
    },
    note: null,
    paid_at: null,
    shipped_at: null,
    delivered_at: null,
    canceled_at: null,
    items: [
      {
        id: "item-1",
        product_id: "product-1",
        sku,
        name: "Speaker",
        unit_price: 100_000,
        quantity: 2,
        line_total: 200_000,
      },
    ],
    created_at: SAMPLE_TIME,
    updated_at: SAMPLE_TIME,
    ...changedPart,
  };
}

export function makeListing(changedPart: Partial<ProductListing> = {}): ProductListing {
  return {
    market_code: "vn",
    name: "Loa",
    description: "Loa nhỏ.",
    price: 1_990_000,
    currency: "VND",
    is_active: true,
    created_at: SAMPLE_TIME,
    updated_at: SAMPLE_TIME,
    ...changedPart,
  };
}

export function makeAdminProduct(changedPart: Partial<AdminProduct> = {}): AdminProduct {
  return {
    id: "product-1",
    category_id: "category-1",
    sku: "SPK-0001",
    is_in_stock: true,
    image_url: null,
    category: makeCategory(),
    stock_quantity: 10,
    listings: [makeListing()],
    created_at: SAMPLE_TIME,
    updated_at: SAMPLE_TIME,
    ...changedPart,
  };
}

export function makeAdminUser(changedPart: Partial<AdminUser> = {}): AdminUser {
  return {
    ...makeUser(),
    blocked_at: null,
    blocked_reason: null,
    has_second_step: false,
    order_count: 0,
    ...changedPart,
  };
}

/** An order as admins see it, with its customer. */
export function makeAdminOrder(changedPart: Partial<Order> = {}): Order {
  const { id, first_name, middle_name, last_name, email, phone, phone_country_code } = makeUser();
  return makeOrder({
    customer: { id, first_name, middle_name, last_name, email, phone, phone_country_code },
    ...changedPart,
  });
}

export function makeAdminSession(changedPart: Partial<AdminSession> = {}): AdminSession {
  return {
    user: makeUser({ id: "admin-1", first_name: "Bình", email: "admin@example.com", roles: ["admin"] }),
    next_step: null,
    recovery_codes_left: 10,
    idle_limit_seconds: 1800,
    latest_end_in_seconds: 43_200,
    expires_at: "2026-12-05T09:00:00Z",
    latest_end_at: "2026-12-05T20:30:00Z",
    ...changedPart,
  };
}
