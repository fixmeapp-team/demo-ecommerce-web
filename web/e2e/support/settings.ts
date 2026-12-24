/**
 * The backend under test, without a slash at the end. The admin tests need it on
 * localhost, like the apps: browsers send the session cookie only within one site.
 */
export const apiAddress = (process.env.BASE_URL ?? "http://localhost:8001").replace(/\/+$/, "");

/** The backends accept calls from this address only (`CORS_ALLOWED_ORIGINS`). */
export const sitePort = process.env.WEB_PORT ?? "5173";
export const siteAddress = `http://localhost:${sitePort}`;

/** The same for the admin app (`ADMIN_WEB_ORIGINS`). */
export const adminPort = process.env.ADMIN_WEB_PORT ?? "5174";
export const adminAddress = `http://localhost:${adminPort}`;
