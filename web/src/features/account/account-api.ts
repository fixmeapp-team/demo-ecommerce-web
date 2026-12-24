import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { accessToken } from "@/shared/api/access-token";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import type { RegisterRequest, UpdateMeRequest, User } from "@/shared/api/contract-models";
import { makePrivateKey, useAccessToken } from "@/shared/api/private-data";

const makeUserKey = (currentToken: string | null) => makePrivateKey(currentToken, "me");

/** The signed-in user. `isSignedIn` is known at once, `currentUser` after it was loaded. */
export function useCurrentUser() {
  const currentToken = useAccessToken();
  const userQuery = useQuery({
    queryKey: makeUserKey(currentToken),
    queryFn: ({ signal: abortSignal }) => readAnswer(shopApi.GET("/v1/me", { signal: abortSignal })),
    enabled: currentToken !== null,
  });
  return {
    isSignedIn: currentToken !== null,
    currentUser: userQuery.data,
    userError: userQuery.error,
    reloadUser: () => void userQuery.refetch(),
  };
}

function startSession(queryClient: QueryClient, authToken: { access_token: string; user: User }) {
  queryClient.setQueryData(makeUserKey(authToken.access_token), authToken.user);
  accessToken.writeText(authToken.access_token);
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials: { login: string; password: string }) =>
      readAnswer(shopApi.POST("/v1/auth/login", { body: credentials })),
    onSuccess: (authToken) => startSession(queryClient, authToken),
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newAccount: RegisterRequest) =>
      readAnswer(shopApi.POST("/v1/auth/register", { body: newAccount })),
    onSuccess: (authToken) => startSession(queryClient, authToken),
  });
}

/** Signs out in the browser at once, whether or not the API can be told. */
export function signOut() {
  const endedToken = accessToken.readText();
  accessToken.writeText(null);
  if (endedToken === null) return;
  shopApi.POST("/v1/auth/logout", { headers: { Authorization: `Bearer ${endedToken}` } }).catch(() => {});
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  return useMutation({
    mutationFn: (changedFields: UpdateMeRequest) =>
      readAnswer(shopApi.PATCH("/v1/me", { body: changedFields })),
    onSuccess: (changedUser) => queryClient.setQueryData(makeUserKey(currentToken), changedUser),
  });
}
