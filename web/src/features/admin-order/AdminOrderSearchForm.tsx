import { useState } from "react";
import { MAX_SEARCH_LENGTH } from "@/features/catalog/product-filter";
import { ActionButton } from "@/shared/components/ActionButton";
import { TextField } from "@/shared/components/FormField";
import { useLanguage } from "@/shared/language/use-language";
import { isWrongRange, type AdminOrderFilter } from "./admin-order-filter";

type SearchPart = Pick<AdminOrderFilter, "searchText" | "firstDay" | "lastDay">;

type AdminOrderSearchFormProps = SearchPart & { onSearch: (searchPart: SearchPart) => void };

/** Text and days. Give it a `key` made of the values, so that Back also changes the fields. */
export function AdminOrderSearchForm({ onSearch, ...appliedPart }: AdminOrderSearchFormProps) {
  const { texts } = useLanguage();
  const [typedPart, setTypedPart] = useState<SearchPart>(appliedPart);
  const [rangeError, setRangeError] = useState<string>();
  const changePart = (changedPart: Partial<SearchPart>) => setTypedPart({ ...typedPart, ...changedPart });
  return (
    <form
      className="mb-6 flex flex-wrap items-start gap-3"
      noValidate
      role="search"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        const isWrong = isWrongRange(typedPart.firstDay, typedPart.lastDay);
        setRangeError(isWrong ? texts.adminOrder.wrongRange : undefined);
        if (!isWrong) onSearch({ ...typedPart, searchText: typedPart.searchText.trim() });
      }}
    >
      <TextField
        className="w-60"
        label={texts.adminOrder.searchLabel}
        maxLength={MAX_SEARCH_LENGTH}
        type="search"
        value={typedPart.searchText}
        onChange={(changeEvent) => changePart({ searchText: changeEvent.target.value })}
      />
      <TextField
        className="w-40"
        label={texts.adminOrder.firstDay}
        type="date"
        value={typedPart.firstDay}
        onChange={(changeEvent) => changePart({ firstDay: changeEvent.target.value })}
      />
      <TextField
        className="w-40"
        error={rangeError}
        label={texts.adminOrder.lastDay}
        type="date"
        value={typedPart.lastDay}
        onChange={(changeEvent) => changePart({ lastDay: changeEvent.target.value })}
      />
      <ActionButton className="sm:mt-7" look="secondary" type="submit">
        {texts.adminCatalog.search}
      </ActionButton>
    </form>
  );
}
