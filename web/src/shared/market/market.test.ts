import { answerRequest, makeProblem } from "@/shared/testing/fake-api";
import { SAMPLE_MARKETS, VIETNAM_MARKET, WORLD_MARKET } from "@/shared/testing/sample-shop";
import { chosenMarket, findCurrentMarket } from "./current-market";
import { chooseMarket } from "./market-address";
import { prepareMarket } from "./prepare-market";

describe("the market of a first visit", () => {
  it.each([
    [null, ["vi-VN", "en"], "vn"],
    [null, ["en-GB"], "intl"],
    [null, ["fr-FR"], "intl"],
    [null, ["fr-FR", "vi"], "vn"],
    [null, [], "vn"],
    ["intl", ["vi"], "intl"],
    ["closed", ["vi"], "vn"],
  ])("with the choice %j and the browser languages %j", (chosenCode, browserLanguages, expectedCode) => {
    expect(chooseMarket(SAMPLE_MARKETS, chosenCode, browserLanguages)?.code).toBe(expectedCode);
  });

  it("prefers the exact locale, then the market for most countries", () => {
    const britishMarket = { ...WORLD_MARKET, code: "gb", locale: "en-GB", country_code: "GB" };
    const threeMarkets = [britishMarket, ...SAMPLE_MARKETS];
    expect(chooseMarket(threeMarkets, null, ["en-GB"])?.code).toBe("gb");
    expect(chooseMarket(threeMarkets, null, ["en-AU"])?.code).toBe("intl");
  });
});

describe("prepareMarket", () => {
  beforeEach(() => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue(["en-US"]);
    answerRequest("get", "/v1/markets", { items: SAMPLE_MARKETS });
  });
  afterEach(() => window.history.replaceState(null, "", "/"));

  const hasPage = (pagePath: string) => ["/", "/cart"].includes(pagePath) || pagePath.startsWith("/products");
  const openShop = async (fullAddress: string) => {
    window.history.replaceState(null, "", fullAddress);
    const basePath = await prepareMarket(hasPage);
    return [basePath, window.location.pathname + window.location.search + window.location.hash];
  };

  it.each([
    ["/", "/intl", "/intl"],
    ["/vn", "/vn", "/vn"],
    ["/vn/products?min_price=5", "/vn", "/vn/products?min_price=5"],
    ["/products/product-1", "/intl", "/intl/products/product-1"],
    ["/products?q=loa&min_price=1000000#a", "/intl", "/intl/products?q=loa#a"],
    ["/xx/nothing", "/intl", "/intl/xx/nothing"],
  ])("opens %s", async (fullAddress, expectedBase, expectedAddress) => {
    expect(await openShop(fullAddress)).toEqual([expectedBase, expectedAddress]);
  });

  it.each([
    ["/xx", "/"],
    ["/xx/products?q=loa&min_price=5#a", "/products?q=loa#a"],
  ])("does not open another market instead of the one in %s", async (fullAddress, pagePath) => {
    await expect(openShop(fullAddress)).rejects.toMatchObject({ pagePath, openMarkets: SAMPLE_MARKETS });
    expect(findCurrentMarket()).toBeUndefined();
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(fullAddress);
  });

  it("uses the choice only where the address names no market", async () => {
    chosenMarket.writeText("vn");
    expect(await openShop("/products?min_price=1000000")).toEqual(["/vn", "/vn/products?min_price=1000000"]);
    await openShop("/intl/cart");
    expect(findCurrentMarket()).toEqual(WORLD_MARKET);
    expect(chosenMarket.readText()).toBe(VIETNAM_MARKET.code);
  });

  it("fails when the markets cannot be read", async () => {
    answerRequest("get", "/v1/markets", () => makeProblem(500, "internal_error"));
    await expect(openShop("/")).rejects.toMatchObject({ statusCode: 500 });
    expect(window.location.pathname).toBe("/");
  });
});
