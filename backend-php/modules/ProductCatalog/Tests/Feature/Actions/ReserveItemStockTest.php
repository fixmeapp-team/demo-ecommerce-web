<?php

declare(strict_types=1);

use App\Services\CurrentMarket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Actions\ReserveItemStock;
use Modules\ProductCatalog\Exceptions\ItemShortageException;
use Modules\ProductCatalog\Models\ProductItem;

uses(RefreshDatabase::class);

it('takes the stock of every product, down to zero', function () {
    [$firstProduct, $secondProduct] = ProductItem::factory()->count(2)->create(['stock_quantity' => 3]);

    $reservedProducts = app(ReserveItemStock::class)->execute(app(CurrentMarket::class)->read(), [$firstProduct->id => 3, $secondProduct->id => 1]);

    expect($reservedProducts->modelKeys())->toEqualCanonicalizing([$firstProduct->id, $secondProduct->id])
        ->and($firstProduct->refresh()->stock_quantity)->toBe(0)
        ->and($secondProduct->refresh()->stock_quantity)->toBe(2);
});

it('takes nothing when one product falls short, and names each one', function () {
    $goodProduct = ProductItem::factory()->create(['stock_quantity' => 5]);
    $lowProduct = ProductItem::factory()->create(['stock_quantity' => 1]);
    $inactiveProduct = ProductItem::factory()->asInactive()->create();
    $deletedProduct = ProductItem::factory()->create();
    $deletedProduct->delete();

    $thrownError = null;

    try {
        app(ReserveItemStock::class)->execute(app(CurrentMarket::class)->read(), [
            $goodProduct->id => 1, $lowProduct->id => 2, $inactiveProduct->id => 1, $deletedProduct->id => 1,
        ]);
    } catch (ItemShortageException $shortageException) {
        $thrownError = $shortageException;
    }

    expect($thrownError?->remainingStockMap)->toBe([$lowProduct->id => 1, $inactiveProduct->id => null, $deletedProduct->id => null])
        ->and($goodProduct->refresh()->stock_quantity)->toBe(5);
});
