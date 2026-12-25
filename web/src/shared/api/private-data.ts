import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useEffect } from "react";
import { useStoredText } from "@/shared/storage/stored-text";
import { accessToken } from "./access-token";

const PRIVATE_PREFIX = "private";

export function useAccessToken(): string | null {
  return useStoredText(accessToken);
}

/**
 * The query key for data of one user. It holds the token, so another user never sees it.
 * The admin app has no token: it forgets all data when the admin signs out.
 */
export function makePrivateKey(currentToken: string | null, ...keyParts: unknown[]): QueryKey {
  return [PRIVATE_PREFIX, currentToken, ...keyParts];
}

/** Forgets the data of a user who is no longer signed in. */
export function usePrivateDataCleanup() {
  const queryClient = useQueryClient();
  const currentToken = useAccessToken();
  useEffect(() => {
    queryClient.removeQueries({
      predicate: ({ queryKey }) => queryKey[0] === PRIVATE_PREFIX && queryKey[1] !== currentToken,
    });
  }, [currentToken, queryClient]);
}
