<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\SharedKernel\Http\Controllers\HealthCheckController;
use Modules\SharedKernel\Http\Controllers\LanguageController;

// Registered under the /v1 prefix by SharedKernelServiceProvider.
// No authentication and no rate limit: Docker, CI and monitoring call it often.
Route::get('health', [HealthCheckController::class, 'showHealthReport'])
    ->name('shared_kernel.health');

Route::get('languages', [LanguageController::class, 'listLanguages'])
    ->name('shared_kernel.languages');
