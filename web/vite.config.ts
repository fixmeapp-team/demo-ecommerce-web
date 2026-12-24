import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

const webFolder = fileURLToPath(new URL(".", import.meta.url));

/** Which scripts, pictures and addresses the pages may use. Docs: README.md, "Before going online". */
function makeSecurityPolicy(apiAddress: string): string {
  const apiOrigin = URL.canParse(apiAddress) ? new URL(apiAddress).origin : "";
  return [
    "default-src 'self'",
    "script-src 'self'",
    // Admins may use pictures from any address.
    "img-src 'self' data: https: http:",
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigin}`.trim(),
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join("; ");
}

/** Both apps share index.html. The admin app has its own first script, title and place in no search engine. */
function choosePageStart(): Plugin {
  return {
    name: "choose-page-start",
    transformIndexHtml: {
      order: "pre",
      handler: (pageHtml) => ({
        html: pageHtml
          .replace("/src/shop-main.tsx", "/src/admin-main.tsx")
          .replace("<title>Demo Shop</title>", "<title>Demo Shop · Admin</title>"),
        tags: [{ tag: "meta", attrs: { name: "robots", content: "noindex" }, injectTo: "head" }],
      }),
    },
  };
}

/** Not in development: Vite's own scripts there would be refused. */
function addSecurityPolicy(securityPolicy: string): Plugin {
  return {
    name: "add-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: securityPolicy },
        injectTo: "head-prepend",
      },
    ],
  };
}

/** Customers get nothing of the admin app. An import that brings it in stops the build of the shop. */
function refuseAdminCode(): Plugin {
  return {
    name: "refuse-admin-code",
    apply: "build",
    generateBundle(_outputOptions, outputBundle) {
      for (const outputFile of Object.values(outputBundle)) {
        if (outputFile.type !== "chunk") continue;
        const adminModule = outputFile.moduleIds.find((moduleId) =>
          /\/src\/(features\/)?admin/.test(moduleId),
        );
        if (adminModule !== undefined) this.error(`The shop contains admin code: ${adminModule}`);
        if (outputFile.code.includes("/v1/admin")) this.error(`${outputFile.fileName} calls the admin API`);
      }
    },
  };
}

/** `vite` is the shop, `vite --mode admin` the admin app. */
export default defineConfig(({ mode }) => {
  const isAdminApp = mode === "admin";
  const securityPolicy = makeSecurityPolicy(loadEnv(mode, webFolder).VITE_API_URL ?? "");
  return {
    plugins: [
      react(),
      tailwindcss(),
      isAdminApp ? choosePageStart() : refuseAdminCode(),
      addSecurityPolicy(securityPolicy),
    ],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    // Both development servers may run at once.
    cacheDir: isAdminApp ? "node_modules/.vite-admin" : "node_modules/.vite",
    build: { outDir: isAdminApp ? "dist/admin" : "dist/shop", emptyOutDir: true },
    server: { port: isAdminApp ? 5174 : 5173, strictPort: true },
    // As a web server should send them: a page cannot forbid frames by itself.
    preview: {
      headers: { "Content-Security-Policy": `${securityPolicy}; frame-ancestors 'none'` },
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/shared/testing/test-setup.ts"],
      include: ["src/**/*.test.{ts,tsx}"],
      env: { VITE_API_URL: "http://api.test", TZ: "Asia/Ho_Chi_Minh" },
      restoreMocks: true,
    },
  };
});
