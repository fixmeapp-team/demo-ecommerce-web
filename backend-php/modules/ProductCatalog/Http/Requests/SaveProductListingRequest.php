<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Models\Market;
use Modules\ProductCatalog\Rules\ProductListingRuleSet;

/**
 * "SaveListingRequest" in contracts/openapi.yaml: the whole listing, not only what changes.
 */
final class SaveProductListingRequest extends BaseRequest
{
    private ?Market $market = null;

    /**
     * The market in the path, or a 404. One that is switched off can be prepared.
     */
    public function getMarket(): Market
    {
        return $this->market ??= Market::query()->where('code', $this->route('market_code'))->firstOrFail();
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ProductListingRuleSet::make($this->getMarket());
    }
}
