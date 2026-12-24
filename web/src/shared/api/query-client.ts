import { QueryClient } from "@tanstack/react-query";
import { ApiProblem } from "./api-problem";

const READ_RETRY_LIMIT = 2;

/** Reading is repeated after a temporary failure. Writing never is: it could happen twice. */
export function createQueryClient(retryDelay?: number): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (failureCount, thrownError) =>
          thrownError instanceof ApiProblem && thrownError.isTemporary() && failureCount < READ_RETRY_LIMIT,
        ...(retryDelay === undefined ? {} : { retryDelay }),
      },
      mutations: { retry: false },
    },
  });
}
