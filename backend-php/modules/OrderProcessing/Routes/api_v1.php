<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\OrderProcessing\Http\Controllers\AdminOrderController;
use Modules\OrderProcessing\Http\Controllers\CustomerOrderController;

Route::middleware('auth:sanctum')->prefix('me/orders')->name('me.orders.')->group(function (): void {
    Route::get('/', [CustomerOrderController::class, 'listOrders'])->name('list');
    Route::post('/', [CustomerOrderController::class, 'placeOrder'])->middleware('idempotency:required')->name('place');
    Route::get('{order_id}', [CustomerOrderController::class, 'showOrder'])->whereUuid('order_id')->name('show');
    Route::post('{order_id}/pay', [CustomerOrderController::class, 'payOrder'])->whereUuid('order_id')->middleware('idempotency')->name('pay');
    Route::post('{order_id}/cancel', [CustomerOrderController::class, 'cancelOrder'])->whereUuid('order_id')->name('cancel');
});

Route::middleware(['auth:sanctum', 'role:admin'])->prefix('admin/orders')->name('admin.orders.')->group(function (): void {
    Route::get('/', [AdminOrderController::class, 'listOrders'])->name('list');
    Route::get('{order_id}', [AdminOrderController::class, 'showOrder'])->whereUuid('order_id')->name('show');
    Route::post('{order_id}/ship', [AdminOrderController::class, 'shipOrder'])->whereUuid('order_id')->name('ship');
    Route::post('{order_id}/deliver', [AdminOrderController::class, 'deliverOrder'])->whereUuid('order_id')->name('deliver');
    Route::post('{order_id}/cancel', [AdminOrderController::class, 'cancelOrder'])->whereUuid('order_id')->name('cancel');
});
