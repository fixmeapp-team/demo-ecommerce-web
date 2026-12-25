<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\FilterValueType;
use App\Exceptions\InvalidListQueryException;
use App\Http\Requests\ListRequest;
use App\Models\Market;
use App\Services\FieldError;
use App\Services\ListFilterField;
use Illuminate\Database\Eloquent\Collection;
use Modules\ProductCatalog\Services\ListingColumn;

/**
 * GET /v1/admin/products. "market" says which name, price and visibility a sort or filter means.
 */
final class ListAdminProductItemRequest extends ListRequest
{
    private ?Market $market = null;

    /** @var Collection<int, Market>|null */
    private ?Collection $markets = null;

    /**
     * Checked first, because the sort and filter fields below depend on it.
     */
    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();
        $marketCode = $this->query('market');
        $this->market = is_string($marketCode) ? $this->listMarkets()->firstWhere('code', $marketCode) : null;

        if ($this->market === null && $this->query->has('market')) {
            $this->refuseMarket('invalid_value', 'problem.list_query.invalid_value');
        }

        if ($this->market === null && $this->needsMarket()) {
            $this->refuseMarket('required', 'problem.list_query.market_needed');
        }
    }

    protected function getSortableFieldMap(): array
    {
        return [
            'stock_quantity' => 'stock_quantity',
            'created_at' => 'created_at',
            ...$this->market === null ? [] : [
                'price' => ListingColumn::forPrice($this->market),
                'name' => ListingColumn::forName($this->market),
            ],
        ];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'category_id' => new ListFilterField('category_id', FilterValueType::UuidValue),
            ...$this->market === null ? [] : [
                'is_offered' => new ListFilterField(ListingColumn::forOffer($this->market), FilterValueType::BooleanValue),
            ],
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return [...$this->listMarkets()->map(ListingColumn::forName(...))->values()->all(), 'sku'];
    }

    protected function getIncludableRelationMap(): array
    {
        return ['category' => 'productCategory'];
    }

    protected function getExtraParameterItems(): array
    {
        return ['market'];
    }

    protected function getScopeName(): ?string
    {
        return $this->market?->code;
    }

    /**
     * Names, prices and visibility are different in each market.
     */
    private function needsMarket(): bool
    {
        $sortText = $this->query('sort');
        $filterInputMap = $this->query('filter');

        return (is_string($sortText) && preg_match('/(^|,)-?(price|name)(,|$)/', $sortText) === 1)
            || (is_array($filterInputMap) && array_key_exists('is_offered', $filterInputMap));
    }

    private function refuseMarket(string $errorCode, string $messageKey): never
    {
        throw new InvalidListQueryException([new FieldError('market', $errorCode, (string) __($messageKey, ['field' => 'market']))]);
    }

    /**
     * Those that are switched off too: their listings can be prepared.
     *
     * @return Collection<int, Market>
     */
    private function listMarkets(): Collection
    {
        return $this->markets ??= Market::query()->orderBy('position')->get();
    }
}
