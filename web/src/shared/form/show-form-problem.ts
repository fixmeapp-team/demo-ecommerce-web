import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiProblem, describeProblem } from "@/shared/api/api-problem";
import type { InterfaceTexts } from "@/shared/language/text-en";

/** The key of what is wrong with the whole form: `formState.errors.root?.formProblem`. */
export const FORM_PROBLEM = "root.formProblem";

type FormProblemOptions<FormValues extends FieldValues> = {
  setError: UseFormSetError<FormValues>;
  /** The fields of the form, named as in the contract. */
  fieldNames: readonly Path<FormValues>[];
  texts: InterfaceTexts;
  /** For names that differ: takes the API's, returns the form's. */
  renameField?: (apiField: string) => string;
};

/** Shows the API's field errors at their fields, and everything else above the form. */
export function showFormProblem<FormValues extends FieldValues>(
  thrownError: unknown,
  { setError, fieldNames, texts, renameField }: FormProblemOptions<FormValues>,
) {
  const fieldErrors = thrownError instanceof ApiProblem ? thrownError.fieldErrors : [];
  const unknownMessages: string[] = [];
  let hasFocusedField = false;
  for (const fieldError of fieldErrors) {
    const searchedName = renameField?.(fieldError.field) ?? fieldError.field;
    const fieldName = fieldNames.find((knownName) => knownName === searchedName);
    if (fieldName === undefined) {
      unknownMessages.push(fieldError.message);
      continue;
    }
    setError(
      fieldName,
      { type: fieldError.code, message: fieldError.message },
      { shouldFocus: !hasFocusedField },
    );
    hasFocusedField = true;
  }
  if (fieldErrors.length === 0) unknownMessages.push(describeProblem(thrownError, texts));
  if (unknownMessages.length > 0) setError(FORM_PROBLEM, { message: unknownMessages.join(" ") });
}
