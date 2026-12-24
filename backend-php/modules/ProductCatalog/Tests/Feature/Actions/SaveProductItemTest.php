<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Actions\SaveProductItem;
use Modules\ProductCatalog\Models\ProductItem;

uses(RefreshDatabase::class);

it('does not undo a stock change made since the product was read', function () {
    $productItem = ProductItem::factory()->create(['stock_quantity' => 10]);
    $staleProduct = ProductItem::query()->findOrFail($productItem->id);
    $productItem->update(['stock_quantity' => 9]);

    app(SaveProductItem::class)->execute($staleProduct, ['price' => 1]);

    expect($productItem->refresh())->stock_quantity->toBe(9)->price->toBe(1);
});

it('sets the stock sent, although a sale changed it since the product was read', function () {
    $productItem = ProductItem::factory()->create(['stock_quantity' => 10]);
    $staleProduct = ProductItem::query()->findOrFail($productItem->id);
    $productItem->update(['stock_quantity' => 8]);

    $savedProduct = app(SaveProductItem::class)->execute($staleProduct, ['stock_quantity' => 10]);

    expect($savedProduct->stock_quantity)->toBe(10)->and($productItem->refresh()->stock_quantity)->toBe(10);
});

it('keeps the languages another admin changed since the product was read', function () {
    $textMap = ['vi' => 'Cũ', 'en' => 'Old'];
    $productItem = ProductItem::factory()->create(['name' => $textMap, 'description' => $textMap]);
    $staleProduct = ProductItem::query()->findOrFail($productItem->id);
    $productItem->update(['name' => ['vi' => 'Mới', 'en' => 'Old'], 'description' => ['vi' => 'Mới', 'en' => 'Old']]);

    app(SaveProductItem::class)->execute($staleProduct, ['name' => ['en' => 'New'], 'description' => ['en' => 'New']]);

    expect($productItem->refresh())
        ->name->toEqual(['vi' => 'Mới', 'en' => 'New'])
        ->description->toEqual(['vi' => 'Mới', 'en' => 'New']);
});
