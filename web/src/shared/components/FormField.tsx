import { useId, type ComponentProps, type ReactNode } from "react";
import { useLanguage } from "@/shared/language/use-language";
import { joinClasses } from "./join-classes";

type FieldTexts = {
  label: string;
  hint?: string | undefined;
  /** What is wrong with the value. Read out together with the field. */
  error?: string | undefined;
  /** Adds "(optional)" to the label. */
  isOptional?: boolean;
};

const CONTROL_CLASSES =
  "w-full min-h-11 rounded-control border bg-surface px-3 py-2 placeholder:text-ink-soft disabled:opacity-60";

type ControlProps = {
  id: string;
  className: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
};

type FormFieldProps = FieldTexts & {
  className?: string | undefined;
  renderControl: (controlProps: ControlProps) => ReactNode;
};

/** A label, a control, and what to know about it. The other fields are made with this one. */
export function FormField({ label, hint, error, isOptional, className, renderControl }: FormFieldProps) {
  const { texts } = useLanguage();
  const controlId = useId();
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ");
  return (
    <div className={joinClasses("flex flex-col gap-1", className)}>
      <label className="font-medium" htmlFor={controlId}>
        {label}
        {isOptional && <span className="font-normal text-ink-soft"> ({texts.common.optional})</span>}
      </label>
      {renderControl({
        id: controlId,
        className: joinClasses(CONTROL_CLASSES, error ? "border-danger" : "border-line-strong"),
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {hint && (
        <p className="text-sm text-ink-soft" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="text-sm font-medium text-danger" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}

type TextFieldProps = FieldTexts & Omit<ComponentProps<"input">, "id">;

/** Takes the props of `register` of React Hook Form. */
export function TextField({ label, hint, error, isOptional, className, ...inputProps }: TextFieldProps) {
  const fieldTexts = { label, hint, error, ...(isOptional === undefined ? {} : { isOptional }) };
  return (
    <FormField
      {...fieldTexts}
      className={className}
      renderControl={(controlProps) => <input type="text" {...inputProps} {...controlProps} />}
    />
  );
}

type TextAreaFieldProps = FieldTexts & Omit<ComponentProps<"textarea">, "id">;

export function TextAreaField({
  label,
  hint,
  error,
  isOptional,
  className,
  ...areaProps
}: TextAreaFieldProps) {
  const fieldTexts = { label, hint, error, ...(isOptional === undefined ? {} : { isOptional }) };
  return (
    <FormField
      {...fieldTexts}
      className={className}
      renderControl={(controlProps) => <textarea rows={3} {...areaProps} {...controlProps} />}
    />
  );
}

type SelectFieldProps = FieldTexts & Omit<ComponentProps<"select">, "id">;

/** Its options are its children. */
export function SelectField({ label, hint, error, isOptional, className, ...selectProps }: SelectFieldProps) {
  const fieldTexts = { label, hint, error, ...(isOptional === undefined ? {} : { isOptional }) };
  return (
    <FormField
      {...fieldTexts}
      className={className}
      renderControl={(controlProps) => <select {...selectProps} {...controlProps} />}
    />
  );
}

type CheckboxFieldProps = Pick<FieldTexts, "label" | "hint"> & Omit<ComponentProps<"input">, "id" | "type">;

export function CheckboxField({ label, hint, className, ...inputProps }: CheckboxFieldProps) {
  const controlId = useId();
  return (
    <div className={joinClasses("flex items-start gap-3", className)}>
      <input
        {...inputProps}
        aria-describedby={hint ? `${controlId}-hint` : undefined}
        className="mt-0.5 size-5 shrink-0 accent-brand"
        id={controlId}
        type="checkbox"
      />
      <div>
        <label className="font-medium" htmlFor={controlId}>
          {label}
        </label>
        {hint && (
          <p className="text-sm text-ink-soft" id={`${controlId}-hint`}>
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
