import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";
import type { Category, Market } from "@/shared/api/contract-models";
import { SelectField } from "@/shared/components/FormField";
import { SearchField } from "@/shared/components/SearchField";
import type { InterfaceTexts } from "@/shared/language/text-en";
import { useLanguage } from "@/shared/language/use-language";
import { listProductSorts, type AdminProductFilter, type AdminProductSort } from "./admin-product-filter";
import { CategoryOptions } from "./CategoryOptions";

function getSortLabel(sortOrder: AdminProductSort, texts: InterfaceTexts): string {
  const sortLabelMap: Record<AdminProductSort, string> = {
    "-created_at": texts.catalog.sortNewest,
    name: texts.catalog.sortName,
    price: texts.catalog.sortCheapest,
    "-price": texts.catalog.sortDearest,
    stock_quantity: texts.adminCatalog.sortLeastStock,
    "-stock_quantity": texts.adminCatalog.sortMostStock,
  };
  return sortLabelMap[sortOrder];
}

type AdminProductFilterFormProps = {
  productFilter: AdminProductFilter;
  categoryItems: Category[];
  marketItems: Market[];
  onFilterChange: (changedPart: Partial<AdminProductFilter>) => void;
};

export function AdminProductFilterForm(formProps: AdminProductFilterFormProps) {
  const { productFilter, categoryItems, marketItems, onFilterChange } = formProps;
  const { texts } = useLanguage();
  const { searchText, marketCode, isOffered, categoryId, sortOrder } = productFilter;
  return (
    <div className="mb-6 flex flex-wrap items-end gap-4">
      <SearchField
        buttonLabel={texts.adminCatalog.search}
        label={texts.adminCatalog.searchLabel}
        maxLength={MAX_SEARCH_LENGTH}
        searchText={searchText}
        onSearch={(newText) => onFilterChange({ searchText: newText })}
      />
      <SelectField
        className="w-52"
        label={texts.adminCatalog.category}
        value={categoryId}
        onChange={(changeEvent) => onFilterChange({ categoryId: changeEvent.target.value })}
      >
        <option value="">{texts.adminCatalog.allCategories}</option>
        <CategoryOptions categoryItems={categoryItems} />
      </SelectField>
      <SelectField
        className="w-44"
        label={texts.adminCatalog.market}
        value={marketCode ?? ""}
        onChange={({ target: { value: chosenValue } }) =>
          onFilterChange(
            chosenValue === ""
              ? { marketCode: undefined, isOffered: undefined }
              : { marketCode: chosenValue, isOffered: isOffered ?? true },
          )
        }
      >
        <option value="">{texts.adminCatalog.allMarkets}</option>
        {marketItems.map((market) => (
          <option key={market.code} value={market.code}>
            {market.name}
          </option>
        ))}
      </SelectField>
      {marketCode !== undefined && (
        <SelectField
          className="w-40"
          label={texts.order.statusLabel}
          value={isOffered === undefined ? "" : String(isOffered)}
          onChange={({ target: { value: chosenValue } }) =>
            onFilterChange({ isOffered: chosenValue === "" ? undefined : chosenValue === "true" })
          }
        >
          <option value="">{texts.adminCatalog.allStates}</option>
          <option value="true">{texts.adminCatalog.stateShown}</option>
          <option value="false">{texts.adminCatalog.notOffered}</option>
        </SelectField>
      )}
      <SelectField
        className="w-48"
        label={texts.catalog.sortLabel}
        value={sortOrder}
        onChange={(changeEvent) =>
          onFilterChange({ sortOrder: changeEvent.target.value as AdminProductSort })
        }
      >
        {listProductSorts(marketCode).map((offeredSort) => (
          <option key={offeredSort} value={offeredSort}>
            {getSortLabel(offeredSort, texts)}
          </option>
        ))}
      </SelectField>
    </div>
  );
}
