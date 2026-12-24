import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { createQueryClient } from "@/shared/api/query-client";

/** Runs a hook that reads from the API. Retries do not wait. */
export function renderHookWithQuery<HookResult>(callHook: () => HookResult) {
  const queryClient = createQueryClient(0);
  return renderHook(callHook, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
}
