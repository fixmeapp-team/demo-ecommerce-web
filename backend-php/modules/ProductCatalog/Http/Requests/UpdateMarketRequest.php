<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Models\Market;
use App\Rules\NotChangeable;
use Illuminate\Validation\Rule;

/**
 * "UpdateMarketRequest" in contracts/openapi.yaml: only the fields sent change.
 */
final class UpdateMarketRequest extends BaseRequest
{
    private ?Market $market = null;

    /**
     * The market in the path, or a 404.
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
        $this->getMarket();

        return [
            'name' => ['bail', 'sometimes', 'required', 'string', 'max:255'],
            'position' => ['bail', 'sometimes', 'required', 'integer:strict', 'min:0', 'max:'.Market::MAX_POSITION],
            'is_active' => ['bail', 'sometimes', 'required', 'boolean:strict'],
            // Only true: a market stops being the default when another one becomes it.
            'is_default' => ['bail', 'sometimes', 'required', 'boolean:strict', Rule::in([true])],
            // Prices, orders and texts depend on them. A new market is a new row.
            ...array_fill_keys(['code', 'locale', 'currency', 'country_code'], [new NotChangeable]),
        ];
    }
}
