<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\ProductCatalog\Http\Controllers\AdminProductCategoryController;
use Modules\ProductCatalog\Http\Controllers\AdminProductItemController;
use Modules\ProductCatalog\Http\Controllers\AdminProductListingController;
use Modules\ProductCatalog\Http\Controllers\AdminShopSettingController;
use Modules\ProductCatalog\Http\Controllers\ProductCategoryController;
use Modules\ProductCatalog\Http\Controllers\ProductItemController;

// Public: no token needed. An id that is not a UUID matches no route: 404.
Route::middleware('market')->group(function (): void {
    Route::get('categories', [ProductCategoryController::class, 'listCategories'])->name('categories.list');
    Route::get('categories/{category_id}', [ProductCategoryController::class, 'showCategory'])->whereUuid('category_id')->name('categories.show');
    Route::get('products', [ProductItemController::class, 'listProducts'])->name('products.list');
    Route::get('products/{product_id}', [ProductItemController::class, 'showProduct'])->whereUuid('product_id')->name('products.show');
});

Route::middleware('admin')->prefix('admin')->name('admin.')->group(function (): void {
    Route::get('settings', [AdminShopSettingController::class, 'showSettings'])->name('settings.show');
    Route::patch('settings', [AdminShopSettingController::class, 'updateSettings'])->name('settings.update');

    Route::get('categories', [AdminProductCategoryController::class, 'listCategories'])->name('categories.list');
    Route::post('categories', [AdminProductCategoryController::class, 'createCategory'])->name('categories.create');
    Route::patch('categories/{category_id}', [AdminProductCategoryController::class, 'updateCategory'])->whereUuid('category_id')->name('categories.update');
    Route::delete('categories/{category_id}', [AdminProductCategoryController::class, 'deleteCategory'])->whereUuid('category_id')->name('categories.delete');

    Route::get('products', [AdminProductItemController::class, 'listProducts'])->name('products.list');
    Route::post('products', [AdminProductItemController::class, 'createProduct'])->name('products.create');
    Route::get('products/{product_id}', [AdminProductItemController::class, 'showProduct'])->whereUuid('product_id')->name('products.show');
    Route::patch('products/{product_id}', [AdminProductItemController::class, 'updateProduct'])->whereUuid('product_id')->name('products.update');
    Route::delete('products/{product_id}', [AdminProductItemController::class, 'deleteProduct'])->whereUuid('product_id')->name('products.delete');
    Route::put('products/{product_id}/listings/{market_code}', [AdminProductListingController::class, 'saveListing'])->whereUuid('product_id')->name('products.listings.save');
    Route::delete('products/{product_id}/listings/{market_code}', [AdminProductListingController::class, 'removeListing'])->whereUuid('product_id')->name('products.listings.remove');
});
