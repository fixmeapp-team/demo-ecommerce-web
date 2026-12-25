import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import type { AxeResults } from "axe-core";

const axeSource = readFileSync(fileURLToPath(import.meta.resolve("axe-core/axe.min.js")), "utf8");

export async function listSeriousProblems(page: Page): Promise<string[]> {
  // Not as a script tag: the pages refuse scripts that are not their own.
  await page.evaluate(axeSource);
  const { violations: foundProblems } = await page.evaluate(() =>
    (globalThis as unknown as { axe: { run: () => Promise<AxeResults> } }).axe.run(),
  );
  return foundProblems
    .filter(({ impact: problemImpact }) => problemImpact === "serious" || problemImpact === "critical")
    .map(({ id: ruleName, nodes: foundNodes }) => `${ruleName}: ${foundNodes[0]?.html ?? ""}`);
}
