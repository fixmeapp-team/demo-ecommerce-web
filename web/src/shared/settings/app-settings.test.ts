import { MissingSettingError, readAppSettings, readShopAddress } from "./app-settings";

describe("readAppSettings", () => {
  it.each(["http://localhost:8001", "http://localhost:8001/", " http://localhost:8001// "])(
    "reads the API address from %j without a slash at the end",
    (settingText) => {
      expect(readAppSettings({ VITE_API_URL: settingText }).apiBaseUrl).toBe("http://localhost:8001");
    },
  );

  it.each([undefined, "", "  ", "localhost:8001", "http://"])(
    "refuses %j and names the setting",
    (settingText) => {
      expect(() => readAppSettings({ VITE_API_URL: settingText })).toThrow(MissingSettingError);
      expect(() => readAppSettings({ VITE_API_URL: settingText })).toThrow(/VITE_API_URL/);
    },
  );
});

describe("readShopAddress", () => {
  it.each([
    ["http://localhost:5173/", "http://localhost:5173"],
    ["", undefined],
    [undefined, undefined],
    ["javascript:alert(1)", undefined],
  ])("reads %j as %j", (settingText, shopAddress) => {
    expect(readShopAddress({ VITE_SHOP_URL: settingText })).toBe(shopAddress);
  });
});
