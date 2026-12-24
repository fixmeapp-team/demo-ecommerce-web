<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\ProductCatalog\Models\ProductCategory;

uses(RefreshDatabase::class);

describe('GET /v1/categories', function () {
    it('lists every category by position, without a token', function () {
        $lastCategory = ProductCategory::factory()->create(['position' => 3]);
        $firstCategory = ProductCategory::factory()->create(['position' => 1]);
        $childCategory = ProductCategory::factory()->create(['position' => 2, 'parent_id' => $firstCategory->id]);

        $this->getJson('/v1/categories')
            ->assertOk()
            ->assertExactJsonStructure([
                'items' => ['*' => ['id', 'slug', 'name', 'parent_id', 'position', 'created_at', 'updated_at']],
                'next_cursor',
                'has_more',
            ])
            ->assertJsonPath('items.*.id', [$firstCategory->id, $childCategory->id, $lastCategory->id])
            ->assertJsonPath('items.0.name.vi', $firstCategory->name['vi'])
            ->assertJsonPath('items.0.name.en', $firstCategory->name['en'])
            ->assertJsonPath('items.1.parent_id', $firstCategory->id);
    });

    it('filters by parent', function () {
        $topCategory = ProductCategory::factory()->create();
        $childCategory = ProductCategory::factory()->create(['parent_id' => $topCategory->id]);

        $this->getJson('/v1/categories?filter[parent_id]=null')->assertJsonPath('items.*.id', [$topCategory->id]);
        $this->getJson("/v1/categories?filter[parent_id]={$topCategory->id}")->assertJsonPath('items.*.id', [$childCategory->id]);
    });

    it('refuses parameters the contract does not list', function (string $queryText, string $errorCode) {
        $this->getJson("/v1/categories?{$queryText}")
            ->assertBadRequest()
            ->assertJsonPath('errors.0.code', $errorCode);
    })->with([
        ['sort=name', 'not_sortable'],
        ['filter[slug]=phones', 'not_filterable'],
        ['include=products', 'invalid_value'],
        ['q=phones', 'invalid_value'],
    ]);
});

describe('GET /v1/categories/{category_id}', function () {
    it('shows one category without a token', function () {
        $productCategory = ProductCategory::factory()->create();

        $this->getJson("/v1/categories/{$productCategory->id}")
            ->assertOk()
            ->assertJsonPath('id', $productCategory->id)
            ->assertJsonPath('name.vi', $productCategory->name['vi']);
    });

    it('answers 404 for an unknown or malformed id', function (string $categoryId) {
        $this->getJson("/v1/categories/{$categoryId}")->assertNotFound()->assertJsonPath('code', 'not_found');
    })->with(['01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f', 'not-a-uuid']);
});

it('lists the categories that have a name in the language of the market', function () {
    $audioCategory = ProductCategory::factory()->create(['name' => ['vi' => 'Âm thanh']]);
    $bookCategory = ProductCategory::factory()->create(['name' => ['vi' => 'Sách', 'en' => 'Books']]);

    $this->getJson('/v1/categories', ['X-Market' => 'intl'])->assertJsonPath('items.*.id', [$bookCategory->id]);
    $this->getJson("/v1/categories/{$audioCategory->id}", ['X-Market' => 'intl'])->assertNotFound();
    $this->getJson("/v1/categories/{$bookCategory->id}", ['X-Market' => 'intl'])->assertOk();
    $this->getJson('/v1/categories', ['X-Market' => 'vn'])->assertJsonCount(2, 'items');
});
