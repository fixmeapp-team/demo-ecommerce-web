import type { InterfaceTexts } from "@/shared/language/text-en";
import type { FieldError, ProblemDetail } from "./contract-models";

type ApiProblemDetails = {
  /** HTTP status, 0 when there was no answer. */
  statusCode: number;
  /** `code` of the contract, or `network_error` or `unexpected_answer`. */
  problemCode: string;
  /** For the user, in the request language. Missing when the API did not write one. */
  userMessage?: string | undefined;
  fieldErrors?: FieldError[];
  waitSeconds?: number | undefined;
};

/** The only error that the API client throws. */
export class ApiProblem extends Error {
  readonly statusCode: number;
  readonly problemCode: string;
  readonly userMessage: string | undefined;
  readonly fieldErrors: FieldError[];
  readonly waitSeconds: number | undefined;

  constructor(problemDetails: ApiProblemDetails) {
    super(`${problemDetails.problemCode} (${problemDetails.statusCode})`);
    this.name = "ApiProblem";
    this.statusCode = problemDetails.statusCode;
    this.problemCode = problemDetails.problemCode;
    this.userMessage = problemDetails.userMessage;
    this.fieldErrors = problemDetails.fieldErrors ?? [];
    this.waitSeconds = problemDetails.waitSeconds;
  }

  /** No answer, or a fault of the server: the same request may work later. */
  isTemporary(): boolean {
    return this.statusCode === 0 || this.statusCode >= 500;
  }
}

export function hasProblemCode(thrownError: unknown, problemCode: string): thrownError is ApiProblem {
  return thrownError instanceof ApiProblem && thrownError.problemCode === problemCode;
}

export async function readProblemResponse(errorResponse: Response): Promise<ApiProblem> {
  const statusCode = errorResponse.status;
  const waitSeconds = Number.parseInt(errorResponse.headers.get("Retry-After") ?? "", 10);
  let problemBody: Partial<ProblemDetail> = {};
  try {
    const answerBody: unknown = await errorResponse.json();
    if (typeof answerBody === "object" && answerBody !== null) problemBody = answerBody;
  } catch {
    // Not JSON, such as the error page of a proxy.
  }
  return new ApiProblem({
    statusCode,
    problemCode: problemBody.code ?? "unexpected_answer",
    userMessage: problemBody.detail ?? problemBody.title,
    fieldErrors: problemBody.errors ?? [],
    waitSeconds: Number.isNaN(waitSeconds) ? undefined : waitSeconds,
  });
}

/** What to tell the user. The API's own texts are already in the user's language. */
export function describeProblem(thrownError: unknown, texts: InterfaceTexts): string {
  if (!(thrownError instanceof ApiProblem)) return texts.problem.unexpected;
  if (thrownError.statusCode === 0) return texts.problem.offline;
  if (thrownError.waitSeconds !== undefined && thrownError.statusCode === 429) {
    return texts.problem.waitSeconds(thrownError.waitSeconds);
  }
  if (thrownError.isTemporary()) return texts.problem.serverFailure;
  // The market was closed while the page was open. After reloading, the shop explains it.
  if (thrownError.problemCode === "unknown_market") return texts.problem.closedMarket;
  return thrownError.userMessage ?? texts.problem.unexpected;
}
