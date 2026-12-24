import { formatDateTime, formatMoney, formatPersonName } from "./format-value";

const readSpaces = (formattedText: string) => formattedText.replaceAll(/\s/g, " ");

describe("formatMoney", () => {
  it.each([
    [0, "0 ₫", "0 ₫"],
    [999, "999 ₫", "999 ₫"],
    [1_990_000, "1.990.000 ₫", "1,990,000 ₫"],
    [1_000_000_000_000, "1.000.000.000.000 ₫", "1,000,000,000,000 ₫"],
  ])("writes %d", (dongAmount, vietnameseMoney, englishMoney) => {
    expect(readSpaces(formatMoney(dongAmount, "vi"))).toBe(vietnameseMoney);
    expect(readSpaces(formatMoney(dongAmount, "en"))).toBe(englishMoney);
  });
});

describe("formatDateTime", () => {
  // The tests run in Asia/Ho_Chi_Minh (vite.config.ts), 7 hours ahead of UTC.
  it("uses the browser's time zone", () => {
    expect(formatDateTime("2026-12-31T18:00:00Z", "en")).toMatch(/1 January 2027.*01:00/);
    expect(formatDateTime("2026-12-31T18:00:00Z", "vi")).toMatch(/01:00.*1 tháng 1.*2027/);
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
