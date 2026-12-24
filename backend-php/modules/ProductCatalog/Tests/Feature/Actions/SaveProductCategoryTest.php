<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Actions\SaveProductCategory;
use Modules\ProductCatalog\Models\ProductCategory;

uses(RefreshDatabase::class);

it('keeps the languages another admin changed since the category was read', function () {
    $productCategory = ProductCategory::factory()->create(['name' => ['vi' => 'Cũ', 'en' => 'Old']]);
    $staleCategory = ProductCategory::query()->findOrFail($productCategory->id);
    $productCategory->update(['name' => ['vi' => 'Mới', 'en' => 'Old']]);

    app(SaveProductCategory::class)->execute($staleCategory, ['name' => ['en' => 'New']]);

    expect($productCategory->refresh()->name)->toEqual(['vi' => 'Mới', 'en' => 'New']);
});
