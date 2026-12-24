<?php

declare(strict_types=1);

use App\Models\Market;
use App\Services\CurrentMarket;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;

uses(RefreshDatabase::class);

beforeEach(function () {
    Route::middleware('market')->get('/v1/probe-market', fn (CurrentMarket $currentMarket) => ['market' => $currentMarket->read()->code]);
});

it('answers for the market of the header, or for the default one', function (array $headerMap, string $expectedMarket) {
    $this->getJson('/v1/probe-market', $headerMap)
        ->assertOk()
        ->assertJsonPath('market', $expectedMarket)
        ->assertHeader('Content-Market', $expectedMarket)
        ->assertHeader('Vary', 'X-Market, Origin');
})->with([
    'no header' => [[], 'vn'],
    'the default one' => [['X-Market' => 'vn'], 'vn'],
    'the other one' => [['X-Market' => 'intl'], 'intl'],
]);

it('never answers for another market than the one asked for', function (string $marketCode) {
    Market::query()->where('code', 'intl')->update(['is_active' => false]);

    $this->getJson('/v1/probe-market', ['X-Market' => $marketCode])
        ->assertBadRequest()
        ->assertJsonPath('code', 'unknown_market');
})->with(['unknown' => 'fr', 'empty' => '', 'upper case' => 'VN', 'switched off' => 'intl']);

it('never writes a message in a language that nobody asked for', function (string $languageText, string $marketCode, string $expectedLanguage) {
    $this->getJson('/v1/probe-market', ['Accept-Language' => $languageText, 'X-Market' => $marketCode])
        ->assertHeader('Content-Language', $expectedLanguage);
})->with([
    'language of the market' => ['', 'intl', 'en'],
    'language that is not supported' => ['fr', 'intl', 'en'],
    'language of the caller first' => ['vi', 'intl', 'vi'],
    'unknown market' => ['', 'fr', 'vi'],
]);
