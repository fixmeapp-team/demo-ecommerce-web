import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { useEffect, useRef, type ReactNode } from "react";
import { GuestCartMerge } from "@/features/cart/GuestCartMerge";
import { usePrivateDataCleanup } from "@/shared/api/private-data";
import { useDocumentLanguage, useLanguage } from "@/shared/language/use-language";

type AppProvidersProps = { queryClient: QueryClient; children: ReactNode };

export function AppProviders({ queryClient, children }: AppProvidersProps) {
  useDocumentLanguage();
  useLanguageReload(queryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <PrivateDataCleanup />
      <GuestCartMerge />
      {children}
    </QueryClientProvider>
  );
}

function PrivateDataCleanup() {
  usePrivateDataCleanup();
  return null;
}

/** Sorting by name and the texts of errors depend on the language, so lists are read again. */
function useLanguageReload(queryClient: QueryClient) {
  const { languageCode } = useLanguage();
  const loadedLanguage = useRef(languageCode);
  useEffect(() => {
    if (loadedLanguage.current === languageCode) return;
    loadedLanguage.current = languageCode;
    void queryClient.invalidateQueries();
  }, [languageCode, queryClient]);
}
