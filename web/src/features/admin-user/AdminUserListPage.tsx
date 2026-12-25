import { Link, useSearchParams } from "react-router";
import type { AdminUser } from "@/shared/api/contract-models";
import { ActionButton } from "@/shared/components/ActionButton";
import { DataTable } from "@/shared/components/DataTable";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, LoadMoreButton, ProblemState } from "@/shared/components/PageState";
import { formatDateTime, formatNumber, formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminUserList } from "./admin-user-api";
import { readAdminUserFilter, writeAdminUserFilter, type AdminUserFilter } from "./admin-user-filter";
import { AdminUserFilterForm } from "./AdminUserFilterForm";
import { UserStatusBadge } from "./UserStatusBadge";

export function AdminUserListPage() {
  const { texts, languageCode } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const userFilter = readAdminUserFilter(searchParams);
  const userList = useAdminUserList(userFilter);

  const changeFilter = (changedPart: Partial<AdminUserFilter>) =>
    setSearchParams(writeAdminUserFilter({ ...userFilter, ...changedPart }), { preventScrollReset: true });

  const renderUsers = () => {
    if (userList.items === undefined) {
      return userList.listError ? (
        <ProblemState problem={userList.listError} onRetry={userList.reloadList} />
      ) : (
        <LoadingState />
      );
    }
    if (userList.items.length === 0) {
      return (
        <EmptyState title={texts.adminUser.noMatches}>
          <ActionButton look="secondary" onClick={() => setSearchParams({})}>
            {texts.catalog.clearFilters}
          </ActionButton>
        </EmptyState>
      );
    }
    return (
      <>
        {userList.totalCount !== undefined && (
          <p className="mb-2 text-ink-soft">
            {texts.adminUser.userCount(userList.totalCount, formatNumber(userList.totalCount, languageCode))}
          </p>
        )}
        <DataTable
          caption={texts.adminUser.listTitle}
          columnTitles={[
            texts.adminUser.person,
            texts.adminUser.roles,
            texts.adminUser.orders,
            texts.adminUser.signedUp,
            texts.order.statusLabel,
          ]}
        >
          {userList.items.map((shownUser) => (
            <UserRow key={shownUser.id} shownUser={shownUser} />
          ))}
        </DataTable>
        <LoadMoreButton {...userList} onLoadMore={() => void userList.loadMore()} />
      </>
    );
  };

  return (
    <>
      <PageHeading title={texts.adminUser.listTitle} />
      <AdminUserFilterForm
        key={userFilter.searchText}
        userFilter={userFilter}
        onFilterChange={changeFilter}
      />
      {renderUsers()}
    </>
  );
}

type UserRowProps = { shownUser: AdminUser };

function UserRow({ shownUser }: UserRowProps) {
  const { texts, languageCode } = useLanguage();
  return (
    <tr>
      <td className="min-w-48 wrap-anywhere">
        <Link className="font-semibold text-brand hover:underline" to={`/users/${shownUser.id}`}>
          {formatPersonName(shownUser, languageCode)}
        </Link>
        <span className="block text-sm text-ink-soft">{shownUser.email}</span>
      </td>
      <td className="whitespace-nowrap">
        {shownUser.roles.map((roleName) => texts.adminUser.roleNames[roleName]).join(", ")}
      </td>
      <td className="text-right">{formatNumber(shownUser.order_count, languageCode)}</td>
      <td className="whitespace-nowrap">{formatDateTime(shownUser.created_at, languageCode)}</td>
      <td>
        <UserStatusBadge isBlocked={shownUser.blocked_at !== null} />
      </td>
    </tr>
  );
}
