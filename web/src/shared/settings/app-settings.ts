export type AppSettings = {
  /** Address of the backend, without a slash at the end. */
  apiBaseUrl: string;
};

export class MissingSettingError extends Error {
  readonly settingName: string;

  constructor(settingName: string, settingProblem: string) {
    super(`${settingName} ${settingProblem}`);
    this.name = "MissingSettingError";
    this.settingName = settingName;
  }
}

/** An address to which paths can be added: without spaces, and without a slash at the end. */
export function normalizeAddress(webAddress: unknown): string {
  return String(webAddress ?? "")
    .trim()
    .replace(/\/+$/, "");
}

/** Reads the settings once, so that a wrong one is reported at the start and not by the first request. */
export function readAppSettings(environmentMap: Record<string, unknown>): AppSettings {
  const apiAddress = String(environmentMap.VITE_API_URL ?? "").trim();
  if (apiAddress === "") {
    throw new MissingSettingError("VITE_API_URL", "is not set");
  }
  if (!/^https?:\/\//.test(apiAddress) || !URL.canParse(apiAddress)) {
    throw new MissingSettingError("VITE_API_URL", `is not a web address: ${apiAddress}`);
  }
  return { apiBaseUrl: normalizeAddress(apiAddress) };
}
