import createClient, { type Middleware } from "openapi-fetch";
import { getLanguageCode } from "@/shared/language/language-code";
import { findCurrentMarket } from "@/shared/market/current-market";
import { normalizeAddress } from "@/shared/settings/app-settings";
import { accessToken } from "./access-token";
import { ApiProblem, readProblemResponse } from "./api-problem";
import type { paths } from "./contract-types";

const BEARER_PREFIX = "Bearer ";
const MARKET_HEADER = "X-Market";

const shopMiddleware: Middleware = {
  onRequest({ request: apiRequest }) {
    const currentToken = accessToken.readText();
    const currentMarket = findCurrentMarket();
    apiRequest.headers.set("Accept", "application/json");
    apiRequest.headers.set("Accept-Language", getLanguageCode());
    if (currentMarket && !apiRequest.headers.has(MARKET_HEADER)) {
      apiRequest.headers.set(MARKET_HEADER, currentMarket.code);
    }
    if (currentToken !== null) apiRequest.headers.set("Authorization", BEARER_PREFIX + currentToken);
  },

  async onResponse({ request: apiRequest, response: apiResponse }) {
    if (apiResponse.ok) return;
    const apiProblem = await readProblemResponse(apiResponse);
    // A late answer to an old token must not end the session that replaced it.
    if (
      apiProblem.problemCode === "unauthenticated" &&
      apiRequest.headers.get("Authorization") === BEARER_PREFIX + accessToken.readText()
    ) {
      accessToken.writeText(null);
    }
    throw apiProblem;
  },

  onError({ error: thrownError }) {
    if (thrownError instanceof DOMException && thrownError.name === "AbortError") return;
    return new ApiProblem({ statusCode: 0, problemCode: "network_error" });
  },
};

/**
 * Calls the API with the paths and types of `contracts/openapi.yaml`. Every
 * failure is thrown as an `ApiProblem`.
 */
export const shopApi = createClient<paths>({
  baseUrl: normalizeAddress(import.meta.env.VITE_API_URL),
  fetch: (apiRequest) => globalThis.fetch(apiRequest),
});
shopApi.use(shopMiddleware);

/** The body of a successful answer: `await readAnswer(shopApi.GET("/v1/me"))`. */
export async function readAnswer<AnswerBody>(
  pendingAnswer: Promise<{ data?: AnswerBody }>,
): Promise<NonNullable<AnswerBody>> {
  const { data: answerBody } = await pendingAnswer;
  if (answerBody === undefined || answerBody === null) {
    throw new ApiProblem({ statusCode: 200, problemCode: "unexpected_answer" });
  }
  return answerBody;
}
