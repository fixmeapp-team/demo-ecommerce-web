import { setCurrentMarket } from "@/shared/market/current-market";
import { answerRequest, makeProblem } from "@/shared/testing/fake-api";
import { VIETNAM_MARKET, WORLD_MARKET } from "@/shared/testing/sample-shop";
import { prepareLanguage } from "./default-language";
import { chosenLanguage, defaultLanguage, getLanguageCode } from "./language-code";
import { interfaceTextMap, translateText } from "./use-language";

describe("getLanguageCode", () => {
  beforeEach(() => chosenLanguage.writeText(null));

  it.each([
    [["en-US", "vi"], "en"],
    [["vi-VN", "en"], "vi"],
    [["fr-FR", "en-GB"], "en"],
    [["fr-FR"], "vi"],
    [[], "vi"],
  ])("follows the browser languages %j", (browserLanguages, expectedCode) => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(browserLanguages);
    expect(getLanguageCode()).toBe(expectedCode);
  });

  it("prefers the chosen language, unless the shop does not have it", () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["en"]);
    chosenLanguage.writeText("vi");
    expect(getLanguageCode()).toBe("vi");
    chosenLanguage.writeText("xx");
    expect(getLanguageCode()).toBe("en");
  });
});

it("is the language of the market in the shop, whatever was chosen", () => {
  setCurrentMarket(VIETNAM_MARKET);
  expect(getLanguageCode()).toBe("vi");
  setCurrentMarket(WORLD_MARKET);
  chosenLanguage.writeText("vi");
  expect(getLanguageCode()).toBe("en");
});

it.each([
  [["en-GB"], "en"],
  [["de-DE"], "vi"],
])(
  "falls back in a market whose language has no interface texts, browser %j",
  (browserLanguages, expectedCode) => {
    chosenLanguage.writeText(null);
    vi.spyOn(navigator, "languages", "get").mockReturnValue(browserLanguages);
    setCurrentMarket({ ...WORLD_MARKET, code: "de", locale: "de-DE", country_code: "DE" });
    expect(getLanguageCode()).toBe(expectedCode);
  },
);

describe("the default language of the shop", () => {
  const defaultItems = (defaultCode: string) => ({
    items: ["en", "vi"].map((code) => ({ code, name: code, is_default: code === defaultCode })),
  });

  beforeEach(() => {
    chosenLanguage.writeText(null);
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-FR"]);
  });

  it("is known before the first page, and kept for a visit when the API does not answer", async () => {
    answerRequest("get", "/v1/languages", defaultItems("en"));
    await prepareLanguage();
    expect(getLanguageCode()).toBe("en");
    answerRequest("get", "/v1/languages", () => makeProblem(500, "internal_error"));
    await prepareLanguage();
    expect(getLanguageCode()).toBe("en");
  });

  it("is Vietnamese as long as the API has never answered", async () => {
    answerRequest("get", "/v1/languages", () => makeProblem(500, "internal_error"));
    await prepareLanguage();
    expect(getLanguageCode()).toBe("vi");
  });

  it("is not waited for when the browser asks for a language of the shop", async () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["vi"]);
    const languageRequests = answerRequest("get", "/v1/languages", defaultItems("en"));
    await prepareLanguage();
    expect(defaultLanguage.readText()).toBeNull();
    await vi.waitFor(() => expect(defaultLanguage.readText()).toBe("en"));
    expect(languageRequests).toHaveLength(1);
    expect(getLanguageCode()).toBe("vi");
  });
});

describe("translateText", () => {
  it("falls back to the default language, then to any other", () => {
    expect(translateText({ vi: "Loa", en: "Speaker" }, "en")).toBe("Speaker");
    expect(translateText({ vi: "Loa" }, "en")).toBe("Loa");
    expect(translateText({ en: "Speaker" }, "vi")).toBe("Speaker");
  });
});

/** Every text with its path: `[["common.loading", "Loading…"], …]`. */
function listTextEntries(textTree: object, pathPrefix = ""): [string, unknown][] {
  return Object.entries(textTree).flatMap(([textKey, textValue]) =>
    typeof textValue === "object" && textValue !== null
      ? listTextEntries(textValue, `${pathPrefix}${textKey}.`)
      : [[pathPrefix + textKey, textValue] as [string, unknown]],
  );
}

describe("interface texts", () => {
  it("are the same set in both languages, and none is empty", () => {
    const vietnameseEntries = listTextEntries(interfaceTextMap.vi);
    const englishEntries = listTextEntries(interfaceTextMap.en);
    expect(vietnameseEntries.map(([textPath]) => textPath).toSorted()).toEqual(
      englishEntries.map(([textPath]) => textPath).toSorted(),
    );
    for (const [textPath, textValue] of [...vietnameseEntries, ...englishEntries]) {
      if (typeof textValue !== "function") expect(textValue, textPath).not.toBe("");
    }
  });
});
