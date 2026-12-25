import { useSearchParams } from "react-router";
import { SearchDaysForm } from "@/features/admin/SearchDaysForm";
import { useMarketList } from "@/features/admin-market/market-list";
import { useAdminCategoryList } from "@/features/admin-catalog/admin-category-list";
import { ActionButton } from "@/shared/components/ActionButton";
import { SelectField } from "@/shared/components/FormField";
import { PageHeading } from "@/shared/components/PageHeading";
import { EmptyState, LoadingState, LoadMoreButton, ProblemState } from "@/shared/components/PageState";
import { formatPersonName } from "@/shared/format/format-value";
import { useLanguage } from "@/shared/language/use-language";
import { useAdminItems, useChangeList } from "./change-api";
import { readChangeFilter, TARGET_TYPES, writeChangeFilter, type ChangeFilter } from "./change-filter";
import { ChangeEntry } from "./ChangeEntry";

export function ChangeLogPage() {
  const { texts, languageCode } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const changeFilter = readChangeFilter(searchParams);
  const { searchText, firstDay, lastDay, targetType, adminId, targetId } = changeFilter;
  const changeList = useChangeList(changeFilter);
  const { data: adminItems = [] } = useAdminItems();
  const { data: categoryItems = [] } = useAdminCategoryList();
  const { data: marketItems = [] } = useMarketList();

  const applyFilter = (changedPart: Partial<ChangeFilter>) =>
    setSearchParams(writeChangeFilter({ ...changeFilter, ...changedPart }), { preventScrollReset: true });

  const renderChanges = () => {
    if (changeList.items === undefined) {
      return changeList.listError ? (
        <ProblemState problem={changeList.listError} onRetry={changeList.reloadList} />
      ) : (
        <LoadingState />
      );
    }
    if (changeList.items.length === 0) {
      return (
        <EmptyState title={texts.adminChange.noMatches}>
          {searchParams.size > 0 && (
            <ActionButton look="secondary" onClick={() => setSearchParams({})}>
              {texts.catalog.clearFilters}
            </ActionButton>
          )}
        </EmptyState>
      );
    }
    return (
      <>
        <ol aria-label={texts.adminChange.listTitle} className="flex flex-col gap-3">
          {changeList.items.map((adminChange) => (
            <ChangeEntry
              key={adminChange.id}
              adminChange={adminChange}
              categoryItems={categoryItems}
              marketItems={marketItems}
            />
          ))}
        </ol>
        <LoadMoreButton {...changeList} onLoadMore={() => void changeList.loadMore()} />
      </>
    );
  };

  return (
    <>
      <PageHeading title={texts.adminChange.listTitle} />
      <SearchDaysForm
        key={[searchText, firstDay, lastDay].join("|")}
        firstDay={firstDay}
        lastDay={lastDay}
        searchLabel={texts.adminChange.searchLabel}
        searchText={searchText}
        onSearch={applyFilter}
      />
      <div className="mb-6 flex flex-wrap gap-4">
        <SelectField
          className="w-48"
          label={texts.adminChange.targetType}
          value={targetType}
          onChange={(changeEvent) =>
            applyFilter({ targetType: changeEvent.target.value as ChangeFilter["targetType"] })
          }
        >
          <option value="">{texts.adminCatalog.allStates}</option>
          {TARGET_TYPES.map((offeredType) => (
            <option key={offeredType} value={offeredType}>
              {texts.adminChange.targetTypes[offeredType]}
            </option>
          ))}
        </SelectField>
        <SelectField
          className="w-64 max-w-full"
          label={texts.adminChange.doneBy}
          value={adminId}
          onChange={(changeEvent) => applyFilter({ adminId: changeEvent.target.value })}
        >
          <option value="">{texts.adminChange.allAdmins}</option>
          {/* Somebody who is no longer an admin, from a link. */}
          {adminId !== "" && !adminItems.some((adminItem) => adminItem.id === adminId) && (
            <option value={adminId}>{texts.adminChange.formerAdmin}</option>
          )}
          {adminItems.map((adminItem) => (
            <option key={adminItem.id} value={adminItem.id}>
              {`${formatPersonName(adminItem, languageCode)} (${adminItem.email})`}
            </option>
          ))}
        </SelectField>
      </div>
      {targetId !== "" && (
        <p className="mb-4 flex flex-wrap items-center gap-x-4">
          {texts.adminChange.oneTarget}
          <ActionButton look="plain" onClick={() => applyFilter({ targetId: "" })}>
            {texts.adminChange.allTargets}
          </ActionButton>
        </p>
      )}
      {renderChanges()}
    </>
  );
}
