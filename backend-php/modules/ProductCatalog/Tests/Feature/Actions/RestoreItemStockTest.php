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
