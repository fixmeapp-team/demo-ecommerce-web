import { readAnswer, shopApi } from "@/shared/api/api-client";
import { defaultLanguage, hasOwnLanguage } from "./language-code";

/** Longer than this, nobody should wait for a page only because of its language. */
const WAIT_LIMIT_MS = 3000;

/** Asks the API which language admins have set. When it does not answer, the last known one stays. */
async function loadDefaultLanguage(): Promise<void> {
  try {
    const { items: languageItems } = await readAnswer(
      shopApi.GET("/v1/languages", { signal: AbortSignal.timeout(WAIT_LIMIT_MS) }),
    );
    const defaultCode = languageItems.find((languageItem) => languageItem.is_default)?.code;
    if (defaultCode !== undefined) defaultLanguage.writeText(defaultCode);
  } catch {
    // The admin app is still usable in the language of the last visit, or else in Vietnamese.
  }
}

/**
 * Call it before the first page is shown. Only users whose language depends
 * on the setting wait for it, so that nobody sees the page in a wrong language first.
 */
export async function prepareLanguage(): Promise<void> {
  const languageLoading = loadDefaultLanguage();
  if (!hasOwnLanguage()) await languageLoading;
}
