import type {
  AdminProduct,
  CreateProductRequest,
  ProductListing,
  SaveListingRequest,
  UpdateProductRequest,
} from "@/shared/api/contract-models";
import { emptyToNull } from "@/shared/form/form-rules";
import { readWholeNumber } from "@/shared/form/whole-number";
import { pickChangedFields } from "./changed-fields";

/** The market whose name and price the form edits. */
export const EDITED_MARKET = "vn";

export const findListing = ({ listings }: AdminProduct): ProductListing | undefined =>
  listings.find((productListing) => productListing.market_code === EDITED_MARKET);

/** A product that is not sold in this market still needs something to be called by. */
export const getProductName = (adminProduct: AdminProduct): string =>
  (findListing(adminProduct) ?? adminProduct.listings[0])?.name ?? adminProduct.sku;

/** `CreateProductRequest` in the contract. */
export const PRODUCT_LIMITS = {
  skuLength: 64,
  textLength: 2000,
  imageLength: 2048,
  largestPrice: 1_000_000_000_000,
  largestStock: 2_147_483_647,
};

/** Named as in the contract, so that the API's errors find their fields. Numbers are what was typed. */
export type ProductValues = {
  category_id: string;
  sku: string;
  stock_quantity: string;
  image_url: string;
  name: string;
  description: string;
  price: string;
  is_active: boolean;
};

export const PRODUCT_FIELDS = [
  "category_id",
  "sku",
  "name",
  "description",
  "price",
  "stock_quantity",
  "image_url",
  "is_active",
] as const;

export function makeProductValues(savedProduct?: AdminProduct): ProductValues {
  const savedListing = savedProduct && findListing(savedProduct);
  return {
    category_id: savedProduct?.category_id ?? "",
    sku: savedProduct?.sku ?? "",
    stock_quantity: savedProduct === undefined ? "" : String(savedProduct.stock_quantity),
    image_url: savedProduct?.image_url ?? "",
    name: savedListing?.name ?? "",
    description: savedListing?.description ?? "",
    price: savedListing === undefined ? "" : String(savedListing.price),
    is_active: savedListing?.is_active ?? true,
  };
}

/** What is the same in every market. The rules of the form have checked the numbers. */
function readSharedFields(productValues: ProductValues) {
  return {
    category_id: productValues.category_id,
    sku: productValues.sku.trim(),
    stock_quantity: readWholeNumber(productValues.stock_quantity, PRODUCT_LIMITS.largestStock) ?? 0,
    image_url: emptyToNull(productValues.image_url),
  };
}

function readListingFields(productValues: ProductValues): SaveListingRequest {
  return {
    name: productValues.name.trim(),
    description: emptyToNull(productValues.description),
    price: readWholeNumber(productValues.price, PRODUCT_LIMITS.largestPrice) ?? 0,
    currency: "VND",
    is_active: productValues.is_active,
  };
}

export function makeCreateBody(productValues: ProductValues): CreateProductRequest {
  return {
    ...readSharedFields(productValues),
    listings: [{ market_code: EDITED_MARKET, ...readListingFields(productValues) }],
  };
}

export type ProductChanges = {
  sharedBody: UpdateProductRequest | undefined;
  /** The whole listing: the API replaces it. */
  listingBody: SaveListingRequest | undefined;
};

/** Each part is `undefined` when nothing in it has changed. */
export function makeProductChanges(productValues: ProductValues, savedProduct: AdminProduct): ProductChanges {
  const savedValues = makeProductValues(savedProduct);
  const sharedBody = pickChangedFields(readSharedFields(productValues), readSharedFields(savedValues));
  const listingBody = readListingFields(productValues);
  const isListingChanged =
    findListing(savedProduct) === undefined ||
    Object.keys(pickChangedFields(listingBody, readListingFields(savedValues))).length > 0;
  return {
    sharedBody: Object.keys(sharedBody).length === 0 ? undefined : sharedBody,
    listingBody: isListingChanged ? listingBody : undefined,
  };
}

export function isImageAddress(addressText: string): boolean {
  return URL.canParse(addressText) && /^https?:\/\//i.test(addressText);
}
