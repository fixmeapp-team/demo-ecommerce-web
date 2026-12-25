import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readAnswer, shopApi } from "@/shared/api/api-client";
import { makePrivateKey } from "@/shared/api/private-data";
import { defaultLanguage, type LanguageCode } from "@/shared/language/language-code";

const SETTINGS_KEY = makePrivateKey(null, "admin-settings");

export function useShopSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: ({ signal: abortSignal }) =>
      readAnswer(shopApi.GET("/v1/admin/settings", { signal: abortSignal })),
    staleTime: 0,
  });
}

export function useSettingsActions() {
  const queryClient = useQueryClient();
  return {
    changeLanguage: async (newLanguage: LanguageCode) => {
      const changedSettings = await readAnswer(
        shopApi.PATCH("/v1/admin/settings", { body: { default_language: newLanguage } }),
      );
      queryClient.setQueryData(SETTINGS_KEY, changedSettings);
      // The forms of products and categories ask for this language from now on.
      defaultLanguage.writeText(newLanguage);
    },
  };
}
