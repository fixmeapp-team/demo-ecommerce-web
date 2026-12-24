import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { hideAllToasts } from "@/shared/components/toast-store";
import { chosenLanguage } from "@/shared/language/language-code";
import { setCurrentMarket } from "@/shared/market/current-market";
import { fakeApi } from "./fake-api";

// jsdom does not open dialogs. Whether the focus stays inside is tested in a real browser.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function closeDialog() {
  this.open = false;
};

// A request that the test did not expect is an error, not a call to a real server.
beforeAll(() => fakeApi.listen({ onUnhandledFrame: "error" }));
beforeEach(() => chosenLanguage.writeText("en"));
afterEach(() => {
  cleanup();
  hideAllToasts();
  setCurrentMarket(undefined);
  fakeApi.resetHandlers();
  localStorage.clear();
  sessionStorage.clear();
});
afterAll(() => fakeApi.close());
