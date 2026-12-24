/** Joins class names and leaves out the conditions that do not hold. */
export function joinClasses(...classParts: (string | false | undefined)[]): string {
  return classParts.filter(Boolean).join(" ");
}
