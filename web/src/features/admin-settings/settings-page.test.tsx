import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse } from "msw";
import { defaultLanguage } from "@/shared/language/language-code";
import { answerRequest, makeListPage, makeProblem } from "@/shared/testing/fake-api";
import { findAccessibilityProblems } from "@/shared/testing/find-accessibility-problems";
import { renderAdminApp, startAdminTestSession } from "@/shared/testing/render-admin-app";

const SETTINGS_PATH = "/v1/admin/settings";
const makeSettings = (languageCode: string) => ({
  default_language: languageCode,
  updated_at: "2026-12-24T03:00:00Z",
});

beforeEach(() => {
  startAdminTestSession();
  answerRequest("get", SETTINGS_PATH, makeSettings("vi"));
});

async function askForEnglish(currentUser: ReturnType<typeof renderAdminApp>["currentUser"]) {
  await currentUser.selectOptions(await screen.findByLabelText("Default language"), "English");
  await currentUser.click(screen.getByRole("button", { name: "Change the language" }));
  return within(await screen.findByRole("dialog"));
}

it("explains who sees a difference before it changes the language", async () => {
  const changeRequests = answerRequest("patch", SETTINGS_PATH, () => HttpResponse.json(makeSettings("en")));
  const { container, currentUser } = renderAdminApp("/settings");
  expect(await screen.findByLabelText("Default language")).toHaveValue("vi");
  expect(screen.getByRole("button", { name: "Change the language" })).toBeDisabled();
  expect(await findAccessibilityProblems(container)).toEqual([]);

  const languageDialog = await askForEnglish(currentUser);
  expect(languageDialog.getByText(/neither Vietnamese nor English/)).toBeVisible();
  expect(changeRequests).toHaveLength(0);
  await currentUser.click(languageDialog.getByRole("button", { name: "Change the language" }));
  expect(await screen.findByText("The default language is changed")).toBeVisible();
  expect(await changeRequests[0]?.json()).toEqual({ default_language: "en" });
  expect(defaultLanguage.readText()).toBe("en");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Change the language" })).toBeDisabled();
});

it("shows how many names are missing, and leads to them", async () => {
  answerRequest("patch", SETTINGS_PATH, () =>
    makeProblem(409, "names_missing", { fieldCodes: { products: "missing_name" } }),
  );
  answerRequest("get", "/v1/categories", makeListPage());
  const productRequests = answerRequest("get", "/v1/admin/products", makeListPage());
  const { currentUser, getPageAddress } = renderAdminApp("/settings");
  const languageDialog = await askForEnglish(currentUser);
  await currentUser.click(languageDialog.getByRole("button", { name: "Change the language" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("products is missing_name");
  await currentUser.click(screen.getByRole("link", { name: "Show them" }));
  await waitFor(() => expect(productRequests).toHaveLength(1));
  expect(getPageAddress()).toBe("/products?state=shown&missing=en");
  const sentQuery = new URL(productRequests[0]?.url ?? "").searchParams;
  expect(sentQuery.get("filter[missing_language]")).toBe("en");
  expect(sentQuery.get("filter[is_active]")).toBe("true");
});
