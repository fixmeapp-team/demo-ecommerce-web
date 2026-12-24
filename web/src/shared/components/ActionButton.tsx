import type { ComponentProps, MouseEvent } from "react";
import { Link } from "react-router";
import { joinClasses } from "./join-classes";

type ButtonLook = "primary" | "secondary" | "danger" | "plain";

const BASE_CLASSES =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 font-medium transition-colors";

const LOOK_CLASS_MAP: Record<ButtonLook, string> = {
  primary: "bg-brand text-white hover:bg-brand-strong",
  secondary: "border border-line-strong bg-surface hover:bg-brand-soft",
  danger: "bg-danger text-white hover:bg-danger-strong",
  plain: "text-brand underline underline-offset-4 hover:text-brand-strong",
};

type ActionButtonProps = ComponentProps<"button"> & {
  look?: ButtonLook;
  /** The action is running: further clicks do nothing. The button keeps the focus. */
  isBusy?: boolean;
};

export function ActionButton(buttonProps: ActionButtonProps) {
  const {
    look = "primary",
    isBusy = false,
    className,
    onClick,
    type = "button",
    ...otherProps
  } = buttonProps;
  const handleClick = (clickEvent: MouseEvent<HTMLButtonElement>) => {
    if (isBusy) clickEvent.preventDefault();
    else onClick?.(clickEvent);
  };
  return (
    <button
      {...otherProps}
      aria-disabled={isBusy || undefined}
      className={joinClasses(
        BASE_CLASSES,
        LOOK_CLASS_MAP[look],
        "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-progress aria-disabled:opacity-60",
        className,
      )}
      type={type}
      onClick={handleClick}
    />
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { look?: ButtonLook };

/** Goes to another page, but looks like a button. */
export function ButtonLink({ look = "primary", className, ...linkProps }: ButtonLinkProps) {
  return <Link {...linkProps} className={joinClasses(BASE_CLASSES, LOOK_CLASS_MAP[look], className)} />;
}
