import { chosenLanguage, getLanguageCode } from "./language-code";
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

describe("translateText", () => {
  it("falls back to Vietnamese", () => {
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
