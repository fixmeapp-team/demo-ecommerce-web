import { expectNoForeignCode } from "../../support/foreign-code.ts";
import { siteAddress } from "../../support/settings.ts";
import { test } from "../../support/shop-test.ts";

test("the shop runs no scripts of other sites, and nobody can frame it", async ({ page }) => {
  await expectNoForeignCode(page, siteAddress);
});
