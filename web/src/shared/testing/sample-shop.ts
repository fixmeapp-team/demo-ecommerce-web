import type { Cart, CartItem, Category, Product, User } from "@/shared/api/contract-models";

const SAMPLE_TIME = "2026-12-05T08:30:00Z";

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
    name: { vi: "Loa", en: "Speaker" },
    description: { vi: "Loa nhỏ.", en: "A small speaker." },
    price: 1_990_000,
    currency: "VND",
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
  const { quantity = 1, unit_price: unitPrice = 100_000, product_id: productId = "product-1" } = changedPart;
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
  const totalPrice = cartItems.reduce((runningTotal, cartItem) => runningTotal + cartItem.line_total, 0);
  return {
    items: cartItems,
    item_count: cartItems.reduce((runningCount, cartItem) => runningCount + cartItem.quantity, 0),
    currency: "VND",
    subtotal: totalPrice,
    total: totalPrice,
  };
}
