<?php

use App\Models\IdempotencyKey;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Idempotency keys are kept for 24 hours (contracts/openapi.yaml).
Schedule::command('model:prune', ['--model' => [IdempotencyKey::class]])->hourly();
