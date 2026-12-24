import type { Category, CreateCategoryRequest, UpdateCategoryRequest } from "@/shared/api/contract-models";
import { readWholeNumber } from "@/shared/form/whole-number";
import { makeTextPair, pickChangedFields, pickChangedTexts, type TextPair } from "./changed-fields";

/** `position` in the contract. */
export const LARGEST_POSITION = 2_147_483_647;

/** Named as in the contract. `parent_id` is empty for a top category, `position` is what was typed. */
export type CategoryValues = { slug: string; name: TextPair; parent_id: string; position: string };

export const CATEGORY_FIELDS = ["slug", "name.vi", "name.en", "parent_id", "position"] as const;

export function makeCategoryValues(savedCategory?: Category): CategoryValues {
  return {
    slug: savedCategory?.slug ?? "",
    name: makeTextPair(savedCategory?.name),
    parent_id: savedCategory?.parent_id ?? "",
    position: String(savedCategory?.position ?? 0),
  };
}

function readPlainFields(categoryValues: CategoryValues) {
  return {
    slug: categoryValues.slug.trim(),
    parent_id: categoryValues.parent_id === "" ? null : categoryValues.parent_id,
    position: readWholeNumber(categoryValues.position, LARGEST_POSITION) ?? 0,
  };
}

export function makeCreateBody(categoryValues: CategoryValues): CreateCategoryRequest {
  return {
    ...readPlainFields(categoryValues),
    name: {
      vi: categoryValues.name.vi.trim(),
      ...pickChangedTexts(categoryValues.name, { vi: "", en: "" }),
    },
  };
}

/** `undefined` when nothing has changed. */
export function makeChangeBody(
  categoryValues: CategoryValues,
  savedCategory: Category,
): UpdateCategoryRequest | undefined {
  const savedValues = makeCategoryValues(savedCategory);
  const newName = pickChangedTexts(categoryValues.name, savedValues.name);
  const changeBody: UpdateCategoryRequest = {
    ...pickChangedFields(readPlainFields(categoryValues), readPlainFields(savedValues)),
    ...(newName === undefined ? {} : { name: newName }),
  };
  return Object.keys(changeBody).length === 0 ? undefined : changeBody;
}
