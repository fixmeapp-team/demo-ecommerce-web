<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Models;

use App\Enums\CurrencyCode;
use App\Models\BaseModel;
use App\Models\Market;
use App\Models\RecordedModel;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Modules\OrderProcessing\Database\Factories\SalesOrderFactory;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\UserAccount\Models\UserAccount;

/**
 * An order, stored in "orders". Its status only changes through the actions,
 * never by setting it here.
 *
 * @property string $id
 * @property string $code For people, such as ORD-2612-0042. Never used as a key.
 * @property string $user_id
 * @property string $market_id Where it was placed. Never changes, like its currency.
 * @property OrderStatus $status
 * @property CurrencyCode $currency
 * @property int $subtotal
 * @property int $shipping_fee
 * @property int $total
 * @property array<string, string|null> $shipping_address
 * @property string|null $note
 * @property Carbon|null $paid_at
 * @property Carbon|null $shipped_at
 * @property Carbon|null $delivered_at
 * @property Carbon|null $canceled_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Collection<int, OrderLineItem> $lineItems
 * @property-read Market $market
 * @property-read UserAccount $customerAccount
 */
#[UseFactory(SalesOrderFactory::class)]
final class SalesOrder extends BaseModel implements RecordedModel
{
    /** @use HasFactory<SalesOrderFactory> */
    use HasFactory;

    protected $table = 'orders';

    protected $fillable = [
        'code', 'user_id', 'market_id', 'status', 'currency', 'subtotal', 'shipping_fee', 'total', 'shipping_address', 'note',
    ];

    /** Every answer about an order names its market. */
    protected $with = ['market'];

    /**
     * The orders of one market, or of all.
     *
     * @return Builder<self>
     */
    public static function queryForMarket(?Market $market): Builder
    {
        return self::query()->when($market, fn (Builder $orderBuilder, Market $chosenMarket) => $orderBuilder->where('market_id', $chosenMarket->id));
    }

    /**
     * One user's orders. Another user's order is then simply not found.
     *
     * @return Builder<self>
     */
    public static function queryForUser(string $userId): Builder
    {
        return self::query()->where('user_id', $userId);
    }

    /**
     * @return HasMany<OrderLineItem, $this>
     */
    public function lineItems(): HasMany
    {
        return $this->hasMany(OrderLineItem::class, 'order_id')->orderBy('id');
    }

    /**
     * @return BelongsTo<Market, $this>
     */
    public function market(): BelongsTo
    {
        return $this->belongsTo(Market::class, 'market_id');
    }

    /**
     * @return BelongsTo<UserAccount, $this>
     */
    public function customerAccount(): BelongsTo
    {
        return $this->belongsTo(UserAccount::class, 'user_id');
    }

    /**
     * @return array<string, int> Product id => quantity.
     */
    public function getQuantityMap(): array
    {
        return $this->lineItems->pluck('quantity', 'product_id')->all();
    }

    public function getRecordedType(): string
    {
        return 'order';
    }

    public function getRecordedLabel(): string
    {
        return $this->code;
    }

    public function getRecordedValues(): array
    {
        return $this->only(['status']);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'currency' => CurrencyCode::class,
            'subtotal' => 'integer',
            'shipping_fee' => 'integer',
            'total' => 'integer',
            'shipping_address' => 'array',
            'paid_at' => 'datetime',
            'shipped_at' => 'datetime',
            'delivered_at' => 'datetime',
            'canceled_at' => 'datetime',
        ];
    }
}
