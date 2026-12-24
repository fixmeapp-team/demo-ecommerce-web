<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Actions\RestoreItemStock;
use Modules\ProductCatalog\Models\ProductItem;

uses(RefreshDatabase::class);

it('puts stock back, on deleted products too', function () {
    [$firstProduct, $deletedProduct] = ProductItem::factory()->count(2)->create(['stock_quantity' => 1]);
    $deletedProduct->delete();

    app(RestoreItemStock::class)->execute([$firstProduct->id => 2, $deletedProduct->id => 3]);

    expect($firstProduct->refresh()->stock_quantity)->toBe(3)
        ->and($deletedProduct->refresh()->stock_quantity)->toBe(4);
});

it('stops at the largest stock instead of failing', function () {
    [$fullProduct, $almostFullProduct, $roomyProduct] = ProductItem::factory()->count(3)->sequence(
        ['stock_quantity' => ProductItem::MAX_STOCK_QUANTITY],
        ['stock_quantity' => ProductItem::MAX_STOCK_QUANTITY - 1],
        ['stock_quantity' => ProductItem::MAX_STOCK_QUANTITY - 2],
    )->create();

    app(RestoreItemStock::class)->execute([$fullProduct->id => 2, $almostFullProduct->id => 2, $roomyProduct->id => 2]);

    foreach ([$fullProduct, $almostFullProduct, $roomyProduct] as $productItem) {
        expect($productItem->refresh()->stock_quantity)->toBe(ProductItem::MAX_STOCK_QUANTITY);
    }
});
