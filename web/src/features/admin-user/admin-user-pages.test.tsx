import { screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse } from "msw";
import type { AdminUser } from "@/shared/api/contract-models";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { renderAdminApp, startAdminTestSession } from "@/shared/testing/render-admin-app";
import { makeAdminUser } from "@/shared/testing/sample-shop";

const USERS_PATH = "/v1/admin/users";
const USER_PATH = "/v1/admin/users/:userId";
type CurrentUser = ReturnType<typeof renderAdminApp>["currentUser"];

const findDialog = async () => within(await screen.findByRole("dialog"));

/** Plays one user. Every change has to come from the page. */
function playUser(changedPart: Partial<AdminUser> = {}) {
  const userState = { current: makeAdminUser(changedPart) };
  const answerChange = async (changedValues: Partial<AdminUser>) => {
    await delay(20);
    userState.current = { ...userState.current, ...changedValues };
    return HttpResponse.json(userState.current);
  };
  answerRequest("get", USER_PATH, () => HttpResponse.json(userState.current));
  const blockRequests = answerRequest("post", `${USER_PATH}/block`, async ({ request: apiRequest }) => {
    const { reason } = (await apiRequest.json()) as { reason: string };
    return answerChange({ blocked_at: "2026-12-24T03:00:00Z", blocked_reason: reason });
  });
  answerRequest("post", `${USER_PATH}/unblock`, () =>
    answerChange({ blocked_at: null, blocked_reason: null }),
  );
  const roleRequests = answerRequest("put", `${USER_PATH}/roles`, async ({ request: apiRequest }) =>
    answerChange((await apiRequest.json()) as Pick<AdminUser, "roles">),
  );
  const codeRequests = answerRequest("post", `${USER_PATH}/setup-code`, () =>
    HttpResponse.json(
      { setup_code: `aaaa-bbbb-cccc-000${codeRequests.length}`, expires_at: "2026-12-26T03:00:00Z" },
      { status: 201 },
    ),
  );
  return { userState, blockRequests, roleRequests, codeRequests };
}

const askToBlock = async (currentUser: CurrentUser, reasonText: string) => {
  await currentUser.click(await screen.findByRole("button", { name: "Block" }));
  const blockDialog = await findDialog();
  if (reasonText !== "") await currentUser.type(blockDialog.getByLabelText("Reason"), reasonText);
  return blockDialog;
};

/** The password was entered too long ago, until it is confirmed. */
function requirePassword(rightPassword: string) {
  const gateState = { isOpen: false };
  const blockRequests = answerRequest("post", `${USER_PATH}/block`, () =>
    gateState.isOpen
      ? HttpResponse.json(makeAdminUser({ blocked_at: "2026-12-24T03:00:00Z", blocked_reason: "Fraud" }))
      : makeProblem(403, "password_confirmation_required"),
  );
  answerRequest("post", "/v1/admin/session/confirm-password", async ({ request: apiRequest }) => {
    const { password } = (await apiRequest.json()) as { password: string };
    if (password !== rightPassword) {
      return makeProblem(422, "validation_failed", { fieldCodes: { password: "wrong_password" } });
    }
    gateState.isOpen = true;
    return new HttpResponse(null, { status: 204 });
  });
  return blockRequests;
}

let sessionRequests: Request[];
beforeEach(() => {
  sessionRequests = startAdminTestSession();
});

describe("the user list", () => {
  it("searches by text, role and status together, and keeps it in the address", async () => {
    const listRequests = answerRequest("get", USERS_PATH, makeListPage(makeAdminUser({ order_count: 3 })));
    const { currentUser, getPageAddress } = renderAdminApp("/users");
    expect(await screen.findByText("1 user")).toBeVisible();
    expect(screen.getByRole("link", { name: "An Văn Nguyễn" })).toHaveAttribute("href", "/users/user-1");
    await currentUser.type(screen.getByLabelText("Name, email or phone"), "nguyen{Enter}");
    await currentUser.selectOptions(screen.getByLabelText("Role"), "Admin");
    await currentUser.selectOptions(screen.getByLabelText("Status"), "Blocked");
    await currentUser.selectOptions(screen.getByLabelText("Sort by"), "Last name");
    expect(getPageAddress()).toBe("/users?q=nguyen&role=admin&blocked=true&sort=last_name");
    await waitFor(() =>
      expect(Object.fromEntries(new URL(listRequests.at(-1)?.url ?? "http://none").searchParams)).toEqual({
        q: "nguyen",
        "filter[role]": "admin",
        "filter[is_blocked]": "true",
        sort: "last_name",
        include_total: "true",
      }),
    );
  });

  it("offers to clear the filters when nobody matches", async () => {
    answerRequest("get", USERS_PATH, makeListPage());
    const { currentUser, getPageAddress } = renderAdminApp("/users?q=nobody&role=owner");
    expect(await screen.findByText("No users match")).toBeVisible();
    await currentUser.click(screen.getByRole("button", { name: "Clear the filters" }));
    expect(getPageAddress()).toBe("/users");
  });
});

