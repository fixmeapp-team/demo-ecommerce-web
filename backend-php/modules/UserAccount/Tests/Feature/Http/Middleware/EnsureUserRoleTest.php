<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

beforeEach(fn () => Route::middleware(['api', 'auth:sanctum', 'role:admin'])->get('/v1/probe-admin', fn () => ['ok' => true]));

it('lets admins in', function () {
    $this->actingAs(UserAccount::factory()->asAdmin()->create(), 'sanctum')->getJson('/v1/probe-admin')->assertOk();
});

it('refuses customers', function () {
    $this->actingAs(UserAccount::factory()->create(), 'sanctum')->getJson('/v1/probe-admin')
        ->assertForbidden()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'forbidden');
});

it('answers 401 to callers who are not signed in', function () {
    $this->getJson('/v1/probe-admin')->assertUnauthorized()->assertJsonPath('code', 'unauthenticated');
});
