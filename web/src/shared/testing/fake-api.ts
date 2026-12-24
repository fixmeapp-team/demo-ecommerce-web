import { http, HttpResponse, type DefaultBodyType, type HttpResponseResolver } from "msw";
import { setupServer } from "msw/node";

/** Plays the backend in tests. Give it the answers that a test needs with `answerRequest`. */
export const fakeApi = setupServer();

type HttpMethod = "get" | "post" | "put" | "patch" | "delete";
type AnswerResolver = HttpResponseResolver<Record<string, string>, DefaultBodyType, DefaultBodyType>;

/**
 * Answers a path of the contract, such as `/v1/products/:productId`, with a
 * JSON body or a function that makes the response. Returns every request it got.
 */
export function answerRequest(httpMethod: HttpMethod, urlPath: string, answer: object | AnswerResolver) {
  const receivedRequests: Request[] = [];
  fakeApi.use(
    http[httpMethod]<Record<string, string>, DefaultBodyType, DefaultBodyType>(
      `http://api.test${urlPath}`,
      (resolverInfo) => {
        receivedRequests.push(resolverInfo.request.clone() as Request);
        return typeof answer === "function"
          ? (answer as AnswerResolver)(resolverInfo)
          : HttpResponse.json(answer);
      },
    ),
  );
  return receivedRequests;
}

type ProblemOptions = {
  detail?: string;
  /** `{ "shipping_address.city": "required" }` */
  fieldCodes?: Record<string, string>;
  headers?: Record<string, string>;
};

/** An error answer as the contract describes it. */
export function makeProblem(statusCode: number, problemCode: string, problemOptions: ProblemOptions = {}) {
  const { detail, fieldCodes = {}, headers } = problemOptions;
  const problemBody = {
    type: `/problems/${problemCode}`,
    title: `Title of ${problemCode}`,
    status: statusCode,
    code: problemCode,
    ...(detail === undefined ? {} : { detail }),
    errors: Object.entries(fieldCodes).map(([field, code]) => ({
      field,
      code,
      message: `${field} is ${code}`,
    })),
  };
  return HttpResponse.json(problemBody, {
    status: statusCode,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });
}

/** The first page of a list that has only this page. */
export function makeListPage<ListItem>(...listItems: ListItem[]) {
  return { items: listItems, next_cursor: null, has_more: false, total_count: listItems.length };
}
