import { HttpResponse } from "msw";
import { chosenLanguage } from "@/shared/language/language-code";
import { interfaceTextMap } from "@/shared/language/use-language";
import { answerRequest, makeProblem } from "@/shared/testing/fake-api";
import { accessToken } from "./access-token";
import { readAnswer, shopApi } from "./api-client";
import { ApiProblem, describeProblem } from "./api-problem";

async function catchProblem(pendingAnswer: Promise<unknown>): Promise<ApiProblem> {
  const thrownError = await pendingAnswer.then(
    () => undefined,
    (caughtError: unknown) => caughtError,
  );
  expect(thrownError).toBeInstanceOf(ApiProblem);
  return thrownError as ApiProblem;
}

describe("shopApi", () => {
  it("sends the language, and the token when there is one", async () => {
    const receivedRequests = answerRequest("get", "/v1/languages", {
      items: [],
      next_cursor: null,
      has_more: false,
    });
    await shopApi.GET("/v1/languages");
    accessToken.writeText("1|secret");
    chosenLanguage.writeText("vi");
    await shopApi.GET("/v1/languages");

    expect(receivedRequests[0]?.headers.get("Accept-Language")).toBe("en");
    expect(receivedRequests[0]?.headers.get("Authorization")).toBeNull();
    expect(receivedRequests[1]?.headers.get("Accept-Language")).toBe("vi");
    expect(receivedRequests[1]?.headers.get("Authorization")).toBe("Bearer 1|secret");
  });

  it("writes filters the way the contract names them", async () => {
    const receivedRequests = answerRequest("get", "/v1/products", {
      items: [],
      next_cursor: null,
      has_more: false,
    });
    await shopApi.GET("/v1/products", {
      params: { query: { "filter[price][gte]": 100, q: "loa & tai nghe" } },
    });
    const { searchParams } = new URL(receivedRequests[0]?.url ?? "");
    expect(Object.fromEntries(searchParams)).toEqual({ "filter[price][gte]": "100", q: "loa & tai nghe" });
  });

  it("turns problem details into an ApiProblem with every field error", async () => {
    answerRequest("post", "/v1/auth/login", () =>
      makeProblem(422, "validation_failed", {
        detail: "2 fields",
        fieldCodes: { login: "required", password: "required" },
      }),
    );
    const apiProblem = await catchProblem(
      shopApi.POST("/v1/auth/login", { body: { login: "", password: "" } }),
    );
    expect(apiProblem).toMatchObject({
      statusCode: 422,
      problemCode: "validation_failed",
      userMessage: "2 fields",
    });
    expect(apiProblem.fieldErrors.map((fieldError) => [fieldError.field, fieldError.code])).toEqual([
      ["login", "required"],
      ["password", "required"],
    ]);
  });

  it("survives an answer that is not JSON", async () => {
    answerRequest("get", "/v1/languages", () => HttpResponse.html("<h1>Bad gateway</h1>", { status: 502 }));
    const apiProblem = await catchProblem(shopApi.GET("/v1/languages"));
    expect(apiProblem).toMatchObject({ statusCode: 502, problemCode: "unexpected_answer" });
  });

  it("reports a network failure", async () => {
    answerRequest("get", "/v1/languages", () => HttpResponse.error());
    const apiProblem = await catchProblem(shopApi.GET("/v1/languages"));
    expect(apiProblem).toMatchObject({ statusCode: 0, problemCode: "network_error" });
  });

  it("ends the session when the token no longer works", async () => {
    accessToken.writeText("1|old");
    answerRequest("get", "/v1/me", () => makeProblem(401, "unauthenticated"));
    await catchProblem(readAnswer(shopApi.GET("/v1/me")));
    expect(accessToken.readText()).toBeNull();
  });

  it("keeps a session that started while the old one was refused", async () => {
    accessToken.writeText("1|old");
    answerRequest("get", "/v1/me", () => {
      accessToken.writeText("2|new");
      return makeProblem(401, "unauthenticated");
    });
    await catchProblem(readAnswer(shopApi.GET("/v1/me")));
    expect(accessToken.readText()).toBe("2|new");
  });

  it("does not take a wrong password for the end of the session", async () => {
    accessToken.writeText("1|valid");
    answerRequest("post", "/v1/auth/login", () => makeProblem(401, "invalid_credentials"));
    await catchProblem(shopApi.POST("/v1/auth/login", { body: { login: "an", password: "wrong" } }));
    expect(accessToken.readText()).toBe("1|valid");
  });
});

describe("describeProblem", () => {
  const { en: texts } = interfaceTextMap;

  it.each([
    [{ statusCode: 0, problemCode: "network_error" }, texts.problem.offline],
    [
      { statusCode: 429, problemCode: "rate_limited", waitSeconds: 30 },
      "That was too fast. Try again in 30 seconds.",
    ],
    [
      { statusCode: 500, problemCode: "internal_error", userMessage: "Server error" },
      texts.problem.serverFailure,
    ],
    [{ statusCode: 409, problemCode: "new_code", userMessage: "From the API" }, "From the API"],
    [{ statusCode: 418, problemCode: "unexpected_answer" }, texts.problem.unexpected],
  ])("explains %j", (problemDetails, expectedText) => {
    expect(describeProblem(new ApiProblem(problemDetails), texts)).toBe(expectedText);
  });

  it("explains errors that are not from the API", () => {
    expect(describeProblem(new Error("Broken"), texts)).toBe(texts.problem.unexpected);
  });
});
