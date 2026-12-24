import { setCurrentMarket } from "@/shared/market/current-market";
import { WORLD_MARKET } from "@/shared/testing/sample-shop";
import { formatAmount, formatCountry, formatDateTime, formatMoney, formatPersonName } from "./format-value";

const readSpaces = (formattedText: string) => formattedText.replaceAll(/\s/g, " ");

describe("formatMoney", () => {
  it.each([
    [1999, "USD", "$19.99", "19,99 $"],
    [123_450, "USD", "$1,234.50", "1.234,50 $"],
    [0, "USD", "$0.00", "0,00 $"],
    [125_000, "VND", "₫125,000", "125.000 ₫"],
    [0, "VND", "₫0", "0 ₫"],
    [1_000_000_000_000, "VND", "₫1,000,000,000,000", "1.000.000.000.000 ₫"],
  ])("writes %d %s", (exactAmount, currencyCode, englishMoney, vietnameseMoney) => {
    expect(readSpaces(formatMoney(exactAmount, currencyCode, "en"))).toBe(englishMoney);
    expect(readSpaces(formatMoney(exactAmount, currencyCode, "vi"))).toBe(vietnameseMoney);
  });

  it("leaves the symbol out for a field", () => {
    expect(formatAmount(1990, "USD", "en")).toBe("19.90");
    expect(formatAmount(125_000, "VND", "vi")).toBe("125.000");
  });
});

it("follows the locale of the market where it is in the same language", () => {
  setCurrentMarket({ ...WORLD_MARKET, locale: "en-GB" });
  expect(formatDateTime("2026-12-31T18:00:00Z", "en")).toBe("1 January 2027, 01:00");
  expect(formatDateTime("2026-12-31T18:00:00Z", "vi")).toBe("01:00, 1 tháng 1, 2027");
});

it("names countries in the language", () => {
  expect(formatCountry("US", "en")).toBe("United States");
  expect(formatCountry("US", "vi")).toBe("Hoa Kỳ");
});

describe("formatDateTime", () => {
  // The tests run in Asia/Ho_Chi_Minh (vite.config.ts), 7 hours ahead of UTC.
  it("uses the browser's time zone", () => {
    expect(readSpaces(formatDateTime("2026-12-31T18:00:00Z", "en"))).toBe("January 1, 2027, 1:00 AM");
    expect(formatDateTime("2026-12-31T18:00:00Z", "vi")).toBe("01:00, 1 tháng 1, 2027");
  });
});

describe("formatPersonName", () => {
  const fullName = { first_name: "An", middle_name: "Văn", last_name: "Nguyễn" };

  it("follows the order of the language", () => {
    expect(formatPersonName(fullName, "vi")).toBe("Nguyễn Văn An");
    expect(formatPersonName(fullName, "en")).toBe("An Văn Nguyễn");
  });

  it("leaves no gap without a middle name", () => {
    expect(formatPersonName({ ...fullName, middle_name: null }, "vi")).toBe("Nguyễn An");
    expect(formatPersonName({ ...fullName, middle_name: null }, "en")).toBe("An Nguyễn");
  });
});
