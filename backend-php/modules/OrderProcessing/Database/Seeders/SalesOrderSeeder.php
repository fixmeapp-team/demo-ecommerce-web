<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Database\Seeders;

use App\Models\Market;
use App\Services\DemoFixture;
use Illuminate\Database\Seeder;
use Modules\OrderProcessing\Actions\PlaceOrder;
use Modules\OrderProcessing\Models\OrderLineItem;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\OrderProcessing\Services\OrderCodeGenerator;
use Modules\ProductCatalog\Models\ProductItem;
use Modules\UserAccount\Models\UserAccount;

/**
 * The demo orders, one or more in each status. They are written directly, not
 * placed: the fixture's stock is what is left after them.
 */
final class SalesOrderSeeder extends Seeder
{
    public function run(DemoFixture $demoFixture, OrderCodeGenerator $orderCodeGenerator): void
    {
        // Oldest first, as the fixture lists them, so the order codes count up with time.
        foreach ($demoFixture->getRows('orders') as $orderRow) {
            $this->saveOrder($orderRow, $demoFixture, $orderCodeGenerator);
        }
    }

    /**
     * @param  array<string, mixed>  $orderRow
     */
    private function saveOrder(array $orderRow, DemoFixture $demoFixture, OrderCodeGenerator $orderCodeGenerator): void
    {
        $market = Market::query()->where('code', $orderRow['market_code'])->sole();
        $orderSubtotal = array_sum(array_map(
            fn (array $itemRow): int => $itemRow['unit_price'] * $itemRow['quantity'],
            $orderRow['items'],
        ));
        $orderCode = SalesOrder::query()->whereKey($orderRow['id'])->value('code')
            ?? $orderCodeGenerator->generate(now()->subMinutes($orderRow['created_minutes_ago']));
        $findTime = fn (string $stepName): mixed => $orderRow["{$stepName}_minutes_ago"] === null
            ? null
            : now()->subMinutes($orderRow["{$stepName}_minutes_ago"]);

        $demoFixture->saveModel(SalesOrder::class, [
            'id' => $orderRow['id'],
            'code' => $orderCode,
            'user_id' => UserAccount::query()->where('email', $orderRow['customer_email'])->sole()->id,
            'status' => $orderRow['status'],
            'market_id' => $market->id,
            'currency' => $market->currency,
            'subtotal' => $orderSubtotal,
            'shipping_fee' => PlaceOrder::SHIPPING_FEE,
            'total' => $orderSubtotal + PlaceOrder::SHIPPING_FEE,
            'shipping_address' => $orderRow['shipping_address'],
            'note' => $orderRow['note'],
            'paid_at' => $findTime('paid'),
            'shipped_at' => $findTime('shipped'),
            'delivered_at' => $findTime('delivered'),
            'canceled_at' => $findTime('canceled'),
            'created_minutes_ago' => $orderRow['created_minutes_ago'],
        ]);

        foreach ($orderRow['items'] as $itemRow) {
            $productItem = ProductItem::query()->where('sku', $itemRow['product_sku'])->sole();
            $productListing = $productItem->productListings()->where('market_id', $market->id)->sole();

            $demoFixture->saveModel(OrderLineItem::class, [
                'id' => $itemRow['id'],
                'order_id' => $orderRow['id'],
                'product_id' => $productItem->id,
                'sku' => $productItem->sku,
                'name' => $productListing->name,
                'unit_price' => $itemRow['unit_price'],
                'quantity' => $itemRow['quantity'],
                'line_total' => $itemRow['unit_price'] * $itemRow['quantity'],
                'created_minutes_ago' => $orderRow['created_minutes_ago'],
            ]);
        }
    }
}
