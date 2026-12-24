import { SAMPLE_MARKETS } from "@/shared/testing/sample-shop";
import { makeAdminOrderQuery, readAdminOrderFilter, writeAdminOrderFilter } from "./admin-order-filter";

const readAddress = (addressQuery: string) =>
  readAdminOrderFilter(new URLSearchParams(addressQuery), SAMPLE_MARKETS);

it("keeps the filter in the address, without wrong values", () => {
  const goodAddress =
    "status=paid&sort=total&market=intl&q=ORD&from=2026-12-01&to=2026-12-05&customer=user-1";
  const goodFilter = readAddress(goodAddress);
  expect(writeAdminOrderFilter(goodFilter).toString()).toBe(goodAddress);
  expect(makeAdminOrderQuery(goodFilter)).toMatchObject({ sort: "total", market: "intl" });
  const wrongFilter = readAddress("status=x&market=xx&from=2026-12-05&to=2026-12-01");
  expect(writeAdminOrderFilter(wrongFilter).toString()).toBe("from=2026-12-05");
});

it("compares totals only within one market", () => {
  const plainQuery = makeAdminOrderQuery(readAddress("sort=-total"));
  expect(plainQuery.sort).toBe("-created_at");
  expect(plainQuery).not.toHaveProperty("market");
  const sortedFilter = readAddress("sort=-total&market=vn");
  expect(writeAdminOrderFilter({ ...sortedFilter, marketCode: undefined }).toString()).toBe("");
});
