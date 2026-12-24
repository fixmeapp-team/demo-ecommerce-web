import { readFileSync } from "node:fs";
import { adminAddress, apiAddress } from "./settings.ts";
import { makeTimeCode, waitForNextCode } from "./time-code.ts";

type DemoAccount = { email: string; password: string; roles: string[]; two_factor_secret?: string };
export type DemoAdmin = { email: string; password: string; secretText: string };

export const ADMIN_COOKIE = "admin_session";
const CODE_TRY_LIMIT = 4;

export function readDemoAdmin(): DemoAdmin {
  const fixtureUrl = new URL("../../../contracts/fixtures/demo-shop.json", import.meta.url);
  const { accounts: demoAccounts } = JSON.parse(readFileSync(fixtureUrl, "utf8")) as {
    accounts: DemoAccount[];
  };
  const adminAccount = demoAccounts.find((demoAccount) => demoAccount.roles.includes("admin"));
  if (adminAccount?.two_factor_secret === undefined) {
    throw new Error("contracts/fixtures/demo-shop.json has no admin with a second step");
  }
  const { email, password, two_factor_secret: secretText } = adminAccount;
  return { email, password, secretText };
}

/** What the admin app sends with every request, written by hand. */
export const makeAdminHeaders = (cookieText: string) => ({
  Origin: adminAddress,
  Cookie: `${ADMIN_COOKIE}=${cookieText}`,
});

async function sendStep(stepPath: string, requestBody: object, cookieText = ""): Promise<Response> {
  return fetch(`${apiAddress}/v1/admin/session${stepPath}`, {
    method: "POST",
    headers: {
      ...makeAdminHeaders(cookieText),
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });
}

/** Signs the demo admin in without a browser, and returns the value of the session cookie. */
export async function startAdminSession(): Promise<string> {
  const { email, password, secretText } = readDemoAdmin();
  const passwordAnswer = await sendStep("", { login: email, password });
  const cookieText = passwordAnswer.headers
    .getSetCookie()
    .find((cookieLine) => cookieLine.startsWith(`${ADMIN_COOKIE}=`))
    ?.split(";")[0]
    ?.slice(ADMIN_COOKIE.length + 1);
  if (!passwordAnswer.ok || cookieText === undefined) {
    throw new Error(`The password of ${email} is refused: ${passwordAnswer.status}`);
  }
  for (let tryNumber = 1; ; tryNumber += 1) {
    const codeAnswer = await sendStep("/two-factor-code", { code: makeTimeCode(secretText) }, cookieText);
    if (codeAnswer.ok) return cookieText;
    if (codeAnswer.status !== 422 || tryNumber === CODE_TRY_LIMIT) {
      throw new Error(`The code of ${email} is refused: ${codeAnswer.status} ${await codeAnswer.text()}`);
    }
    await waitForNextCode();
  }
}
