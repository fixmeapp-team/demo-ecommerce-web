import { act, screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import { accessToken } from "@/shared/api/access-token";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderApp } from "@/shared/testing/render-app";
import { makeCart, makeUser } from "@/shared/testing/sample-shop";
import { startTestSession } from "@/shared/testing/start-test-session";

const makeAuthToken = (changedUser = {}) => ({
  access_token: "2|new",
  token_type: "bearer",
  user: makeUser(changedUser),
});

beforeEach(() => {
  answerRequest("get", "/v1/categories", makeListPage());
  answerRequest("get", "/v1/products", makeListPage());
  answerRequest("get", "/v1/me/cart", makeCart());
});

type CurrentUser = ReturnType<typeof renderApp>["currentUser"];

async function fillFields(currentUser: CurrentUser, fieldValueMap: Record<string, string>) {
  for (const [fieldLabel, fieldValue] of Object.entries(fieldValueMap)) {
    const fieldInput = await screen.findByLabelText(new RegExp(`^${fieldLabel}`));
    await currentUser.clear(fieldInput);
    if (fieldValue !== "") await currentUser.type(fieldInput, fieldValue);
  }
}

const requiredFields = {
  "First name": "An",
  "Last name": "Nguyễn",
  Email: "an@example.com",
  Password: "secret-123",
};
const clickSignUp = (currentUser: CurrentUser) =>
  currentUser.click(screen.getByRole("button", { name: "Create an account" }));

describe("signing up", () => {
  it("creates the account with the required fields, and signs in", async () => {
    const registerRequests = answerRequest("post", "/v1/auth/register", makeAuthToken());
    const { currentUser, getPageAddress } = renderApp("/sign-up?return_to=%2Fproducts%3Fq%3Dloa");
    await fillFields(currentUser, requiredFields);
    await clickSignUp(currentUser);
    await waitFor(() => expect(getPageAddress()).toBe("/products?q=loa"));
    expect(accessToken.readText()).toBe("2|new");
    expect(await registerRequests[0]?.json()).toEqual({
      username: null,
      first_name: "An",
      middle_name: null,
      last_name: "Nguyễn",
      email: "an@example.com",
      password: "secret-123",
      phone: null,
      phone_country_code: null,
    });
  });

  it("sends the full phone number with its country", async () => {
    const registerRequests = answerRequest("post", "/v1/auth/register", makeAuthToken());
    const { currentUser } = renderApp("/sign-up");
    await fillFields(currentUser, { ...requiredFields, "Phone number": "0901234567" });
    await clickSignUp(currentUser);
    await waitFor(() => expect(registerRequests).toHaveLength(1));
    expect(await registerRequests[0]?.json()).toMatchObject({
      phone: "+84901234567",
      phone_country_code: "VN",
    });
  });

  it.each([
    ["First name", " ", "This is required"],
    ["Last name", "", "This is required"],
    ["Email", "an@", "This is not an email address"],
    ["Password", "1234567", "At least 8 characters"],
    ["Password", "ậ".repeat(25), "Too long. Accented letters count two or three times."],
    ["Password", "a".repeat(73), "Too long. Accented letters count two or three times."],
    ["Username", "ân", "Only letters without accents, digits, dots, dashes and underscores"],
    ["Username", "a@b", "Only letters without accents, digits, dots, dashes and underscores"],
    ["Phone number", "abc", "This is not a phone number of the chosen country"],
  ])("refuses the %s %j before sending", async (fieldLabel, wrongValue, expectedError) => {
    const { currentUser } = renderApp("/sign-up");
    await fillFields(currentUser, { ...requiredFields, [fieldLabel]: wrongValue });
    await clickSignUp(currentUser);
    const fieldInput = screen.getByLabelText(new RegExp(`^${fieldLabel}`));
    await waitFor(() => expect(fieldInput).toBeInvalid());
    expect(fieldInput).toHaveAccessibleDescription(expect.stringContaining(expectedError));
  });

  it.each(["12345678", "a".repeat(72), "ậ".repeat(24)])("accepts the password %s", async (password) => {
    const registerRequests = answerRequest("post", "/v1/auth/register", makeAuthToken());
    const { currentUser } = renderApp("/sign-up");
    await fillFields(currentUser, { ...requiredFields, Password: password });
    await clickSignUp(currentUser);
    await waitFor(() => expect(registerRequests).toHaveLength(1));
  });

  it("shows the API's errors at their fields and keeps the rest", async () => {
    answerRequest("post", "/v1/auth/register", () =>
      makeProblem(422, "validation_failed", {
        fieldCodes: { email: "already_taken", username: "already_taken", surprise: "strange" },
      }),
    );
    const { currentUser } = renderApp("/sign-up");
    await fillFields(currentUser, { ...requiredFields, Username: "an" });
    await clickSignUp(currentUser);
    expect(await screen.findByText("email is already_taken")).toBeVisible();
    expect(screen.getByText("username is already_taken")).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("surprise is strange");
    expect(screen.getByLabelText("First name")).toHaveValue("An");
  });

  it("sends once when the button is clicked twice", async () => {
    const registerRequests = answerRequest("post", "/v1/auth/register", async () => {
      await delay(50);
      return HttpResponse.json(makeAuthToken());
    });
    const { currentUser } = renderApp("/sign-up");
    await fillFields(currentUser, requiredFields);
    await currentUser.dblClick(screen.getByRole("button", { name: "Create an account" }));
    await waitFor(() => expect(accessToken.readText()).toBe("2|new"));
    expect(registerRequests).toHaveLength(1);
  });
});

