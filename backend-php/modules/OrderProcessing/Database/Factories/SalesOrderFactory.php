<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Database\Factories;

use App\Enums\CurrencyCode;
use App\Models\Market;
use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\UserAccount;

/**
 * @extends Factory<SalesOrder>
 */
final class SalesOrderFactory extends Factory
{
    protected $model = SalesOrder::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'code' => fn (): string => sprintf('ORD-2601-%04d', fake()->unique()->numberBetween(1, 1_000_000)),
            'user_id' => UserAccount::factory(),
            'status' => OrderStatus::PendingPayment,
            'market_id' => fn (): string => Market::query()->where('code', 'vn')->sole()->id,
            'currency' => CurrencyCode::VietnameseDong,
            'subtotal' => 100_000,
            'shipping_fee' => 0,
            'total' => 100_000,
            'shipping_address' => [
                'recipient_name' => 'Nguyễn Văn An',
                'phone' => '+84901234567',
                'address_line_1' => '12 Lý Tự Trọng',
                'address_line_2' => null,
                'city' => 'Hồ Chí Minh',
                'region' => null,
                'postal_code' => null,
                'country_code' => 'VN',
            ],
            'note' => null,
        ];
    }

    /**
     * Adds a line for this product, at its price in Vietnam, and sets the totals. The stock is not taken.
     */
    public function withProduct(ProductItem $productItem, int $lineQuantity = 1): self
    {
        $productListing = $productItem->productListings()->whereRelation('market', 'code', 'vn')->sole();
        $lineTotal = $productListing->price * $lineQuantity;

        return $this
            ->state(['subtotal' => $lineTotal, 'total' => $lineTotal])
            ->afterCreating(function (SalesOrder $salesOrder) use ($productItem, $productListing, $lineQuantity, $lineTotal): void {
                $salesOrder->lineItems()->create([
                    'product_id' => $productItem->id,
                    'sku' => $productItem->sku,
                    'name' => $productListing->name,
                    'unit_price' => $productListing->price,
                    'quantity' => $lineQuantity,
                    'line_total' => $lineTotal,
                ]);
            });
    }
}
