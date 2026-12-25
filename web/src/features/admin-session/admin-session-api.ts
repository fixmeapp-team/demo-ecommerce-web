import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import type { Middleware } from "openapi-fetch";
import { hasProblemCode, readProblemResponse } from "@/shared/api/api-problem";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import type { AdminSession } from "@/shared/api/contract-models";
import { noteAdminRequest, startSessionClock, stopSessionClock } from "./session-clock";

const ADMIN_PREFIX = "/v1/admin/";
const SESSION_PATH = "/v1/admin/session";
const SESSION_KEY = ["admin-session"];

/** Tells the other tabs, which share the cookie. Nothing about the session is stored. */
const tabChannel = new BroadcastChannel("demo-shop.admin-session");
type TabMessage = "request-sent" | "session-changed";
const tellTabs = (tabMessage: TabMessage) => tabChannel.postMessage(tabMessage);

const refusalListeners = new Set<() => void>();

/** The cookie goes only to the admin area. The app cannot read it, so it never knows the secret. */
const sessionMiddleware: Middleware = {
  onRequest({ request: apiRequest }) {
    if (!new URL(apiRequest.url).pathname.startsWith(ADMIN_PREFIX)) return;
    return new Request(apiRequest, { credentials: "include" });
  },

  async onResponse({ request: apiRequest, response: apiResponse }) {
    const { pathname: apiPath } = new URL(apiRequest.url);
    if (!apiPath.startsWith(ADMIN_PREFIX)) return;
    if (apiResponse.ok) {
      noteAdminRequest();
      tellTabs("request-sent");
      return;
    }
    const isSessionQuestion = apiPath === SESSION_PATH && apiRequest.method === "GET";
    if (isSessionQuestion || ![401, 403].includes(apiResponse.status)) return;
    const { problemCode } = await readProblemResponse(apiResponse.clone());
    // These say something about a password, not about the session.
    if (["invalid_credentials", "password_confirmation_required"].includes(problemCode)) return;
    for (const notifyListener of refusalListeners) notifyListener();
  },
};
shopApi.use(sessionMiddleware);

/** For changes that ask for the password again. It counts for some minutes. */
export async function confirmPassword(plainPassword: string): Promise<void> {
  await shopApi.POST("/v1/admin/session/confirm-password", { body: { password: plainPassword } });
}

/** The running session, or `null`: a missing session is an answer, not a failure. */
async function readSession(abortSignal: AbortSignal): Promise<AdminSession | null> {
  try {
    const adminSession = await readAnswer(shopApi.GET(SESSION_PATH, { signal: abortSignal }));
    startSessionClock(adminSession);
    return adminSession;
  } catch (thrownError) {
    if (!hasProblemCode(thrownError, "unauthenticated") && !hasProblemCode(thrownError, "forbidden")) {
      throw thrownError;
    }
    stopSessionClock();
    return null;
  }
}

/** The app asks for its session at the start, and again when the API refuses a request. */
export function useAdminSession() {
  const sessionQuery = useQuery({
    queryKey: SESSION_KEY,
    queryFn: ({ signal: abortSignal }) => readSession(abortSignal),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
  return {
    adminSession: sessionQuery.data,
    sessionError: sessionQuery.error,
    reloadSession: () => void sessionQuery.refetch(),
  };
}

function keepSession(queryClient: QueryClient, adminSession: AdminSession | null) {
  if (adminSession === null) stopSessionClock();
  else startSessionClock(adminSession);
  queryClient.setQueryData(SESSION_KEY, adminSession);
}

/** What the sign-in pages do. The answer of each step says which one comes next. */
export function useSessionActions() {
  const queryClient = useQueryClient();

  const showSession = useCallback(
    (adminSession: AdminSession | null) => {
      keepSession(queryClient, adminSession);
      if (adminSession?.next_step !== null) return;
      // What failed because the session had ended is read again. Forms stay as they are.
      void queryClient.invalidateQueries({ predicate: ({ state }) => state.status === "error" });
      tellTabs("session-changed");
    },
    [queryClient],
  );

  return {
    showSession,
    enterPassword: async (credentials: { login: string; password: string }) =>
      showSession(await readAnswer(shopApi.POST(SESSION_PATH, { body: credentials }))),
    enterCode: async (timeCode: string) =>
      showSession(
        await readAnswer(shopApi.POST("/v1/admin/session/two-factor-code", { body: { code: timeCode } })),
      ),
    enterRecoveryCode: async (recoveryCode: string) => {
      const adminSession = await readAnswer(
        shopApi.POST("/v1/admin/session/recovery-code", { body: { recovery_code: recoveryCode } }),
      );
      showSession(adminSession);
      return adminSession;
    },
    startSetup: (setupCode: string) =>
      readAnswer(shopApi.POST("/v1/admin/session/two-factor-setup", { body: { setup_code: setupCode } })),
    /** Call `showSession` with the answer's session after the recovery codes were shown. */
    confirmSetup: (timeCode: string) =>
      readAnswer(shopApi.POST("/v1/admin/session/two-factor-setup/confirm", { body: { code: timeCode } })),
    /** Only the API can end the session: when it does not answer, this fails and the session stays. */
    endSession: async () => {
      try {
        await shopApi.DELETE(SESSION_PATH);
      } catch (thrownError) {
        if (!hasProblemCode(thrownError, "unauthenticated")) throw thrownError;
      }
      keepSession(queryClient, null);
      queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0] });
      tellTabs("session-changed");
    },
    /** The time is over. The API has not said so yet, but would. */
    dropSession: () => keepSession(queryClient, null),
    extendSession: () => queryClient.refetchQueries({ queryKey: SESSION_KEY }),
  };
}

/** Asks for the session again when the API refuses a request, or when another tab signed in or out. */
export function useSessionWatch() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const askAgain = () => void queryClient.refetchQueries({ queryKey: SESSION_KEY });
    const handleMessage = ({ data: tabMessage }: MessageEvent<TabMessage>) => {
      if (tabMessage === "session-changed") askAgain();
      else noteAdminRequest();
    };
    refusalListeners.add(askAgain);
    tabChannel.addEventListener("message", handleMessage);
    return () => {
      refusalListeners.delete(askAgain);
      tabChannel.removeEventListener("message", handleMessage);
    };
  }, [queryClient]);
}
