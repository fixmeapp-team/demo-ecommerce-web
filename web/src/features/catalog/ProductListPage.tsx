import { useSearchParams } from "react-router";
import { PageHeading } from "@/shared/components/PageHeading";
import { useLanguage } from "@/shared/language/use-language";
import { FilteredProductList } from "./FilteredProductList";
import { readProductFilter } from "./product-filter";

/** All products, or the results of a search. */
export function ProductListPage() {
  const { texts } = useLanguage();
  const [searchParams] = useSearchParams();
  const { searchText } = readProductFilter(searchParams);
  return (
    <>
      <PageHeading
        title={searchText === "" ? texts.catalog.allProducts : texts.catalog.resultsFor(searchText)}
      />
      <FilteredProductList />
    </>
  );
}
