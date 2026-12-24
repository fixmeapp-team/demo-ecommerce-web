import { getDayEnd, getDayStart, isRealDay } from "./day-range";

it("takes a day in Asia/Ho_Chi_Minh from 17:00 UTC the day before until just before 17:00 UTC", () => {
  expect(getDayStart("2026-12-05")).toBe("2026-12-04T17:00:00Z");
  expect(getDayEnd("2026-12-05")).toBe("2026-12-05T16:59:59Z");
  expect(getDayEnd("2026-12-31")).toBe("2026-12-31T16:59:59Z");
});

it.each(["", "2026-02-31", "2026-13-01", "5 December", "2026-1-1"])(
  "does not take %j for a day",
  (dayText) => {
    expect(isRealDay(dayText)).toBe(false);
    expect(getDayStart(dayText)).toBeUndefined();
  },
);
