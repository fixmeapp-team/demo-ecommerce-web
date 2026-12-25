import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";
import { SelectField } from "@/shared/components/FormField";
import { SearchField } from "@/shared/components/SearchField";
import { useLanguage } from "@/shared/language/use-language";
import { ADMIN_USER_SORTS, ROLE_NAMES, type AdminUserFilter, type AdminUserSort } from "./admin-user-filter";

type AdminUserFilterFormProps = {
  userFilter: AdminUserFilter;
  onFilterChange: (changedPart: Partial<AdminUserFilter>) => void;
};

export function AdminUserFilterForm({ userFilter, onFilterChange }: AdminUserFilterFormProps) {
  const { texts } = useLanguage();
  const { searchText, roleName, isBlocked, sortOrder } = userFilter;
  const sortLabelMap: Record<AdminUserSort, string> = {
    "-created_at": texts.catalog.sortNewest,
    first_name: texts.adminUser.sortFirstName,
    last_name: texts.adminUser.sortLastName,
  };
  return (
    <div className="mb-6 flex flex-wrap items-end gap-4">
      <SearchField
        buttonLabel={texts.adminCatalog.search}
        label={texts.adminUser.searchLabel}
        maxLength={MAX_SEARCH_LENGTH}
        searchText={searchText}
        onSearch={(newText) => onFilterChange({ searchText: newText })}
      />
      <SelectField
        className="w-40"
        label={texts.adminUser.role}
        value={roleName}
        onChange={(changeEvent) =>
          onFilterChange({ roleName: changeEvent.target.value as AdminUserFilter["roleName"] })
        }
      >
        <option value="">{texts.adminUser.allRoles}</option>
        {ROLE_NAMES.map((offeredRole) => (
          <option key={offeredRole} value={offeredRole}>
            {texts.adminUser.roleNames[offeredRole]}
          </option>
        ))}
      </SelectField>
      <SelectField
        className="w-40"
        label={texts.order.statusLabel}
        value={isBlocked === undefined ? "" : String(isBlocked)}
        onChange={({ target: { value: chosenValue } }) =>
          onFilterChange({ isBlocked: chosenValue === "" ? undefined : chosenValue === "true" })
        }
      >
        <option value="">{texts.adminCatalog.allStates}</option>
        <option value="false">{texts.adminUser.stateActive}</option>
        <option value="true">{texts.adminUser.stateBlocked}</option>
      </SelectField>
      <SelectField
        className="w-48"
        label={texts.catalog.sortLabel}
        value={sortOrder}
        onChange={(changeEvent) => onFilterChange({ sortOrder: changeEvent.target.value as AdminUserSort })}
      >
        {ADMIN_USER_SORTS.map((offeredSort) => (
          <option key={offeredSort} value={offeredSort}>
            {sortLabelMap[offeredSort]}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
