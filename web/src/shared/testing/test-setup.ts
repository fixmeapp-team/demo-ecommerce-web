import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { chosenLanguage } from "@/shared/language/language-code";
import { fakeApi } from "./fake-api";

// A request that the test did not expect is an error, not a call to a real server.
beforeAll(() => fakeApi.listen({ onUnhandledFrame: "error" }));
beforeEach(() => chosenLanguage.writeText("en"));
afterEach(() => {
  cleanup();
  fakeApi.resetHandlers();
  localStorage.clear();
  sessionStorage.clear();
});
afterAll(() => fakeApi.close());
