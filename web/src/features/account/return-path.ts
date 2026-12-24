const SIGN_IN_PATHS = ["/sign-in", "/sign-up"];
const RETURN_PARAMETER = "return_to";

/** The address of the sign-in page that leads back to `returnPath` afterwards. */
export function makeSignInPath(returnPath: string, signInPath = "/sign-in"): string {
  if (returnPath === "/") return signInPath;
  return `${signInPath}?${new URLSearchParams({ [RETURN_PARAMETER]: returnPath }).toString()}`;
}

/** Where to go after signing in. Only pages of the shop: the address may come from anyone. */
export function readReturnPath(searchParams: URLSearchParams): string {
  const returnText = searchParams.get(RETURN_PARAMETER) ?? "/";
  if (!returnText.startsWith("/") || !URL.canParse(returnText, window.location.origin)) return "/";
  const returnAddress = new URL(returnText, window.location.origin);
  if (returnAddress.origin !== window.location.origin || SIGN_IN_PATHS.includes(returnAddress.pathname))
    return "/";
  return returnAddress.pathname + returnAddress.search;
}
