<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\OrderProcessing\Http\Controllers\CustomerOrderController;

Route::middleware('auth:sanctum')->prefix('me/orders')->name('me.orders.')->group(function (): void {
    Route::get('/', [CustomerOrderController::class, 'listOrders'])->name('list');
    Route::post('/', [CustomerOrderController::class, 'placeOrder'])->middleware('idempotency:required')->name('place');
    Route::get('{order_id}', [CustomerOrderController::class, 'showOrder'])->whereUuid('order_id')->name('show');
    Route::post('{order_id}/pay', [CustomerOrderController::class, 'payOrder'])->whereUuid('order_id')->middleware('idempotency')->name('pay');
    Route::post('{order_id}/cancel', [CustomerOrderController::class, 'cancelOrder'])->whereUuid('order_id')->name('cancel');
});
