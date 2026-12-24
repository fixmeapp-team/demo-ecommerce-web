import { makeAdminOrderQuery, readAdminOrderFilter, writeAdminOrderFilter } from "./admin-order-filter";

it("keeps the filter in the address, without wrong values", () => {
  const goodAddress = "status=paid&sort=total&q=ORD&from=2026-12-01&to=2026-12-05&customer=user-1";
  const goodFilter = readAdminOrderFilter(new URLSearchParams(goodAddress));
  expect(writeAdminOrderFilter(goodFilter).toString()).toBe(goodAddress);
  expect(makeAdminOrderQuery(goodFilter)).toMatchObject({ sort: "total", market: "vn" });
  const wrongFilter = readAdminOrderFilter(new URLSearchParams("status=x&from=2026-12-05&to=2026-12-01"));
  expect(writeAdminOrderFilter(wrongFilter).toString()).toBe("from=2026-12-05");
});
