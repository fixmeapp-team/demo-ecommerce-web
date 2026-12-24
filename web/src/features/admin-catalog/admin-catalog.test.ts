import { makeAdminProduct } from "@/shared/testing/sample-shop";
import { makeCategorySlug } from "./category-slug";
import { makeChangeBody, makeCreateBody, makeProductValues } from "./product-form";

it.each([
  ["Điện thoại & Phụ kiện", "dien-thoai-phu-kien"],
  ["  Đồ ĂN -- vặt! ", "do-an-vat"],
  ["Ưu đãi 50%", "uu-dai-50"],
  ["???", ""],
  [`${"a".repeat(99)} b`, "a".repeat(99)],
])("makes a slug of %j", (categoryName, expectedSlug) => {
  expect(makeCategorySlug(categoryName)).toBe(expectedSlug);
});

describe("the changes of a product", () => {
  const savedProduct = makeAdminProduct();
  const savedValues = makeProductValues(savedProduct);

  it("are none when nothing was changed", () => {
    expect(makeChangeBody(savedValues, savedProduct)).toBeUndefined();
    expect(makeChangeBody({ ...savedValues, price: " 1.990.000 " }, savedProduct)).toBeUndefined();
  });

  it("hold only the fields and languages that differ", () => {
    const newValues = {
      ...savedValues,
      price: "1.500.000",
      name: { vi: "Loa", en: "Loudspeaker" },
      image_url: "https://example.com/a.jpg",
      is_active: false,
    };
    expect(makeChangeBody(newValues, savedProduct)).toEqual({
      price: 1_500_000,
      name: { en: "Loudspeaker" },
      image_url: "https://example.com/a.jpg",
      is_active: false,
    });
  });

  it("remove the picture with null", () => {
    const productWithImage = makeAdminProduct({ image_url: "https://example.com/a.jpg" });
    expect(
      makeChangeBody({ ...makeProductValues(productWithImage), image_url: "" }, productWithImage),
    ).toEqual({
      image_url: null,
    });
  });
});

it("creates a product without empty texts", () => {
  const newValues = {
    ...makeProductValues(),
    category_id: "category-1",
    sku: " A-1 ",
    price: "0",
    stock_quantity: "3",
  };
  expect(makeCreateBody({ ...newValues, name: { vi: " Loa ", en: " " } })).toEqual({
    category_id: "category-1",
    sku: "A-1",
    name: { vi: "Loa" },
    price: 0,
    currency: "VND",
    stock_quantity: 3,
    image_url: null,
    is_active: true,
  });
});
