import type { AdminProduct, CreateProductRequest, UpdateProductRequest } from "@/shared/api/contract-models";
import { emptyToNull } from "@/shared/form/form-rules";
import { readWholeNumber } from "@/shared/form/whole-number";
import { makeTextPair, pickChangedFields, pickChangedTexts, type TextPair } from "./changed-fields";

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
  name: TextPair;
  description: TextPair;
  price: string;
  stock_quantity: string;
  image_url: string;
  is_active: boolean;
};

export const PRODUCT_FIELDS = [
  "category_id",
  "sku",
  "name.vi",
  "name.en",
  "description.vi",
  "description.en",
  "price",
  "stock_quantity",
  "image_url",
  "is_active",
] as const;

export function makeProductValues(savedProduct?: AdminProduct): ProductValues {
  return {
    category_id: savedProduct?.category_id ?? "",
    sku: savedProduct?.sku ?? "",
    name: makeTextPair(savedProduct?.name),
    description: makeTextPair(savedProduct?.description),
    price: savedProduct === undefined ? "" : String(savedProduct.price),
    stock_quantity: savedProduct === undefined ? "" : String(savedProduct.stock_quantity),
    image_url: savedProduct?.image_url ?? "",
    is_active: savedProduct?.is_active ?? true,
  };
}

/** The fields that are not texts in two languages. The rules of the form have checked the numbers. */
function readPlainFields(productValues: ProductValues) {
  return {
    category_id: productValues.category_id,
    sku: productValues.sku.trim(),
    price: readWholeNumber(productValues.price, PRODUCT_LIMITS.largestPrice) ?? 0,
    stock_quantity: readWholeNumber(productValues.stock_quantity, PRODUCT_LIMITS.largestStock) ?? 0,
    image_url: emptyToNull(productValues.image_url),
    is_active: productValues.is_active,
  };
}

const NO_TEXTS: TextPair = { vi: "", en: "" };

export function makeCreateBody(productValues: ProductValues): CreateProductRequest {
  const newDescription = pickChangedTexts(productValues.description, NO_TEXTS);
  return {
    ...readPlainFields(productValues),
    currency: "VND",
    name: { vi: productValues.name.vi.trim(), ...pickChangedTexts(productValues.name, NO_TEXTS) },
    ...(newDescription === undefined ? {} : { description: newDescription }),
  };
}

/** `undefined` when nothing has changed. */
export function makeChangeBody(
  productValues: ProductValues,
  savedProduct: AdminProduct,
): UpdateProductRequest | undefined {
  const savedValues = makeProductValues(savedProduct);
  const newName = pickChangedTexts(productValues.name, savedValues.name);
  const newDescription = pickChangedTexts(productValues.description, savedValues.description);
  const changeBody: UpdateProductRequest = {
    ...pickChangedFields(readPlainFields(productValues), readPlainFields(savedValues)),
    ...(newName === undefined ? {} : { name: newName }),
    ...(newDescription === undefined ? {} : { description: newDescription }),
  };
  return Object.keys(changeBody).length === 0 ? undefined : changeBody;
}

export function isImageAddress(addressText: string): boolean {
  return URL.canParse(addressText) && /^https?:\/\//i.test(addressText);
}
