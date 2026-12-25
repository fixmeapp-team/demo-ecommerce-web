import type {
  AdminProduct,
  CreateProductRequest,
  Market,
  ProductListing,
  SaveListingRequest,
  UpdateProductRequest,
} from "@/shared/api/contract-models";
import { getPriceLanguage } from "@/features/admin-market/market-list";
import { emptyToNull } from "@/shared/form/form-rules";
import { readMoneyAmount } from "@/shared/form/money-amount";
import { readWholeNumber } from "@/shared/form/whole-number";
import { formatAmount } from "@/shared/format/format-value";
import { pickChangedFields } from "./changed-fields";

export const findListing = (
  { listings }: AdminProduct,
  marketCode: string | undefined,
): ProductListing | undefined => listings.find((productListing) => productListing.market_code === marketCode);

/** Its name in the given market, or else in the first one that it is sold in. */
export const getProductName = (adminProduct: AdminProduct, marketCode?: string): string =>
  (findListing(adminProduct, marketCode) ?? adminProduct.listings[0])?.name ?? adminProduct.sku;

/** `CreateProductRequest` in the contract. */
export const PRODUCT_LIMITS = {
  skuLength: 64,
  textLength: 2000,
  imageLength: 2048,
  largestPrice: 1_000_000_000_000,
  largestStock: 2_147_483_647,
};

/** One market's part of the form. The price is what was typed. */
export type ListingValues = {
  /** Only a new product has this checkbox. */
  is_sold: boolean;
  name: string;
  description: string;
  price: string;
  is_active: boolean;
};

/**
 * Named as in the contract, so that the API's errors find their fields. Numbers are what
 * was typed. A new product has a part for each market. A saved one has a form for its
 * details and another one for each market, with only that one in `listings`.
 */
export type ProductValues = {
  category_id: string;
  sku: string;
  stock_quantity: string;
  image_url: string;
  listings: ListingValues[];
};

export const DETAIL_FIELDS = ["category_id", "sku", "stock_quantity", "image_url"] as const;
export const LISTING_FIELDS = ["name", "description", "price", "is_active"] as const;

export function makeDetailValues(savedProduct?: AdminProduct): ProductValues {
  return {
    category_id: savedProduct?.category_id ?? "",
    sku: savedProduct?.sku ?? "",
    stock_quantity: savedProduct === undefined ? "" : String(savedProduct.stock_quantity),
    image_url: savedProduct?.image_url ?? "",
    listings: [],
  };
}

export function makeListingValues(market: Market, savedListing?: ProductListing): ListingValues {
  return {
    is_sold: savedListing !== undefined,
    name: savedListing?.name ?? "",
    description: savedListing?.description ?? "",
    price:
      savedListing === undefined
        ? ""
        : formatAmount(savedListing.price, savedListing.currency, getPriceLanguage(market)),
    is_active: savedListing?.is_active ?? true,
  };
}

/** `undefined` when the text is no price in the currency of the market. */
export const readPrice = (priceText: string, market: Market): number | undefined =>
  readMoneyAmount(priceText, market.currency, getPriceLanguage(market), PRODUCT_LIMITS.largestPrice);

/** What is the same in every market. The rules of the form have checked the numbers. */
export function readDetailFields(productValues: ProductValues) {
  return {
    category_id: productValues.category_id,
    sku: productValues.sku.trim(),
    stock_quantity: readWholeNumber(productValues.stock_quantity, PRODUCT_LIMITS.largestStock) ?? 0,
    image_url: emptyToNull(productValues.image_url),
  };
}

export function makeListingBody(listingValues: ListingValues, market: Market): SaveListingRequest {
  return {
    name: listingValues.name.trim(),
    description: emptyToNull(listingValues.description),
    price: readPrice(listingValues.price, market) ?? 0,
    currency: market.currency,
    is_active: listingValues.is_active,
  };
}

export function makeCreateBody(productValues: ProductValues, marketItems: Market[]): CreateProductRequest {
  return {
    ...readDetailFields(productValues),
    listings: marketItems.flatMap((market, marketIndex) => {
      const listingValues = productValues.listings[marketIndex];
      return listingValues?.is_sold
        ? [{ market_code: market.code, ...makeListingBody(listingValues, market) }]
        : [];
    }),
  };
}

/** `undefined` when nothing has changed. */
export function makeDetailChanges(
  productValues: ProductValues,
  savedProduct: AdminProduct,
): UpdateProductRequest | undefined {
  const savedFields = readDetailFields(makeDetailValues(savedProduct));
  const changedFields = pickChangedFields(readDetailFields(productValues), savedFields);
  return Object.keys(changedFields).length === 0 ? undefined : changedFields;
}

export function isImageAddress(addressText: string): boolean {
  return URL.canParse(addressText) && /^https?:\/\//i.test(addressText);
}
