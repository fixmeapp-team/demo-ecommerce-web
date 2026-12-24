<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\ShoppingCart\Http\Controllers\CustomerCartController;

Route::middleware(['auth:sanctum', 'market'])->prefix('me/cart')->name('me.cart.')->group(function (): void {
    Route::get('/', [CustomerCartController::class, 'showCart'])->name('show');
    Route::delete('/', [CustomerCartController::class, 'emptyCart'])->name('empty');
    Route::post('items', [CustomerCartController::class, 'addItem'])->name('items.add');
    Route::patch('items/{cart_item_id}', [CustomerCartController::class, 'changeItem'])->whereUuid('cart_item_id')->name('items.change');
    Route::delete('items/{cart_item_id}', [CustomerCartController::class, 'removeItem'])->whereUuid('cart_item_id')->name('items.remove');
});
