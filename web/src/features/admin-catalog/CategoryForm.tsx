import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { ChangesLink } from "@/features/admin-change/ChangesLink";
import type { Category } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { SelectField, TextField } from "@/shared/components/FormField";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { showToast } from "@/shared/components/toast-store";
import { makeTextRules } from "@/shared/form/form-rules";
import { LeaveGuard, SAVED_STATE } from "@/shared/form/LeaveGuard";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { readWholeNumber } from "@/shared/form/whole-number";
import { formatNumber } from "@/shared/format/format-value";
import { useDefaultLanguage, useLanguage } from "@/shared/language/use-language";
import { createCategory, deleteCategory, updateCategory, useReloadCatalog } from "./admin-catalog-api";
import {
  CATEGORY_FIELDS,
  LARGEST_POSITION,
  makeCategoryValues,
  makeChangeBody,
  makeCreateBody,
  type CategoryValues,
} from "./category-form";
import { makeCategorySlug, MAX_SLUG_LENGTH, SLUG_PATTERN } from "./category-slug";
import { CategoryOptions } from "./CategoryOptions";
import { DeleteButton } from "./DeleteButton";
import { PRODUCT_LIMITS } from "./product-form";
import { TextPairFields } from "./TextPairFields";

type CategoryFormProps = {
  /** Without it, a new category is created. */
  loadedCategory?: Category;
  categoryItems: Category[];
};

export function CategoryForm({ loadedCategory, categoryItems }: CategoryFormProps) {
  const { texts, translate, languageCode } = useLanguage();
  const nameField = `name.${useDefaultLanguage()}` as const;
  const navigate = useNavigate();
  const reloadCatalog = useReloadCatalog();
  // What the form was filled with: changes are measured against it.
  const [savedCategory] = useState(loadedCategory);
  const { register, handleSubmit, setError, setValue, getValues, formState } = useForm<CategoryValues>({
    defaultValues: makeCategoryValues(loadedCategory),
  });
  const { errors: fieldErrors } = formState;

  // Only two levels: a parent must be a top category, and one with children stays on top.
  const hasChildren = categoryItems.some((otherCategory) => otherCategory.parent_id === savedCategory?.id);
  const parentItems = categoryItems.filter(
    (otherCategory) =>
      otherCategory.parent_id === null && otherCategory.id !== savedCategory?.id && !hasChildren,
  );

  const leavePage = async () => {
    await navigate("/categories", { state: SAVED_STATE });
    await reloadCatalog();
  };

  const sendForm = handleSubmit(async (categoryValues) => {
    try {
      if (savedCategory === undefined) {
        await createCategory(makeCreateBody(categoryValues));
      } else {
        const changeBody = makeChangeBody(categoryValues, savedCategory);
        if (changeBody !== undefined) await updateCategory(savedCategory.id, changeBody);
      }
      showToast(texts.adminCatalog.saved);
      await leavePage();
    } catch (thrownError) {
      showFormProblem(thrownError, { setError, fieldNames: CATEGORY_FIELDS, texts });
    }
  });

  /** A new category gets its slug from the name, until somebody writes another one. */
  const suggestSlug = (oldName: string, newName: string) => {
    if (savedCategory !== undefined || getValues("slug") !== makeCategorySlug(oldName)) return;
    setValue("slug", makeCategorySlug(newName), { shouldDirty: true });
  };

  return (
    <>
      {savedCategory !== undefined && (
        <PageHeading title={translate(savedCategory.name)}>
          <ChangesLink targetId={savedCategory.id} />
          <DeleteButton
            explanation={texts.adminCatalog.deleteCategoryText}
            question={texts.adminCatalog.deleteCategoryQuestion}
            refusedText={texts.adminCatalog.categoryInUse}
            onDelete={async () => {
              await deleteCategory(savedCategory.id);
              await leavePage();
            }}
          />
        </PageHeading>
      )}
      <form
        className="flex max-w-3xl flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:p-6"
        noValidate
        onChangeCapture={({ target: changedField }) => {
          if (!(changedField instanceof HTMLInputElement) || changedField.name !== nameField) return;
          suggestSlug(getValues(nameField), changedField.value);
        }}
        onSubmit={sendForm}
      >
        {fieldErrors.root?.formProblem && (
          <NoticeMessage tone="danger">{fieldErrors.root.formProblem.message}</NoticeMessage>
        )}
        <TextPairFields
          fieldName="name"
          label={texts.adminCatalog.name}
          maxLength={PRODUCT_LIMITS.textLength}
          pairErrors={fieldErrors.name}
          register={register}
          savedPair={makeCategoryValues(savedCategory).name}
        />
        <TextField
          error={fieldErrors.slug?.message}
          hint={texts.adminCatalog.slugHint}
          label={texts.adminCatalog.slug}
          {...register("slug", {
            ...makeTextRules(texts, MAX_SLUG_LENGTH),
            validate: (slugText) => SLUG_PATTERN.test(slugText.trim()) || texts.adminCatalog.wrongSlug,
          })}
        />
        <SelectField
          error={fieldErrors.parent_id?.message}
          hint={hasChildren ? texts.adminCatalog.parentHint : undefined}
          label={texts.adminCatalog.parentCategory}
          {...register("parent_id")}
        >
          <option value="">{texts.adminCatalog.noParent}</option>
          <CategoryOptions categoryItems={parentItems} />
        </SelectField>
        <TextField
          error={fieldErrors.position?.message}
          hint={texts.adminCatalog.positionHint}
          inputMode="numeric"
          label={texts.adminCatalog.position}
          {...register("position", {
            validate: (numberText) =>
              readWholeNumber(numberText, LARGEST_POSITION) !== undefined ||
              texts.adminCatalog.wrongNumber(formatNumber(LARGEST_POSITION, languageCode)),
          })}
        />
        <ActionButton className="self-start" isBusy={formState.isSubmitting} type="submit">
          {texts.form.save}
        </ActionButton>
      </form>
      <LeaveGuard hasChanges={formState.isDirty} />
    </>
  );
}
