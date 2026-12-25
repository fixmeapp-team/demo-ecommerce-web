import {
  makeAdminProduct,
  makeListing,
  SAMPLE_MARKETS,
  VIETNAM_MARKET,
  WORLD_MARKET,
} from "@/shared/testing/sample-shop";
import { makeCategorySlug } from "./category-slug";
import {
  getProductName,
  makeCreateBody,
  makeDetailChanges,
  makeDetailValues,
  makeListingBody,
  makeListingValues,
  readPrice,
} from "./product-form";

it.each([
  ["Điện thoại & Phụ kiện", "dien-thoai-phu-kien"],
  ["  Đồ ĂN -- vặt! ", "do-an-vat"],
  ["Ưu đãi 50%", "uu-dai-50"],
  ["???", ""],
  [`${"a".repeat(99)} b`, "a".repeat(99)],
])("makes a slug of %j", (categoryName, expectedSlug) => {
  expect(makeCategorySlug(categoryName)).toBe(expectedSlug);
});

const abroadListing = makeListing({ market_code: "intl", name: "Speaker", price: 1999, currency: "USD" });

describe("the changes of a product", () => {
  const savedProduct = makeAdminProduct();
  const savedValues = makeDetailValues(savedProduct);

  it("are none when nothing was changed", () => {
    expect(makeDetailChanges(savedValues, savedProduct)).toBeUndefined();
    expect(makeDetailChanges({ ...savedValues, sku: " SPK-0001 " }, savedProduct)).toBeUndefined();
  });

  it("hold only the fields that differ", () => {
    const newValues = { ...savedValues, image_url: "https://example.com/a.jpg" };
    expect(makeDetailChanges(newValues, savedProduct)).toEqual({ image_url: "https://example.com/a.jpg" });
  });

  it("remove the picture with null", () => {
    const productWithImage = makeAdminProduct({ image_url: "https://example.com/a.jpg" });
    const newValues = { ...makeDetailValues(productWithImage), image_url: "" };
    expect(makeDetailChanges(newValues, productWithImage)).toEqual({ image_url: null });
  });
});

it.each([
  ["19.99", WORLD_MARKET, 1999],
  ["$1,234.50", WORLD_MARKET, 123_450],
  ["19.999", WORLD_MARKET, undefined],
  ["125.000", VIETNAM_MARKET, 125_000],
  ["125000", VIETNAM_MARKET, 125_000],
  ["19.99", VIETNAM_MARKET, undefined],
  ["-1", VIETNAM_MARKET, undefined],
  ["1000000000001", VIETNAM_MARKET, undefined],
])("reads the price %j in %o as %j", (priceText, market, expectedPrice) => {
  expect(readPrice(priceText, market)).toBe(expectedPrice);
});

it("shows a saved price the way that its market writes it, and reads the same back", () => {
  const vietnamValues = makeListingValues(VIETNAM_MARKET, makeListing());
  const abroadValues = makeListingValues(WORLD_MARKET, abroadListing);
  expect([vietnamValues.price, abroadValues.price]).toEqual(["1.990.000", "19.99"]);
  expect(makeListingBody(abroadValues, WORLD_MARKET)).toMatchObject({ price: 1999, currency: "USD" });
});

it("names a product as in the asked market, or else as in the first one", () => {
  const adminProduct = makeAdminProduct({ listings: [makeListing(), abroadListing] });
  expect(getProductName(adminProduct, "intl")).toBe("Speaker");
  expect(getProductName(adminProduct)).toBe("Loa");
  expect(getProductName(makeAdminProduct({ listings: [abroadListing] }), "vn")).toBe("Speaker");
  expect(getProductName(makeAdminProduct({ listings: [] }))).toBe("SPK-0001");
});

it("creates a product only in the chosen markets, without empty texts", () => {
  const newValues = {
    ...makeDetailValues(),
    category_id: "category-1",
    sku: " A-1 ",
    stock_quantity: "3",
    listings: [
      makeListingValues(VIETNAM_MARKET),
      { ...makeListingValues(WORLD_MARKET), is_sold: true, name: " Speaker ", price: "0" },
    ],
  };
  expect(makeCreateBody(newValues, SAMPLE_MARKETS)).toEqual({
    category_id: "category-1",
    sku: "A-1",
    stock_quantity: 3,
    image_url: null,
    listings: [
      { market_code: "intl", name: "Speaker", description: null, price: 0, currency: "USD", is_active: true },
    ],
  });
});
