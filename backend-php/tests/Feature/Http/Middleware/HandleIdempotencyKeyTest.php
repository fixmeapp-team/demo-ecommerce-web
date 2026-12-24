<?php

declare(strict_types=1);

use App\Models\IdempotencyKey;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Modules\ProductCatalog\Models\ProductCategory;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

/*
 * The test route creates one category per run, so the table shows how often it ran.
 */
beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');
    $createCategory = function (Request $request) {
        $productCategory = ProductCategory::factory()->create();

        return response()->json(['id' => $productCategory->id], $request->integer('status', 201));
    };
    Route::middleware(['auth:sanctum', 'idempotency'])->post('/v1/test/optional', $createCategory);
    Route::middleware(['auth:sanctum', 'idempotency:required'])->post('/v1/test/required', $createCategory);
    $this->actingAs(UserAccount::factory()->create(), 'sanctum');
});

it('runs a request once and repeats its response with 200', function () {
    $firstResponse = $this->postJson('/v1/test/required', ['a' => 1], ['Idempotency-Key' => 'key-1'])->assertCreated();

    $this->postJson('/v1/test/required', ['a' => 1], ['Idempotency-Key' => 'key-1'])
        ->assertOk()
        ->assertExactJson($firstResponse->json());
    $this->assertDatabaseCount('categories', 1);
});

it('refuses the same key for another request', function (string $urlPath, array $requestBody) {
    $this->postJson('/v1/test/required', ['a' => 1], ['Idempotency-Key' => 'key-1'])->assertCreated();

    $this->postJson($urlPath, $requestBody, ['Idempotency-Key' => 'key-1'])
        ->assertConflict()
        ->assertJsonPath('code', 'idempotency_key_reused')
        ->assertJsonPath('title', 'This key was already used for another request');
    $this->assertDatabaseCount('categories', 1);
})->with([
    'another body' => ['/v1/test/required', ['a' => 2]],
    'another path' => ['/v1/test/optional', ['a' => 1]],
]);

it('keeps the keys of two users apart', function () {
    $this->postJson('/v1/test/required', [], ['Idempotency-Key' => 'key-1'])->assertCreated();
    $this->actingAs(UserAccount::factory()->create(), 'sanctum');
    $this->postJson('/v1/test/required', [], ['Idempotency-Key' => 'key-1'])->assertCreated();
});

it('treats keys that differ in case as different', function () {
    $this->postJson('/v1/test/required', [], ['Idempotency-Key' => 'abC'])->assertCreated();
    $this->postJson('/v1/test/required', [], ['Idempotency-Key' => 'aBc'])->assertCreated();
});

it('asks for a key only where it is required', function () {
    $this->postJson('/v1/test/required')
        ->assertBadRequest()
        ->assertJsonPath('code', 'bad_request')
        ->assertJsonPath('detail', 'Send an Idempotency-Key header with a new value for each order.');
    $this->postJson('/v1/test/optional')->assertCreated();
    $this->postJson('/v1/test/optional')->assertCreated();

    $this->assertDatabaseCount('idempotency_keys', 0);
});

it('accepts keys of 1 to 255 plain characters', function (string $idempotencyKey, int $expectedStatus) {
    $this->postJson('/v1/test/optional', [], ['Idempotency-Key' => $idempotencyKey])->assertStatus($expectedStatus);
})->with([
    'longest' => [str_repeat('k', 255), 201],
    'too long' => [str_repeat('k', 256), 400],
    'not ASCII' => ['khóa', 400],
]);

it('undoes a failed request and frees its key', function () {
    $this->postJson('/v1/test/required', ['status' => 422], ['Idempotency-Key' => 'key-1'])->assertUnprocessable();
    $this->assertDatabaseCount('categories', 0);
    $this->assertDatabaseCount('idempotency_keys', 0);

    $this->postJson('/v1/test/required', [], ['Idempotency-Key' => 'key-1'])->assertCreated();
});

it('hashes method, path and raw body as contracts/database.md says', function () {
    $this->postJson('/v1/test/required', ['a' => 1], ['Idempotency-Key' => 'key-1'])->assertCreated();

    expect(IdempotencyKey::query()->sole()->request_hash)
        ->toBe(hash('sha256', "POST\n/v1/test/required\n{\"a\":1}"));
});