describe("signing in", () => {
  async function trySignIn(loginText = "An") {
    const appResult = renderApp("/sign-in");
    await fillFields(appResult.currentUser, { "Email or username": loginText, Password: "secret-123" });
    await appResult.currentUser.click(screen.getByRole("button", { name: "Sign in" }));
    return appResult;
  }

  it("works, and goes home without another page to return to", async () => {
    const loginRequests = answerRequest("post", "/v1/auth/login", makeAuthToken());
    const { getPageAddress } = await trySignIn(" an@example.com ");
    await waitFor(() => expect(getPageAddress()).toBe("/"));
    expect(await loginRequests[0]?.json()).toEqual({ login: "an@example.com", password: "secret-123" });
    expect(await screen.findByRole("link", { name: /^My account/ })).toBeVisible();
  });

  it("says one thing for a wrong name or password, and clears the password", async () => {
    answerRequest("post", "/v1/auth/login", () =>
      makeProblem(401, "invalid_credentials", { detail: "Wrong." }),
    );
    await trySignIn();
    expect(await screen.findByRole("alert")).toHaveTextContent("Wrong.");
    await waitFor(() => expect(screen.getByLabelText("Password")).toHaveValue(""));
    expect(screen.getByLabelText("Password")).toHaveFocus();
    expect(screen.getByLabelText("Email or username")).toHaveValue("An");
  });

  it("shows how long to wait after too many attempts", async () => {
    answerRequest("post", "/v1/auth/login", () =>
      makeProblem(429, "rate_limited", { headers: { "Retry-After": "42" } }),
    );
    await trySignIn();
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again in 42 seconds.");
  });
});

describe("the session", () => {
  it("is still there after a reload", async () => {
    startTestSession();
    renderApp("/account");
    expect(await screen.findByText("an@example.com")).toBeVisible();
  });

  it("ends when the API no longer knows the token, and leads to signing in", async () => {
    accessToken.writeText("1|old");
    const userRequests = answerRequest("get", "/v1/me", () => makeProblem(401, "unauthenticated"));
    const { getPageAddress } = renderApp("/account");
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(getPageAddress()).toBe("/sign-in?return_to=%2Faccount");
    expect(userRequests).toHaveLength(1);
  });

  it("ends at once when signing out, even without a connection", async () => {
    startTestSession();
    const logoutRequests = answerRequest("post", "/v1/auth/logout", () => HttpResponse.error());
    const { currentUser, getPageAddress } = renderApp("/account");
    await currentUser.click(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(accessToken.readText()).toBeNull());
    expect(getPageAddress()).toBe("/");
    await waitFor(() => expect(logoutRequests[0]?.headers.get("Authorization")).toBe("Bearer 1|session"));
  });

  it("ends when the user signs out in another tab", async () => {
    startTestSession();
    renderApp("/account");
    await screen.findByText("an@example.com");
    act(() => {
      localStorage.removeItem("demo-shop.access-token");
      window.dispatchEvent(new StorageEvent("storage", { key: "demo-shop.access-token" }));
    });
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
  });
});

describe("the profile", () => {
  it("saves changes and clears optional fields", async () => {
    startTestSession({ username: "an", phone: "+84901234567", phone_country_code: "VN" });
    const updateRequests = answerRequest(
      "patch",
      "/v1/me",
      makeUser({ first_name: "Bình", middle_name: null }),
    );
    const { currentUser } = renderApp("/account");
    expect(await screen.findByLabelText(/^Phone number/)).toHaveValue("0901 234 567");
    await fillFields(currentUser, {
      "First name": "Bình",
      "Middle name": "",
      Username: "",
      "Phone number": "",
    });
    await currentUser.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Your changes are saved")).toBeVisible();
    expect(await updateRequests[0]?.json()).toEqual({
      username: null,
      first_name: "Bình",
      middle_name: null,
      last_name: "Nguyễn",
      phone: null,
      phone_country_code: null,
    });
    expect(within(screen.getByRole("banner")).getByText("Bình")).toBeInTheDocument();
  });
});

describe("the admin area", () => {
  it.each([
    [["customer"], "No access"],
    [["admin"], "Overview"],
    [["admin", "customer"], "Overview"],
    [["packer"], "No access"],
  ])("answers the roles %j with %s", async (roles, expectedTitle) => {
    startTestSession({ roles: roles as ("customer" | "admin")[] });
    renderApp("/admin");
    expect(await screen.findByRole("heading", { name: expectedTitle })).toBeVisible();
  });

  it("asks visitors to sign in first", async () => {
    const { getPageAddress } = renderApp("/admin");
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeVisible();
    expect(getPageAddress()).toBe("/sign-in?return_to=%2Fadmin");
  });
});
