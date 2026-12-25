import { makeAdminProduct, makeListing } from "@/shared/testing/sample-shop";
import { makeCategorySlug } from "./category-slug";
import { getProductName, makeCreateBody, makeProductChanges, makeProductValues } from "./product-form";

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
  const noChanges = { sharedBody: undefined, listingBody: undefined };

  it("are none when nothing was changed", () => {
    expect(makeProductChanges(savedValues, savedProduct)).toEqual(noChanges);
    expect(makeProductChanges({ ...savedValues, price: " 1.990.000 " }, savedProduct)).toEqual(noChanges);
  });

  it("hold the shared fields that differ, and the whole listing", () => {
    const newValues = { ...savedValues, image_url: "https://example.com/a.jpg", description: " " };
    expect(makeProductChanges(newValues, savedProduct)).toEqual({
      sharedBody: { image_url: "https://example.com/a.jpg" },
      listingBody: { name: "Loa", description: null, price: 1_990_000, currency: "VND", is_active: true },
    });
  });

  it("remove the picture with null", () => {
    const productWithImage = makeAdminProduct({ image_url: "https://example.com/a.jpg" });
    const newValues = { ...makeProductValues(productWithImage), image_url: "" };
    expect(makeProductChanges(newValues, productWithImage)).toEqual({
      ...noChanges,
      sharedBody: { image_url: null },
    });
  });

  it("add a listing to a product that is only sold abroad", () => {
    const abroadProduct = makeAdminProduct({
      listings: [makeListing({ market_code: "intl", name: "Speaker" })],
    });
    expect(getProductName(abroadProduct)).toBe("Speaker");
    expect(makeProductValues(abroadProduct)).toMatchObject({ name: "", price: "" });
    const newValues = { ...makeProductValues(abroadProduct), name: "Loa", price: "5" };
    expect(makeProductChanges(newValues, abroadProduct).listingBody).toMatchObject({ name: "Loa", price: 5 });
  });
});

it("creates a product without empty texts", () => {
  const newValues = {
    ...makeProductValues(),
    category_id: "category-1",
    sku: " A-1 ",
    price: "0",
    stock_quantity: "3",
    name: " Loa ",
  };
  expect(makeCreateBody(newValues)).toEqual({
    category_id: "category-1",
    sku: "A-1",
    stock_quantity: 3,
    image_url: null,
    listings: [
      { market_code: "vn", name: "Loa", description: null, price: 0, currency: "VND", is_active: true },
    ],
  });
});
