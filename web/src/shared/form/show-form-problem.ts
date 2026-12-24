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
  /** What the API puts before some of the names, such as `listings.0.`. */
  fieldPrefix?: string;
};

/** Shows the API's field errors at their fields, and everything else above the form. */
export function showFormProblem<FormValues extends FieldValues>(
  thrownError: unknown,
  { setError, fieldNames, texts, fieldPrefix = "" }: FormProblemOptions<FormValues>,
) {
  const fieldErrors = thrownError instanceof ApiProblem ? thrownError.fieldErrors : [];
  const unknownMessages: string[] = [];
  let hasFocusedField = false;
  for (const fieldError of fieldErrors) {
    const fieldName = fieldNames.find((knownName) =>
      [knownName, `${fieldPrefix}${knownName}`].includes(fieldError.field),
    );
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
