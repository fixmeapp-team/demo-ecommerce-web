<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Enums\LanguageCode;
use App\Models\ShopSetting;
use App\Services\DefaultLanguage;
use App\Services\TranslatedText;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Exceptions\NamesMissingException;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Changes the settings of the shop. It is in this module, because every name
 * that shoppers can see must exist in the default language.
 */
final class ChangeShopSettings
{
    public function __construct(
        private readonly DefaultLanguage $defaultLanguage,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @throws NamesMissingException
     */
    public function execute(LanguageCode $newLanguage): ShopSetting
    {
        return DB::transaction(function () use ($newLanguage): ShopSetting {
            // Waits for names that are being saved now, and lets the next ones wait.
            $shopSetting = ShopSetting::query()->lockForUpdate()->sole();
            $oldValueMap = $this->changeLog->readValues($shopSetting);

            if ($shopSetting->default_language !== $newLanguage) {
                $this->checkNames($newLanguage);
            }

            $shopSetting->fill(['default_language' => $newLanguage])->save();
            $this->changeLog->recordSave($shopSetting, $oldValueMap);
            $this->defaultLanguage->forget();

            return $shopSetting;
        });
    }

    private function checkNames(LanguageCode $newLanguage): void
    {
        $nameText = TranslatedText::forLanguage('name', $newLanguage);
        $missingCountMap = [
            'products' => ProductItem::query()->where('is_active', true)->whereNull($nameText)->count(),
            'categories' => ProductCategory::query()->whereNull($nameText)->count(),
        ];

        if (array_sum($missingCountMap) > 0) {
            throw new NamesMissingException($newLanguage, $missingCountMap);
        }
    }
}
