import "./app/app-styles.css";
import { adminRoutes } from "./app/admin-routes";
import { startApp } from "./app/start-app";

const rootElement = document.getElementById("app-root");
if (rootElement === null) throw new Error("index.html has no #app-root");
startApp(rootElement, import.meta.env, { appRoutes: adminRoutes });
