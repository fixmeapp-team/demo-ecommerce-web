import "./app/app-styles.css";
import { adminRoutes } from "./app/admin-routes";
import { startApp } from "./app/start-app";
import { prepareLanguage } from "./shared/language/default-language";

const rootElement = document.getElementById("app-root");
if (rootElement === null) throw new Error("index.html has no #app-root");
void startApp(rootElement, import.meta.env, {
  appRoutes: adminRoutes,
  prepareApp: async () => {
    await prepareLanguage();
    return "/";
  },
});
