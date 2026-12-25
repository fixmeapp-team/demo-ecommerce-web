import { adminRoutes } from "@/app/admin-routes";
import type { AdminSession } from "@/shared/api/contract-models";
import { answerRequest } from "./fake-api";
import { renderRoutes } from "./render-routes";
import { makeAdminSession } from "./sample-shop";

/** Opens the whole admin app at an address. */
export const renderAdminApp = (pageAddress = "/") => renderRoutes(adminRoutes, pageAddress);

/** The admin is signed in before the test starts. Returns the requests that ask for the session. */
export function startAdminTestSession(changedPart: Partial<AdminSession> = {}) {
  return answerRequest("get", "/v1/admin/session", makeAdminSession(changedPart));
}
