import { act, screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import type { AdminSession } from "@/shared/api/contract-models";
import { shopApi } from "@/shared/api/api-client";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { findAccessibilityProblems } from "@/shared/testing/find-accessibility-problems";
import { renderAdminApp, startAdminTestSession } from "@/shared/testing/render-admin-app";
import {
  makeAdminProduct,
  makeAdminSession,
  makeCategory,
  makeUser,
  ADMIN_MARKETS,
} from "@/shared/testing/sample-shop";

const SESSION_PATH = "/v1/admin/session";
type CurrentUser = ReturnType<typeof renderAdminApp>["currentUser"];
type NextStep = AdminSession["next_step"];

/** Plays signing in. The session starts at the password. */
function playSignIn(stepAfterPassword: NextStep = "two_factor_code") {
  const sessionState: { current: AdminSession | null } = { current: null };
  const answerSession = () =>
    sessionState.current === null
      ? makeProblem(401, "unauthenticated")
      : HttpResponse.json(sessionState.current);
  const moveTo = (nextStep: NextStep, changedPart: Partial<AdminSession> = {}) => {
    sessionState.current = makeAdminSession({ next_step: nextStep, ...changedPart });
    return HttpResponse.json(sessionState.current);
  };
  answerRequest("get", SESSION_PATH, answerSession);
  const passwordRequests = answerRequest("post", SESSION_PATH, () => moveTo(stepAfterPassword));
  const codeRequests = answerRequest("post", `${SESSION_PATH}/two-factor-code`, () => moveTo(null));
  return { sessionState, passwordRequests, codeRequests, moveTo };
}

async function enterPassword(currentUser: CurrentUser) {
  await currentUser.type(await screen.findByLabelText("Email or username"), "admin@example.com");
  await currentUser.type(screen.getByLabelText("Password"), "a-good-password{Enter}");
}

const answerSetup = () =>
  answerRequest("post", `${SESSION_PATH}/two-factor-setup`, {
    secret: "JBSWY3DPEHPK3PXP",
    otpauth_uri: "otpauth://totp/Shop:admin?secret=JBSWY3DPEHPK3PXP",
  });

const findOverview = () => screen.findByRole("heading", { name: "Overview" });

beforeEach(() => {
  answerRequest("get", "/v1/admin/markets", { items: ADMIN_MARKETS });
});

describe("signing in", () => {
  it("asks for the password, then for the code, and opens the page that was asked for", async () => {
    answerRequest("get", "/v1/admin/products", makeListPage(makeAdminProduct()));
    answerRequest("get", "/v1/admin/categories", makeListPage());
    const { passwordRequests, codeRequests } = playSignIn();
    const { currentUser, getPageAddress } = renderAdminApp("/products?q=loa");
    await enterPassword(currentUser);
    await currentUser.type(
      await screen.findByLabelText("Code from your authenticator app"),
      "123 456{Enter}",
    );
    expect(await screen.findByRole("link", { name: "Loa" })).toBeVisible();
    expect(getPageAddress()).toBe("/products?q=loa");
    expect(await codeRequests[0]?.json()).toEqual({ code: "123456" });
    // Nothing that a script could read.
    expect(passwordRequests).toHaveLength(1);
    expect(codeRequests[0]?.headers.get("Authorization")).toBeNull();
    expect(Object.keys(localStorage)).toEqual(["demo-shop.language"]);
    expect(sessionStorage).toHaveLength(0);
  });

  it("ignores addresses of other sites", async () => {
    playSignIn(null);
    const { currentUser, getPageAddress } = renderAdminApp("/?return_to=https://evil.example");
    await enterPassword(currentUser);
    expect(await findOverview()).toBeVisible();
    expect(getPageAddress()).toBe("/?return_to=https://evil.example");
  });

  it("sends the cookie to the admin area only", async () => {
    startAdminTestSession();
    answerRequest("get", "/v1/admin/products", makeListPage(makeAdminProduct()));
    answerRequest("get", "/v1/admin/categories", makeListPage());
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderAdminApp("/products");
    await screen.findByRole("link", { name: "Loa" });
    answerRequest("get", "/v1/categories", makeListPage());
    await shopApi.GET("/v1/categories");
    const cookieUse = fetchSpy.mock.calls.map(([apiRequest]) => {
      const { url: apiUrl, credentials: cookieMode } = apiRequest as Request;
      return [new URL(apiUrl).pathname, cookieMode === "include"];
    });
    expect(Object.fromEntries(cookieUse)).toEqual({
      "/v1/admin/session": true,
      "/v1/admin/products": true,
      "/v1/admin/markets": true,
      "/v1/admin/categories": true,
      "/v1/categories": false,
    });
  });

  it("sets up the second step first, and shows the recovery codes once", async () => {
    const { moveTo } = playSignIn("two_factor_setup");
    const recoveryCodes = Array.from({ length: 10 }, (_, codeIndex) => `aaaa-bbbb-cccc-000${codeIndex}`);
    const setupRequests = answerSetup();
    answerRequest("post", `${SESSION_PATH}/two-factor-setup/confirm`, () => {
      moveTo(null);
      return HttpResponse.json({ session: makeAdminSession(), recovery_codes: recoveryCodes });
    });
    const { container, currentUser } = renderAdminApp("/");
    await enterPassword(currentUser);
    await currentUser.type(await screen.findByLabelText("Setup code"), " k7qa-2mzp-x4bd-hw5c {Enter}");
    expect(await screen.findByRole("img", { name: "QR code for the authenticator app" })).toBeVisible();
    expect(await setupRequests[0]?.json()).toEqual({ setup_code: "k7qa-2mzp-x4bd-hw5c" });
    expect(screen.getByText("JBSW Y3DP EHPK 3PXP")).toBeVisible();
    expect(await findAccessibilityProblems(container)).toEqual([]);
    await currentUser.type(screen.getByLabelText("Code from your authenticator app"), "123456{Enter}");
    expect(await screen.findByText("aaaa-bbbb-cccc-0009")).toBeVisible();
    const openButton = screen.getByRole("button", { name: "Open the admin area" });
    expect(openButton).toBeDisabled();
    await currentUser.click(screen.getByLabelText("I have saved the codes"));
    await currentUser.click(openButton);
    expect(await findOverview()).toBeVisible();
    expect(screen.queryByText("aaaa-bbbb-cccc-0009")).not.toBeInTheDocument();
  });

  it("shows no QR code without the right setup code", async () => {
    playSignIn("two_factor_setup");
    const setupRequests = answerRequest("post", `${SESSION_PATH}/two-factor-setup`, () =>
      makeProblem(422, "validation_failed", { fieldCodes: { setup_code: "invalid_code" } }),
    );
    const { currentUser } = renderAdminApp("/");
    await enterPassword(currentUser);
    const codeInput = await screen.findByLabelText("Setup code");
    await currentUser.type(codeInput, "{Enter}");
    expect(codeInput).toBeInvalid();
    expect(setupRequests).toHaveLength(0);
    await currentUser.type(codeInput, "aaaa-bbbb{Enter}");
    await waitFor(() => expect(codeInput).toHaveAccessibleDescription("setup_code is invalid_code"));
    expect(codeInput).toHaveValue("aaaa-bbbb");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("asks for the setup code again when another admin has made a new one", async () => {
    playSignIn("two_factor_setup");
    answerSetup();
    answerRequest("post", `${SESSION_PATH}/two-factor-setup/confirm`, () =>
      makeProblem(409, "invalid_state"),
    );
    const { currentUser } = renderAdminApp("/");
    await enterPassword(currentUser);
    await currentUser.type(await screen.findByLabelText("Setup code"), "k7qa-2mzp-x4bd-hw5c{Enter}");
    await currentUser.type(await screen.findByLabelText("Code from your authenticator app"), "123456{Enter}");
    expect(await screen.findByLabelText("Setup code")).toHaveValue("");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("keeps the password step done after a wrong code", async () => {
    playSignIn();
    answerRequest("post", `${SESSION_PATH}/two-factor-code`, () =>
      makeProblem(422, "validation_failed", { fieldCodes: { code: "invalid_code" } }),
    );
    const { currentUser } = renderAdminApp("/");
    await enterPassword(currentUser);
    const codeInput = await screen.findByLabelText("Code from your authenticator app");
    await currentUser.type(codeInput, "12345{Enter}");
    expect(codeInput).toHaveAccessibleDescription("The code has 6 digits");
    await currentUser.type(codeInput, "6{Enter}");
    await waitFor(() => expect(codeInput).toHaveAccessibleDescription("code is invalid_code"));
    expect(codeInput).toHaveFocus();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
  });

  it("takes a recovery code, and says how many are left", async () => {
    const { moveTo } = playSignIn();
    const recoveryRequests = answerRequest("post", `${SESSION_PATH}/recovery-code`, () =>
      moveTo(null, { recovery_codes_left: 7 }),
    );
    const { currentUser } = renderAdminApp("/");
    await enterPassword(currentUser);
    await currentUser.click(await screen.findByRole("button", { name: "Use a recovery code" }));
    await currentUser.type(screen.getByLabelText("Recovery code"), "aaaa-bbbb-cccc-0001{Enter}");
    expect(await findOverview()).toBeVisible();
    expect(screen.getByText("Signed in. 7 recovery codes are left.")).toBeVisible();
    expect(await recoveryRequests[0]?.json()).toEqual({ recovery_code: "aaaa-bbbb-cccc-0001" });
  });

  it("says when this network may not use the admin area", async () => {
    answerRequest("get", SESSION_PATH, () => makeProblem(404, "not_found"));
    renderAdminApp("/");
    expect(await screen.findByText("The admin area cannot be reached from this network.")).toBeVisible();
  });
});

describe("a session that ends", () => {
  async function openProductForm() {
    const signIn = playSignIn(null);
    signIn.sessionState.current = makeAdminSession();
    answerRequest("get", "/v1/admin/categories", makeListPage(makeCategory()));
    answerRequest("get", "/v1/admin/products/:productId", makeAdminProduct());
    const renderedApp = renderAdminApp("/products/product-1");
    const priceInput = await screen.findByLabelText(/^Price/);
    await renderedApp.currentUser.clear(priceInput);
    await renderedApp.currentUser.type(priceInput, "5");
    return { ...signIn, ...renderedApp };
  }

  it("asks to sign in over the page, and keeps what was typed", async () => {
    const { sessionState, currentUser, getPageAddress } = await openProductForm();
    answerRequest("put", "/v1/admin/products/:productId/listings/:marketCode", () =>
      makeProblem(401, "unauthenticated"),
    );
    sessionState.current = null;
    await currentUser.click(screen.getByRole("button", { name: "Save: Việt Nam" }));
    const signInDialog = await screen.findByRole("dialog", { name: "Sign in to the admin area" });
    expect(within(signInDialog).getByText(/Your session has ended/)).toBeVisible();
    await enterPassword(currentUser);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(getPageAddress()).toBe("/products/product-1");
    expect(screen.getByLabelText(/^Price/)).toHaveValue("5");
  });

  it("opens new pages for another admin", async () => {
    const { sessionState, moveTo, currentUser } = await openProductForm();
    answerRequest("post", SESSION_PATH, () =>
      moveTo(null, { user: makeUser({ id: "admin-2", roles: ["admin"] }) }),
    );
    answerRequest("put", "/v1/admin/products/:productId/listings/:marketCode", () =>
      makeProblem(401, "unauthenticated"),
    );
    sessionState.current = null;
    await currentUser.click(screen.getByRole("button", { name: "Save: Việt Nam" }));
    await enterPassword(currentUser);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByLabelText(/^Price/)).not.toHaveValue("5");
  });

  it("does not end because of a wrong page or a missing right", async () => {
    const { currentUser } = await openProductForm();
    answerRequest("put", "/v1/admin/products/:productId/listings/:marketCode", () =>
      makeProblem(403, "forbidden"),
    );
    await currentUser.click(screen.getByRole("button", { name: "Save: Việt Nam" }));
    await act(() => delay(50));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("is left by signing out", async () => {
    const { sessionState } = playSignIn();
    sessionState.current = makeAdminSession();
    const endRequests = answerRequest("delete", SESSION_PATH, () => new HttpResponse(null, { status: 204 }));
    const { currentUser } = renderAdminApp("/");
    await currentUser.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByLabelText("Password")).toBeVisible();
    expect(endRequests).toHaveLength(1);
    expect(screen.queryByRole("heading", { name: "Overview" })).not.toBeInTheDocument();
  });

  it("stays when the API cannot be told about signing out", async () => {
    startAdminTestSession();
    answerRequest("delete", SESSION_PATH, () => HttpResponse.error());
    const { currentUser } = renderAdminApp("/");
    await currentUser.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(await screen.findByText(/Cannot reach the shop/)).toBeVisible();
    expect(await findOverview()).toBeVisible();
  });
});

describe("the warning before the end", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const passMinutes = (minuteCount: number) => act(() => vi.advanceTimersByTimeAsync(minuteCount * 60_000));
  const findWarning = () => screen.queryByRole("dialog", { name: "Your session ends in 2 minutes" });

  it("comes after 28 quiet minutes, and one click keeps the session", async () => {
    const sessionRequests = startAdminTestSession();
    renderAdminApp("/");
    await findOverview();
    await passMinutes(27.9);
    expect(findWarning()).not.toBeInTheDocument();
    await passMinutes(0.2);
    expect(findWarning()).toBeInTheDocument();
    expect(sessionRequests).toHaveLength(1);
    await act(async () => screen.getByRole("button", { name: "Stay signed in" }).click());
    await waitFor(() => expect(findWarning()).not.toBeInTheDocument());
    expect(sessionRequests).toHaveLength(2);
    await passMinutes(27);
    expect(findWarning()).not.toBeInTheDocument();
  });

  it("is followed by the sign-in", async () => {
    startAdminTestSession();
    renderAdminApp("/");
    await findOverview();
    await passMinutes(30.1);
    expect(await screen.findByRole("dialog", { name: "Sign in to the admin area" })).toBeInTheDocument();
  });

  it("offers no more time at the latest end", async () => {
    startAdminTestSession({ latest_end_in_seconds: 600 });
    renderAdminApp("/");
    await findOverview();
    await passMinutes(8.1);
    expect(findWarning()).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stay signed in" })).not.toBeInTheDocument();
    await act(async () => screen.getByRole("button", { name: "OK" }).click());
    expect(findWarning()).not.toBeInTheDocument();
  });
});
