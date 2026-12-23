<?php

declare(strict_types=1);

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

it('accepts only JSON objects as a body', function (string $bodyText, ?string $expectedDetail) {
    Route::post('/v1/test/body', fn (Request $request) => response()->json(['fields' => array_keys($request->all())]));

    $testResponse = $this->withHeader('Accept-Language', 'en')
        ->call('POST', '/v1/test/body', server: $this->transformHeadersToServerVars(['Content-Type' => 'application/json', 'Accept-Language' => 'en']), content: $bodyText);

    if ($expectedDetail === null) {
        $testResponse->assertOk();
    } else {
        $testResponse->assertBadRequest()->assertJsonPath('code', 'bad_request')->assertJsonPath('detail', $expectedDetail);
    }
})->with([
    'object' => [' {"a": 1}', null],
    'no body' => ['', null],
    'empty object' => ['{}', null],
    'empty list, from PHP clients' => ['[]', null],
    'malformed' => ['{"a": 1', 'The request body is not valid JSON.'],
    'list' => ['[null, null]', 'The request body must be a JSON object.'],
    'text' => ['"a"', 'The request body must be a JSON object.'],
    'null' => ['null', 'The request body must be a JSON object.'],
]);
