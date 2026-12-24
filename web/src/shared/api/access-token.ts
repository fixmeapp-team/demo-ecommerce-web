import { createStoredText } from "@/shared/storage/stored-text";

/**
 * The access token of the signed-in user, `null` for visitors. Any script on
 * the page could read it, so the app loads no scripts from other places.
 */
export const accessToken = createStoredText("access-token");
