import { formatPhoneNumber, listCountries, readPhoneNumber } from "./phone-number";

it.each([
  ["0901234567", "VN", "+84901234567", "VN"],
  ["090 123 45 67", "VN", "+84901234567", "VN"],
  ["+84901234567", "VN", "+84901234567", "VN"],
  ["(202) 555-0123", "US", "+12025550123", "US"],
  ["604 555 0123", "CA", "+16045550123", "CA"],
  ["+14155550123", "VN", "+14155550123", "VN"],
])("reads %s in %s", (phoneText, countryCode, fullNumber, expectedCountry) => {
  const readNumber = readPhoneNumber(phoneText, countryCode);
  expect(readNumber?.phone).toBe(fullNumber);
  if (fullNumber.startsWith("+1") && countryCode === "VN") expect(readNumber?.phone_country_code).toBe("US");
  else expect(readNumber?.phone_country_code).toBe(expectedCountry);
});

it.each(["", "abc", "123", "0901234567 ext", "0901234567890123456"])("refuses %j", (phoneText) => {
  expect(readPhoneNumber(phoneText, "VN")).toBeUndefined();
});

it("shows a saved number as people write it", () => {
  expect(readPhoneNumber(formatPhoneNumber("+84901234567"), "VN")?.phone).toBe("+84901234567");
  expect(formatPhoneNumber(null)).toBe("");
});

it("begins with the calling code for people in another country", () => {
  expect(formatPhoneNumber("+84901234567", "VN")).toBe("0901 234 567");
  expect(formatPhoneNumber("+84901234567", "US")).toBe("+84 901 234 567");
  expect(formatPhoneNumber("+12125550123", "CA")).toBe("(212) 555-0123");
});

it("names countries in the language", () => {
  const findVietnam = (languageCode: "vi" | "en") =>
    listCountries(languageCode).find((countryOption) => countryOption.countryCode === "VN")?.countryLabel;
  expect(findVietnam("en")).toBe("Vietnam (+84)");
  expect(findVietnam("vi")).toBe("Việt Nam (+84)");
});
