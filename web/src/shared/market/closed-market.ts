import type { Market } from "@/shared/api/contract-models";

/** The address names a market that is not open, or that never was one. The API does not say which. */
export class ClosedMarketError extends Error {
  readonly openMarkets: Market[];
  /** The page without the market, such as `/products?q=loa`. */
  readonly pagePath: string;

  constructor(openMarkets: Market[], pagePath: string) {
    super("The market of this address is not open");
    this.name = "ClosedMarketError";
    this.openMarkets = openMarkets;
    this.pagePath = pagePath;
  }
}
