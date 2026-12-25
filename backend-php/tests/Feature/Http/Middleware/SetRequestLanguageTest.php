<?php

declare(strict_types=1);

// Symfony's test requests send "Accept-Language: en-us,en;q=0.5" unless told
// otherwise, so "no header" is sent as an empty one: the same to the API.

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

it('says which language it answered in', function (?string $headerText, string $expectedLanguage) {
    $this->getJson('/v1/languages', ['Accept-Language' => $headerText ?? ''])
        ->assertHeader('Content-Language', $expectedLanguage);
})->with([
    'no header' => [null, 'vi'],
    'english' => ['en-US,en;q=0.9', 'en'],
    'unsupported' => ['fr', 'vi'],
]);

it('answers errors in the request language, Vietnamese by default', function () {
    $this->getJson('/v1/does-not-exist', ['Accept-Language' => ''])
        ->assertNotFound()
        ->assertHeader('Content-Language', 'vi')
        ->assertJsonPath('title', 'Không tìm thấy');

    $this->getJson('/v1/does-not-exist', ['Accept-Language' => 'en'])
        ->assertHeader('Content-Language', 'en')
        ->assertJsonPath('title', 'Not found');
});

it('translates validation messages', function () {
    Route::post('/v1/probe-language', fn (Request $request) => $request->validate([
        'email' => ['required'],
    ]));

    $this->postJson('/v1/probe-language', [], ['Accept-Language' => 'vi'])
        ->assertJsonPath('errors.0.message', 'Vui lòng nhập email.')
        ->assertJsonPath('detail', '1 trường không hợp lệ');

    $this->postJson('/v1/probe-language', [], ['Accept-Language' => 'en'])
        ->assertJsonPath('errors.0.message', 'The email field is required.')
        ->assertJsonPath('detail', '1 field is invalid');
});

it('covers errors raised by Laravel\'s own global middleware', function () {
    $this->getJson('/v1/%FF', ['Accept-Language' => 'en'])
        ->assertBadRequest()
        ->assertHeader('Content-Language', 'en')
        ->assertJsonPath('title', 'Invalid request');

    // The usual file would also stop the tests that run at the same time.
    config(['app.maintenance' => ['driver' => 'cache', 'store' => 'array']]);
    $this->app->maintenanceMode()->activate([]);

    try {
        $maintenanceResponse = $this->getJson('/v1/languages', ['Accept-Language' => 'en']);
    } finally {
        $this->app->maintenanceMode()->deactivate();
    }

    $maintenanceResponse
        ->assertServiceUnavailable()
        ->assertHeader('Content-Language', 'en')
        ->assertJsonPath('title', 'Service unavailable');
});
