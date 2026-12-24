<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Exceptions\InvalidListQueryException;
use App\Models\Market;
use App\Services\FieldError;
use Illuminate\Database\Eloquent\Collection;

/**
 * Parent of the admin lists that take "market". Some of their fields mean something only within
 * one market, such as prices.
 */
abstract class MarketListRequest extends ListRequest
{
    private ?Market $market = null;

    /** @var Collection<int, Market>|null */
    private ?Collection $markets = null;

    /**
     * Null when the list is for all markets.
     */
    public function getMarket(): ?Market
    {
        return $this->market;
    }

    /**
     * Sort and filter fields that need a market.
     *
     * @return list<string>
     */
    abstract protected function getMarketFieldItems(): array;

    /**
     * Checked first, because a subclass may allow other sort and filter fields with a market.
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

    protected function getExtraParameterItems(): array
    {
        return ['market'];
    }

    protected function getScopeName(): ?string
    {
        return $this->market?->code;
    }

    /**
     * Those that are switched off too: they still have listings and orders.
     *
     * @return Collection<int, Market>
     */
    protected function listMarkets(): Collection
    {
        return $this->markets ??= Market::query()->orderBy('position')->get();
    }

    private function needsMarket(): bool
    {
        $sortText = $this->query('sort');
        $filterInputMap = $this->query('filter');
        $usedFieldItems = [
            ...is_string($sortText) ? array_map(fn (string $sortField): string => ltrim($sortField, '-'), explode(',', $sortText)) : [],
            ...is_array($filterInputMap) ? array_keys($filterInputMap) : [],
        ];

        return array_intersect($this->getMarketFieldItems(), $usedFieldItems) !== [];
    }

    private function refuseMarket(string $errorCode, string $messageKey): never
    {
        throw new InvalidListQueryException([new FieldError('market', $errorCode, (string) __($messageKey, ['field' => 'market']))]);
    }
}
