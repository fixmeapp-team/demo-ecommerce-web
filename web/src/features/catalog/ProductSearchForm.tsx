import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { ShopIcon } from "@/shared/components/ShopIcon";
import { useLanguage } from "@/shared/language/use-language";
import { MAX_SEARCH_LENGTH, readProductFilter, writeProductFilter } from "./product-filter";

const SEARCH_PATH = "/products";
const TYPING_PAUSE_MS = 400;

/** The search box of the header. On the search page, results follow the typing; elsewhere, Enter opens it. */
export function ProductSearchForm() {
  const { texts } = useLanguage();
  const navigate = useNavigate();
  const { pathname: pagePath } = useLocation();
  const [searchParams] = useSearchParams();
  const isSearchPage = pagePath === SEARCH_PATH;
  const addressText = isSearchPage ? readProductFilter(searchParams).searchText : "";
  const [draftText, setDraftText] = useState(addressText);
  const lastSearch = useRef(addressText);

  // Back, or a link: show the search of the new address. Not after our own search, when more may be typed already.
  useEffect(() => {
    if (addressText === lastSearch.current) return;
    lastSearch.current = addressText;
    setDraftText(addressText);
  }, [addressText]);

  const runSearch = (searchText: string) => {
    lastSearch.current = searchText;
    const productFilter = readProductFilter(isSearchPage ? searchParams : new URLSearchParams());
    const newParams = writeProductFilter({ ...productFilter, searchText });
    void navigate({ pathname: SEARCH_PATH, search: newParams.toString() }, { replace: isSearchPage });
  };

  const runSearchRef = useRef(runSearch);
  useEffect(() => {
    runSearchRef.current = runSearch;
  });

  const trimmedText = draftText.trim();
  useEffect(() => {
    if (!isSearchPage || trimmedText === lastSearch.current) return;
    const typingTimer = setTimeout(() => runSearchRef.current(trimmedText), TYPING_PAUSE_MS);
    return () => clearTimeout(typingTimer);
  }, [isSearchPage, trimmedText]);

  return (
    <form
      className="flex w-full items-center sm:w-80"
      role="search"
      onSubmit={(submitEvent) => {
        submitEvent.preventDefault();
        if (trimmedText !== "" || isSearchPage) runSearch(trimmedText);
      }}
    >
      <input
        aria-label={texts.catalog.searchLabel}
        className="min-h-11 w-full min-w-0 rounded-l-control border border-r-0 border-line-strong bg-surface px-3 placeholder:text-ink-soft"
        maxLength={MAX_SEARCH_LENGTH}
        placeholder={texts.catalog.searchLabel}
        type="search"
        value={draftText}
        onChange={(changeEvent) => setDraftText(changeEvent.target.value)}
      />
      <button
        aria-label={texts.catalog.searchButton}
        className="grid size-11 shrink-0 place-items-center rounded-r-control bg-brand text-white hover:bg-brand-strong"
        type="submit"
      >
        <ShopIcon iconName="search" />
      </button>
    </form>
  );
}
