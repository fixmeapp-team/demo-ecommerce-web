/** The backend under test, without a slash at the end. */
export const apiAddress = (process.env.BASE_URL ?? "http://localhost:8001").replace(/\/+$/, "");

/** The backends accept calls from this address only (`CORS_ALLOWED_ORIGINS`). */
export const sitePort = process.env.WEB_PORT ?? "5173";
export const siteAddress = `http://localhost:${sitePort}`;