describe("the user page", () => {
  it("shows the details and leads to the orders", async () => {
    playUser({ phone: "+84901234567", phone_country_code: "VN", order_count: 3 });
    renderAdminApp("/users/user-1");
    expect(await screen.findByRole("heading", { name: "An Văn Nguyễn" })).toBeVisible();
    expect(screen.getByText("an@example.com")).toBeVisible();
    expect(screen.getByRole("link", { name: "Show all 3 orders" })).toHaveAttribute(
      "href",
      "/orders?customer=user-1",
    );
  });

  it("blocks once with two quick clicks, and unblocks", async () => {
    const { blockRequests } = playUser();
    const { currentUser } = renderAdminApp("/users/user-1");
    const blockDialog = await askToBlock(currentUser, " Fraud ");
    expect(blockDialog.getByText(/signed out everywhere at once/)).toBeVisible();
    await currentUser.dblClick(blockDialog.getByRole("button", { name: "Block" }));
    expect(await screen.findByText("The user is blocked")).toBeVisible();
    expect(screen.getByText("Reason: Fraud")).toBeVisible();
    expect(blockRequests).toHaveLength(1);

    await currentUser.click(screen.getByRole("button", { name: "Unblock" }));
    await currentUser.click((await findDialog()).getByRole("button", { name: "Unblock" }));
    expect(await screen.findByText("This person can sign in.")).toBeVisible();
  });

  it("wants a reason, before anything is sent", async () => {
    const { blockRequests } = playUser();
    const { currentUser } = renderAdminApp("/users/user-1");
    const blockDialog = await askToBlock(currentUser, "  ");
    await currentUser.click(blockDialog.getByRole("button", { name: "Block" }));
    expect(blockDialog.getByLabelText("Reason")).toBeInvalid();
    expect(blockRequests).toHaveLength(0);
  });

  it("asks for the password when the API wants it, and goes on", async () => {
    playUser();
    const blockRequests = requirePassword("right-password");
    const { currentUser } = renderAdminApp("/users/user-1");
    const blockDialog = await askToBlock(currentUser, "Fraud");
    await currentUser.click(blockDialog.getByRole("button", { name: "Block" }));
    const passwordInput = await blockDialog.findByLabelText("Your password");
    expect(passwordInput).toHaveFocus();
    expect(sessionRequests).toHaveLength(1); // The session itself is fine.

    await currentUser.keyboard("{Enter}");
    expect(passwordInput).toBeInvalid();
    await currentUser.keyboard("wrong-password{Enter}");
    expect(await blockDialog.findByText("password is wrong_password")).toBeVisible();
    expect(passwordInput).toHaveValue("");
    expect(blockRequests).toHaveLength(1);

    await currentUser.type(passwordInput, "right-password{Enter}");
    expect(await screen.findByText("The user is blocked")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await blockRequests[1]?.json()).toEqual({ reason: "Fraud" });
  });

  it("offers nothing that locks oneself out, and says why", async () => {
    playUser({ id: "admin-1", roles: ["admin"] });
    renderAdminApp("/users/admin-1");
    expect(await screen.findByText(/Only another admin can block it/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Block" })).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Admin" })).toBeDisabled();
    expect(screen.getByText(/Only another admin can take the admin role/)).toBeVisible();
  });

  it("explains when somebody was faster, and shows the new status", async () => {
    const { userState } = playUser();
    answerRequest("post", `${USER_PATH}/block`, () => {
      userState.current = makeAdminUser({ blocked_at: "2026-12-24T03:00:00Z", blocked_reason: "Spam" });
      return makeProblem(409, "invalid_state");
    });
    const { currentUser } = renderAdminApp("/users/user-1");
    const blockDialog = await askToBlock(currentUser, "Fraud");
    await currentUser.click(blockDialog.getByRole("button", { name: "Block" }));
    expect(await screen.findByText(/has changed meanwhile/)).toBeVisible();
    expect(screen.getByText("Reason: Spam")).toBeVisible();
  });

  it("says what an admin can do before making one, and takes the role away again", async () => {
    const { roleRequests, codeRequests } = playUser();
    const { currentUser } = renderAdminApp("/users/user-1");
    const adminBox = await screen.findByRole("checkbox", { name: "Admin" });
    const pressChange = () => currentUser.click(screen.getByRole("button", { name: "Change the roles" }));
    expect(screen.getByRole("button", { name: "Change the roles" })).toBeDisabled();

    await currentUser.click(adminBox);
    await pressChange();
    let roleDialog = await findDialog();
    expect(roleDialog.getByText(/make other people admins/)).toBeVisible();
    await currentUser.click(roleDialog.getByRole("button", { name: "Change the roles" }));
    expect(await screen.findByText("The roles are changed")).toBeVisible();
    expect(await roleRequests[0]?.json()).toEqual({ roles: ["customer", "admin"] });
    const codeGroup = await screen.findByRole("group", { name: "Setup code" });
    expect(codeGroup).toHaveTextContent("aaaa-bbbb-cccc-0001");
    expect(codeGroup).toHaveTextContent(/not shown again/);
    expect(codeGroup).toHaveFocus();

    await currentUser.click(screen.getByRole("checkbox", { name: "Admin" }));
    await pressChange();
    roleDialog = await findDialog();
    expect(roleDialog.getByText(/can no longer open the admin area/)).toBeVisible();
    await currentUser.click(roleDialog.getByRole("button", { name: "Change the roles" }));
    await waitFor(() => expect(roleRequests).toHaveLength(2));
    await waitFor(() => expect(screen.queryByText(/aaaa-bbbb/)).not.toBeInTheDocument());
    expect(codeRequests).toHaveLength(1);
  });

  it("makes a new setup code for an admin who has not finished the setup", async () => {
    playUser({ roles: ["admin"] });
    const { currentUser } = renderAdminApp("/users/user-1");
    const makeCode = async (buttonName: string) => {
      await currentUser.click(await screen.findByRole("button", { name: buttonName }));
      await currentUser.click((await findDialog()).getByRole("button", { name: "Make a setup code" }));
    };
    await makeCode("Make a setup code");
    expect(await screen.findByText("aaaa-bbbb-cccc-0001")).toBeVisible();
    await makeCode("Make a new code");
    expect(await screen.findByText("aaaa-bbbb-cccc-0002")).toBeVisible();
    expect(screen.queryByText("aaaa-bbbb-cccc-0001")).not.toBeInTheDocument();
  });

  it("keeps the role when the setup code could not be made, and says so", async () => {
    playUser();
    answerRequest("post", `${USER_PATH}/setup-code`, () => makeProblem(500, "internal_error"));
    const { currentUser } = renderAdminApp("/users/user-1");
    await currentUser.click(await screen.findByRole("checkbox", { name: "Admin" }));
    await currentUser.click(screen.getByRole("button", { name: "Change the roles" }));
    await currentUser.click((await findDialog()).getByRole("button", { name: "Change the roles" }));
    expect(await screen.findByRole("button", { name: "Make a setup code" })).toBeVisible();
    expect(await screen.findByText(/The shop has a problem right now/)).toBeVisible();
  });

  it("offers no setup code to those who do not need one", async () => {
    const { codeRequests } = playUser({ roles: ["customer"], has_second_step: true });
    const { currentUser } = renderAdminApp("/users/user-1");
    await currentUser.click(await screen.findByRole("checkbox", { name: "Admin" }));
    await currentUser.click(screen.getByRole("button", { name: "Change the roles" }));
    await currentUser.click((await findDialog()).getByRole("button", { name: "Change the roles" }));
    expect(await screen.findByText("The roles are changed")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Setup code" })).not.toBeInTheDocument();
    expect(codeRequests).toHaveLength(0);
  });

  it("wants at least one role", async () => {
    const { roleRequests } = playUser();
    const { currentUser } = renderAdminApp("/users/user-1");
    await currentUser.click(await screen.findByRole("checkbox", { name: "Customer" }));
    await currentUser.click(screen.getByRole("button", { name: "Change the roles" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose at least one role");
    expect(roleRequests).toHaveLength(0);
  });

  it("says when the user does not exist", async () => {
    answerRequest("get", USER_PATH, () => makeProblem(404, "not_found"));
    renderAdminApp("/users/user-9");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
