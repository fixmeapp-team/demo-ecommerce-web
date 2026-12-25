<?php

declare(strict_types=1);

use App\Models\Market;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('lists the open markets with the default first', function () {
    $this->getJson('/v1/markets')->assertOk()->assertExactJson([
        'items' => [
            ['code' => 'vn', 'name' => 'Việt Nam', 'locale' => 'vi-VN', 'currency' => 'VND', 'country_code' => 'VN', 'is_default' => true],
            ['code' => 'intl', 'name' => 'International', 'locale' => 'en-US', 'currency' => 'USD', 'country_code' => null, 'is_default' => false],
        ],
        'next_cursor' => null,
        'has_more' => false,
    ]);

    Market::query()->where('code', 'vn')->update(['is_default' => false]);
    Market::query()->where('code', 'intl')->update(['is_default' => true]);

    // The markets are kept for one request. A test's requests share the app.
    app()->forgetScopedInstances();
    $this->getJson('/v1/markets')->assertJsonPath('items.0.code', 'intl');
});

it('leaves out a market that is switched off', function () {
    Market::query()->where('code', 'intl')->update(['is_active' => false]);

    $this->getJson('/v1/markets')->assertJsonCount(1, 'items')->assertJsonPath('items.0.code', 'vn');
});
