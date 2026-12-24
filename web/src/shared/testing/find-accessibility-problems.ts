import axe from "axe-core";

/** Broken accessibility rules, as text. Colors are not checked: the fake browser does not draw. */
export async function findAccessibilityProblems(pageElement: Element): Promise<string[]> {
  const checkResult = await axe.run(pageElement, { rules: { "color-contrast": { enabled: false } } });
  return checkResult.violations.map(
    (brokenRule) => `${brokenRule.id}: ${brokenRule.nodes.map((brokenNode) => brokenNode.html).join(" | ")}`,
  );
}
