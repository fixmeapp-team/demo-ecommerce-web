<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Models\Market;
use App\Rules\AlreadyTaken;
use App\Rules\NotSupported;
use Illuminate\Validation\Rule;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\ProductCatalog\Rules\ProductListingRuleSet;

/**
 * "CreateProductRequest" in contracts/openapi.yaml.
 */
final class CreateProductItemRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'category_id' => ['bail', 'required', 'string', Rule::exists(ProductCategory::class, 'id')],
            // Deleted products keep their SKU, so they count too.
            'sku' => ['bail', 'required', 'string', 'max:64', Rule::unique(ProductItem::class, 'sku')],
            'stock_quantity' => ['bail', 'required', 'integer:strict', 'min:0', 'max:'.ProductItem::MAX_STOCK_QUANTITY],
            'image_url' => ['bail', 'nullable', 'string', 'url:http,https', 'max:2048'],
            // Without one, nobody could buy it or know what it is called.
            'listings' => ['bail', 'required', 'list'],
            ...$this->makeListingRules(),
        ];
    }

    /**
     * The rules of each listing that was sent: the currency depends on its market.
     *
     * @return array<string, list<mixed>>
     */
    private function makeListingRules(): array
    {
        $listingRows = $this->input('listings');

        if (! is_array($listingRows) || ! array_is_list($listingRows)) {
            return [];
        }

        $marketMap = Market::query()->orderBy('position')->get()->keyBy('code');
        $marketCodeItems = $marketMap->map(fn (Market $market): string => $market->code)->values()->all();
        $usedCodeItems = [];
        $ruleMap = [];

        // A market can be there once, so more than one row too many needs no look.
        foreach (array_slice($listingRows, 0, count($marketCodeItems) + 1) as $listingNumber => $listingRow) {
            $marketCode = is_array($listingRow) ? $listingRow['market_code'] ?? null : null;
            $fieldPrefix = "listings.{$listingNumber}";
            $ruleMap[$fieldPrefix] = ['array'];
            $ruleMap["{$fieldPrefix}.market_code"] = ['bail', 'required', new NotSupported($marketCodeItems), new AlreadyTaken($usedCodeItems)];
            $usedCodeItems[] = $marketCode;
            $ruleMap += ProductListingRuleSet::make(is_string($marketCode) ? $marketMap->get($marketCode) : null, "{$fieldPrefix}.");
        }

        return $ruleMap;
    }
}
