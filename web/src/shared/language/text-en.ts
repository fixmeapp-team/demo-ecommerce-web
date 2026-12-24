export const englishTexts = {
  shopName: "Demo Shop",
  common: {
    loading: "Loading…",
    loadMore: "Load more",
    tryAgain: "Try again",
    backHome: "Go to the home page",
    language: "Language",
    optional: "optional",
    decrease: "One less",
    increase: "One more",
    goBack: "Go back",
    close: "Close",
  },
  problem: {
    offline: "Cannot reach the shop. Check your connection and try again.",
    serverFailure: "The shop has a problem right now. Try again in a few minutes.",
    unexpected: "Something went wrong. Try again.",
    waitSeconds: (waitSeconds: number) =>
      `That was too fast. Try again in ${waitSeconds} ${waitSeconds === 1 ? "second" : "seconds"}.`,
  },
  page: {
    skipToContent: "Skip to the content",
    footerText: "A demo shop. Nothing here is really for sale.",
    startText: "The storefront and the admin dashboard are on their way.",
    notFoundTitle: "Page not found",
    crashTitle: "Something went wrong",
    reloadPage: "Reload the page",
  },
  admin: {
    areaName: "Admin",
    dashboardTitle: "Overview",
    openShop: "Open the shop",
  },
};

/** Every language has the same texts: a missing one is a type error. */
export type InterfaceTexts = typeof englishTexts;
