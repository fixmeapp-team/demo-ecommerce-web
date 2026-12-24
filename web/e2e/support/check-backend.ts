import { readFileSync } from "node:fs";
import { callApi } from "./shop-api.ts";
import { apiAddress, siteAddress } from "./settings.ts";

type DemoAccount = { email: string; password: string; roles: string[] };

function findAdminAccount(): DemoAccount {
  const fixtureUrl = new URL("../../../contracts/fixtures/demo-shop.json", import.meta.url);
  const { accounts: demoAccounts } = JSON.parse(readFileSync(fixtureUrl, "utf8")) as {
    accounts: DemoAccount[];
  };
  const adminAccount = demoAccounts.find((demoAccount) => demoAccount.roles.includes("admin"));
  if (adminAccount === undefined) throw new Error("contracts/fixtures/demo-shop.json has no admin account");
  return adminAccount;
}

async function checkHealth() {
  const healthAnswer = await fetch(`${apiAddress}/v1/health`, { signal: AbortSignal.timeout(5000) }).catch(
    () => undefined,
  );
  if (healthAnswer?.ok) return;
  const foundState = healthAnswer === undefined ? "does not answer" : `answers ${healthAnswer.status}`;
  throw new Error(
    `The backend at ${apiAddress} ${foundState}. Start it with: ./dev up php. Then load the demo data with: ./dev fresh`,
  );
}

async function checkOrigin() {
  const { headers: answerHeaders } = await fetch(`${apiAddress}/v1/health`, {
    headers: { Origin: siteAddress },
  });
  if (answerHeaders.get("Access-Control-Allow-Origin") !== null) return;
  throw new Error(`The backend does not accept calls from ${siteAddress}. Add it to CORS_ALLOWED_ORIGINS.`);
}

/** Runs once before the tests: without a usable backend, one clear message instead of many failed tests. */
export default async function checkBackend() {
  await checkHealth();
  await checkOrigin();
  const { email: adminEmail, password: adminPassword } = findAdminAccount();
  const adminSession = await callApi("POST", "/v1/auth/login", {
    requestBody: { login: adminEmail, password: adminPassword },
  }).catch((thrownError: unknown) => {
    throw new Error("The demo admin cannot sign in. Load the demo data with: ./dev fresh", {
      cause: thrownError,
    });
  });
  // One session for all tests. The workers get the environment of this process.
  process.env.E2E_ADMIN_TOKEN = (adminSession as { access_token: string }).access_token;
}
