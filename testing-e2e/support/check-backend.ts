import { startAdminSession } from "./admin-session.ts";
import { adminAddress, apiAddress, siteAddress } from "./settings.ts";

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

async function checkOrigin(pageAddress: string, settingName: string) {
  const { headers: answerHeaders } = await fetch(`${apiAddress}/v1/health`, {
    headers: { Origin: pageAddress },
  });
  if (answerHeaders.get("Access-Control-Allow-Origin") !== null) return;
  throw new Error(`The backend does not accept calls from ${pageAddress}. Add it to ${settingName}.`);
}

/** Runs once before the tests: without a usable backend, one clear message instead of many failed tests. */
export default async function checkBackend() {
  await checkHealth();
  await checkOrigin(siteAddress, "CORS_ALLOWED_ORIGINS");
  await checkOrigin(adminAddress, "ADMIN_WEB_ORIGINS");
  // One session for all tests. The workers get the environment of this process.
  process.env.E2E_ADMIN_COOKIE = await startAdminSession().catch((thrownError: unknown) => {
    throw new Error("The demo admin cannot sign in. Load the demo data with: ./dev fresh", {
      cause: thrownError,
    });
  });
}
