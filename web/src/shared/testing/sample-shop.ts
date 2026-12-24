import type { Category, Product, User } from "@/shared/api/contract-models";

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
