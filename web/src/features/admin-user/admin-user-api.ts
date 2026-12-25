import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { hasProblemCode } from "@/shared/api/api-problem";
import type { AdminUser, Role } from "@/shared/api/contract-models";
import { makePrivateKey } from "@/shared/api/private-data";
import { usePagedList } from "@/shared/api/use-paged-list";
import { makeAdminUserQuery, type AdminUserFilter } from "./admin-user-filter";

const makeUserKey = (...keyParts: unknown[]) => makePrivateKey(null, "admin-users", ...keyParts);

export function useAdminUserList(userFilter: AdminUserFilter) {
  return usePagedList({
    queryKey: makeUserKey("list", userFilter),
    fetchPage: (pageCursor, abortSignal) =>
      readAnswer(
        shopApi.GET("/v1/admin/users", {
          params: {
            query: {
              ...makeAdminUserQuery(userFilter),
              include_total: true,
              ...(pageCursor === undefined ? {} : { cursor: pageCursor }),
            },
          },
          signal: abortSignal,
        }),
      ),
  });
}

export function useAdminUser(userId: string) {
  return useQuery({
    queryKey: makeUserKey("one", userId),
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(
        shopApi.GET("/v1/admin/users/{user_id}", {
          params: { path: { user_id: userId } },
          signal: abortSignal,
        }),
      ),
    // Other admins can change it at any time.
    staleTime: 0,
  });
}

/** Each of these can be refused with `password_confirmation_required`: use them in a UserActionDialog. */
export function useAdminUserActions(userId: string) {
  const queryClient = useQueryClient();
  const userPath = { path: { user_id: userId } };

  const keepAnswer = async (pendingUser: Promise<AdminUser>) => {
    try {
      const changedUser = await pendingUser;
      void queryClient.invalidateQueries({ queryKey: makeUserKey("list"), refetchType: "none" });
      queryClient.setQueryData(makeUserKey("one", userId), changedUser);
    } catch (thrownError) {
      // Another admin was faster: show how the user really is.
      if (hasProblemCode(thrownError, "invalid_state")) {
        await queryClient.invalidateQueries({ queryKey: makeUserKey("one", userId) });
      }
      throw thrownError;
    }
  };

  return {
    blockUser: (blockReason: string) =>
      keepAnswer(
        readAnswer(
          shopApi.POST("/v1/admin/users/{user_id}/block", {
            params: userPath,
            body: { reason: blockReason },
          }),
        ),
      ),
    unblockUser: () =>
      keepAnswer(readAnswer(shopApi.POST("/v1/admin/users/{user_id}/unblock", { params: userPath }))),
    changeRoles: (roleNames: Role[]) =>
      keepAnswer(
        readAnswer(
          shopApi.PUT("/v1/admin/users/{user_id}/roles", { params: userPath, body: { roles: roleNames } }),
        ),
      ),
  };
}
