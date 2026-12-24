import { accessToken } from "@/shared/api/access-token";
import type { User } from "@/shared/api/contract-models";
import { answerRequest } from "./fake-api";
import { makeCart, makeUser } from "./sample-shop";

/** The user is signed in before the test starts. */
export function startTestSession(changedPart: Partial<User> = {}): User {
  const signedInUser = makeUser(changedPart);
  accessToken.writeText("1|session");
  answerRequest("get", "/v1/me", signedInUser);
  answerRequest("get", "/v1/me/cart", makeCart());
  return signedInUser;
}
