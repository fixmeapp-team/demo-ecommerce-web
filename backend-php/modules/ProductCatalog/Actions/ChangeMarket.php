<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Actions;

use App\Enums\LanguageCode;
use App\Models\Market;
use App\Services\DefaultLanguage;
use App\Services\TranslatedText;
use Illuminate\Support\Facades\DB;
use Modules\ProductCatalog\Exceptions\InvalidMarketStateException;
use Modules\ProductCatalog\Exceptions\NamesMissingException;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\UserAccount\Services\AdminChangeLog;

/**
 * Changes a market, or makes it the default. It is in this module, because every
 * category needs a name in the language of the default market.
 */
final class ChangeMarket
{
    public function __construct(
        private readonly DefaultLanguage $defaultLanguage,
        private readonly AdminChangeLog $changeLog,
    ) {}

    /**
     * @param  array{name?: string, position?: int, is_active?: bool, is_default?: true}  $attributeMap
     *
     * @throws InvalidMarketStateException
     * @throws NamesMissingException
     */
    public function execute(Market $market, array $attributeMap): Market
    {
        return DB::transaction(function () use ($market, $attributeMap): Market {
            // All of them, always in the same order: two admins cannot choose two defaults. It also
            // waits for names that are being saved now, and lets the next ones wait.
            $lockedMarkets = Market::query()->orderBy('id')->lockForUpdate()->get();
            $changedMarket = $lockedMarkets->findOrFail($market->id);
            $oldDefault = $lockedMarkets->where('is_default', true)->firstOrFail();
            $oldValueMap = $this->changeLog->readValues($changedMarket);
            $changedMarket->fill($attributeMap);

            // The last open market is always the default, so this protects it too.
            if ($changedMarket->is_default && ! $changedMarket->is_active) {
                throw new InvalidMarketStateException;
            }

            if ($changedMarket->is_default && $changedMarket->isNot($oldDefault)) {
                $this->checkNames($oldDefault->getLanguage(), $changedMarket->getLanguage());
                // First, because the database never allows two.
                $this->endDefault($oldDefault);
            }

            $changedMarket->save();
            $this->changeLog->recordSave($changedMarket, $oldValueMap);
            $this->defaultLanguage->forget();

            return $changedMarket;
        });
    }

    private function endDefault(Market $oldDefault): void
    {
        $oldValueMap = $this->changeLog->readValues($oldDefault);
        $oldDefault->fill(['is_default' => false])->save();
        $this->changeLog->recordSave($oldDefault, $oldValueMap);
    }

    private function checkNames(LanguageCode $oldLanguage, LanguageCode $newLanguage): void
    {
        if ($oldLanguage === $newLanguage) {
            return;
        }

        $nameText = TranslatedText::forLanguage('name', $newLanguage);
        $missingCount = ProductCategory::query()->whereNull($nameText)->count();

        if ($missingCount > 0) {
            throw new NamesMissingException($newLanguage, ['categories' => $missingCount]);
        }
    }
}
