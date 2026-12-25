import { screen, waitFor, within } from "@testing-library/react";
import type { AdminChange } from "@/shared/api/contract-models";
import { answerRequest, makeListPage } from "@/shared/testing/fake-api";
import { findAccessibilityProblems } from "@/shared/testing/find-accessibility-problems";
import { renderAdminApp, startAdminTestSession } from "@/shared/testing/render-admin-app";
import { makeAdminUser, makeCategory } from "@/shared/testing/sample-shop";
import { readChangeFilter, writeChangeFilter } from "./change-filter";

const CHANGES_PATH = "/v1/admin/changes";

function makeChange(changedPart: Partial<AdminChange> = {}): AdminChange {
  return {
    id: "change-1",
    action: "product.updated",
    admin: {
      id: "user-9",
      first_name: "An",
      middle_name: null,
      last_name: "Nguyen",
      email: "an@example.com",
    },
    target_type: "product",
    target_id: "product-1",
    target_label: "SPK-1",
    changed_fields: { "price.vn": { old: 5_990_000, new: 5_490_000 } },
    ip_address: "192.0.2.1",
    trace_id: null,
    created_at: "2026-12-24T17:30:00Z",
    ...changedPart,
  };
}

beforeEach(() => {
  startAdminTestSession();
  answerRequest("get", "/v1/admin/categories", makeListPage(makeCategory({ id: "category-7" })));
  answerRequest("get", "/v1/admin/users", makeListPage(makeAdminUser({ id: "user-9" })));
});

it("shows who changed what, with both prices and the local time", async () => {
  answerRequest("get", CHANGES_PATH, makeListPage(makeChange()));
  const { container } = renderAdminApp("/changes");
  const changeList = await screen.findByRole("list", { name: "Change log" });
  expect(changeList).toHaveTextContent(/Product changed: SPK-1/);
  expect(changeList).toHaveTextContent(/December 25, 2026, 12:30\sAM/);
  expect(changeList).toHaveTextContent("(an@example.com) · 192.0.2.1");
  expect(changeList).toHaveTextContent(/Price \(Việt Nam\): before: ₫5,990,000 → now: ₫5,490,000/);
  expect(within(changeList).getByRole("link", { name: "SPK-1" })).toHaveAttribute(
    "href",
    "/products/product-1",
  );
  expect(await findAccessibilityProblems(container)).toEqual([]);
});

it("shows one line for each language that changed, and names instead of ids", async () => {
  answerRequest(
    "get",
    CHANGES_PATH,
    makeListPage(
      makeChange({
        changed_fields: {
          name: { old: { vi: "Loa", en: "Speaker" }, new: { vi: "Loa", en: "Loudspeaker" } },
          category_id: { old: "category-7", new: "category-gone" },
          "is_active.intl": { old: true, new: false },
          "price.intl": { old: null, new: 1999 },
        },
      }),
    ),
  );
  renderAdminApp("/changes");
  const changeList = await screen.findByRole("list", { name: "Change log" });
  expect(changeList).toHaveTextContent("Name (English): before: Speaker → now: Loudspeaker");
  expect(changeList).not.toHaveTextContent("Name (Vietnamese)");
  expect(changeList).toHaveTextContent("Shown in the shop (International): before: yes → now: no");
  expect(changeList).toHaveTextContent("Price (International): before: nothing → now: $19.99");
  expect(changeList).toHaveTextContent(/Category: before: (?!category-7).* → now: category-gone/);
});

it("shows an action, a field and a kind that it does not know as they are", async () => {
  const unknownChange = makeChange({
    action: "coupon.printed",
    admin: null,
    target_type: "coupon",
    target_label: "XMAS",
    changed_fields: { paper: { old: null, new: "A4" } },
  });
  answerRequest("get", CHANGES_PATH, makeListPage(unknownChange));
  renderAdminApp("/changes");
  const changeList = await screen.findByRole("list", { name: "Change log" });
  expect(changeList).toHaveTextContent("coupon.printed: XMAS");
  expect(changeList).toHaveTextContent("Done on the server");
  expect(changeList).toHaveTextContent("paper: before: nothing → now: A4");
  expect(within(changeList).queryByRole("link")).not.toBeInTheDocument();
});

it("folds the many values of something new", async () => {
  const newValues = Object.fromEntries(
    ["sku", "price", "currency", "position", "slug"].map((fieldName) => [fieldName, { old: null, new: 1 }]),
  );
  answerRequest(
    "get",
    CHANGES_PATH,
    makeListPage(makeChange({ action: "product.created", changed_fields: newValues })),
  );
  const { currentUser } = renderAdminApp("/changes");
  await currentUser.click(await screen.findByText("Show 5 values"));
  expect(screen.getByRole("list", { name: "Change log" })).not.toHaveTextContent("before:");
});

it("filters by admin, kind and days, and keeps the filter in the address", async () => {
  const listRequests = answerRequest("get", CHANGES_PATH, makeListPage());
  const { currentUser, getPageAddress } = renderAdminApp("/changes?from=2026-12-01&to=2026-12-05");
  const adminField = await screen.findByLabelText("Who");
  await within(adminField).findByRole("option", { name: /@/ });
  await currentUser.selectOptions(adminField, "user-9");
  await currentUser.selectOptions(screen.getByLabelText("What"), "Orders");
  expect(getPageAddress()).toBe("/changes?type=order&admin=user-9&from=2026-12-01&to=2026-12-05");
  await waitFor(() => {
    const sentQuery = new URL(listRequests.at(-1)?.url ?? "").searchParams;
    expect(Object.fromEntries(sentQuery)).toEqual({
      "filter[admin_id]": "user-9",
      "filter[target_type]": "order",
      "filter[created_at][gte]": "2026-11-30T17:00:00Z",
      "filter[created_at][lte]": "2026-12-05T16:59:59Z",
    });
  });
});

it("ignores wrong values in the address", () => {
  const wrongFilter = readChangeFilter(new URLSearchParams("type=x&from=2026-12-05&to=2026-12-01"));
  expect(writeChangeFilter(wrongFilter).toString()).toBe("from=2026-12-05");
});
