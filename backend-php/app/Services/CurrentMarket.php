<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\UnknownMarketException;
use App\Models\Market;
use Illuminate\Database\Eloquent\Collection;

/**
 * The market of this request: the one that the X-Market header names, or else
 * the default. The markets are read at most once per request.
 */
final class CurrentMarket
{
    public const string HEADER_NAME = 'X-Market';

    /** @var Collection<int, Market>|null */
    private ?Collection $activeMarkets = null;

    private ?Market $chosenMarket = null;

    public function read(): Market
    {
        return $this->chosenMarket ??= $this->listActive()->firstOrFail();
    }

    /**
     * @param  string|null  $marketCode  Null for the default. Another market is never used silently.
     *
     * @throws UnknownMarketException Also for a market that is switched off.
     */
    public function choose(?string $marketCode): Market
    {
        $this->chosenMarket = $marketCode === null ? $this->listActive()->firstOrFail() : $this->find($marketCode);

        return $this->chosenMarket ?? throw new UnknownMarketException;
    }

    public function find(string $marketCode): ?Market
    {
        return $this->listActive()->first(fn (Market $activeMarket): bool => $activeMarket->code === $marketCode);
    }

    /**
     * Where orders of this request can be sent: the market's own country, or all that have no market.
     *
     * @return list<string>
     */
    public function listCountryCodes(): array
    {
        $ownCountry = $this->read()->country_code;

        return $ownCountry === null
            ? array_values(array_diff(CountryList::listCodes(), $this->listActive()->pluck('country_code')->all()))
            : [$ownCountry];
    }

    /**
     * @return Collection<int, Market>
     */
    public function listActive(): Collection
    {
        return $this->activeMarkets ??= Market::queryActive()->get();
    }
}
