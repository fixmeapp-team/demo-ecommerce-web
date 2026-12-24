import { makeSignInPath, readReturnPath } from "./return-path";

const readFrom = (signInPath: string) => readReturnPath(new URL(signInPath, "http://localhost").searchParams);

it.each(["/", "/cart", "/products?q=loa&sort=price"])("leads back to %s", (returnPath) => {
  expect(readFrom(makeSignInPath(returnPath))).toBe(returnPath);
});

it.each([
  "https://evil.example",
  "//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "javascript:alert(1)",
  "cart",
  "/sign-in",
])("does not lead to %j", (returnText) => {
  expect(readReturnPath(new URLSearchParams({ return_to: returnText }))).toBe("/");
});
