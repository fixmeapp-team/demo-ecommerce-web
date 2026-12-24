<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\ProductCatalog\Http\Controllers\ProductCategoryController;
use Modules\ProductCatalog\Http\Controllers\ProductItemController;

// Public: no token needed. An id that is not a UUID matches no route: 404.
Route::get('categories', [ProductCategoryController::class, 'listCategories'])->name('categories.list');
Route::get('categories/{category_id}', [ProductCategoryController::class, 'showCategory'])->whereUuid('category_id')->name('categories.show');
Route::get('products', [ProductItemController::class, 'listProducts'])->name('products.list');
Route::get('products/{product_id}', [ProductItemController::class, 'showProduct'])->whereUuid('product_id')->name('products.show');
