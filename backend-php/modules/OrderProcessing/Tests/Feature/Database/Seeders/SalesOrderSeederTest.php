<?php

declare(strict_types=1);

use App\Services\CurrentMarket;
use App\Services\DemoFixture;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Validator;
use Modules\OrderProcessing\Database\Seeders\SalesOrderSeeder;
use Modules\OrderProcessing\Enums\OrderStatus;
use Modules\OrderProcessing\Http\Requests\PlaceOrderRequest;
use Modules\OrderProcessing\Models\SalesOrder;
use Modules\ProductCatalog\Database\Seeders\ProductCatalogSeeder;
use Modules\UserAccount\Database\Seeders\UserAccountSeeder;

uses(RefreshDatabase::class);

it('has orders in every status, with codes that count up and the right timestamps', function () {
    $this->travelTo('2026-12-25 12:00:00');
    $this->seed([UserAccountSeeder::class, ProductCatalogSeeder::class, SalesOrderSeeder::class]);
    $salesOrders = SalesOrder::query()->with(['lineItems', 'market'])->orderBy('created_at')->get();

    expect($salesOrders->pluck('status')->unique()->pluck('value')->all())->toEqualCanonicalizing(array_column(OrderStatus::cases(), 'value'))
        ->and($salesOrders->pluck('code')->all())
        ->toBe(array_map(fn (int $orderNumber): string => sprintf('ORD-2612-%04d', $orderNumber), range(1, 11)));

    foreach ($salesOrders as $salesOrder) {
        expect($salesOrder->total)->toBe((int) $salesOrder->lineItems->sum('line_total'))
            ->and($salesOrder->currency)->toBe($salesOrder->market->currency)
            ->and($salesOrder->canceled_at !== null)->toBe($salesOrder->status === OrderStatus::Canceled)
            ->and($salesOrder->delivered_at !== null)->toBe($salesOrder->status === OrderStatus::Delivered)
            ->and($salesOrder->shipped_at !== null)->toBe(in_array($salesOrder->status, [OrderStatus::Shipped, OrderStatus::Delivered], true))
            ->and($salesOrder->created_at <= ($salesOrder->paid_at ?? $salesOrder->created_at))->toBeTrue()
            ->and(($salesOrder->paid_at ?? $salesOrder->created_at) <= ($salesOrder->shipped_at ?? now()))->toBeTrue();
    }
});

it('uses only addresses and notes that the API accepts', function () {
    foreach (app(DemoFixture::class)->getRows('orders') as $orderRow) {
        $currentMarket = new CurrentMarket;
        $currentMarket->choose($orderRow['market_code']);
        $placeRequest = new PlaceOrderRequest($orderRow);
        $rowValidator = Validator::make($orderRow, $placeRequest->rules($currentMarket));

        expect($rowValidator->errors()->all())->toBe([]);
    }
});
