<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Services;

use App\Models\Market;
use Closure;
use Illuminate\Support\Facades\DB;
use Modules\ShoppingCart\Models\CustomerCart;

/**
 * Runs one change of a cart at a time: every change locks the cart's row
 * first, so two requests at once cannot lose a quantity, add the same product
 * twice or pass the item limit. Not for use inside another transaction.
 */
final class CartLock
{
    /**
     * @template TResult
     *
     * @param  Closure(CustomerCart): TResult  $changeCallback
     * @return TResult
     */
    public function run(string $userId, Market $market, Closure $changeCallback): mixed
    {
        // Created before the transaction: MySQL reads inside one see the data as
        // it was at the first read, which must not be before the lock is ours.
        CustomerCart::query()->firstOrCreate(['user_id' => $userId, 'market_id' => $market->id]);

        return DB::transaction(fn (): mixed => $changeCallback(
            CustomerCart::queryForUser($userId, $market)->lockForUpdate()->sole(),
        ));
    }
}
