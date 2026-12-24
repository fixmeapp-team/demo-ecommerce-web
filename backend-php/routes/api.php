<?php

declare(strict_types=1);

use App\Http\Controllers\HealthCheckController;
use App\Http\Controllers\LanguageController;
use App\Http\Controllers\MarketController;
use Illuminate\Support\Facades\Route;

// App-wide /v1 routes, loaded by bootstrap/app.php under the /v1 prefix with
// the api middleware. Each business module adds its own in Routes/api_v1.php.

// No authentication and no rate limit: Docker, CI and monitoring call it often.
Route::get('health', [HealthCheckController::class, 'showHealthReport'])
    ->name('health');

Route::get('languages', [LanguageController::class, 'listLanguages'])
    ->name('languages');

Route::get('markets', [MarketController::class, 'listMarkets'])
    ->name('markets');
