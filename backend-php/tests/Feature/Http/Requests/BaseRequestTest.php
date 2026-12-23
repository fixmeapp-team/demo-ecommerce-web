<?php

declare(strict_types=1);

use App\Http\Requests\BaseRequest;
use Illuminate\Support\Facades\Route;

describe('BaseRequest', function () {
    it('lets every caller through and still validates the input', function () {
        $probeRequestClass = get_class(new class extends BaseRequest
        {
            /** @return array<string, list<string>> */
            public function rules(): array
            {
                return ['probe_name' => ['required', 'string']];
            }
        });
        Route::post('/v1/probe-request', fn () => app($probeRequestClass)->validated());

        $this->postJson('/v1/probe-request', ['probe_name' => 'valid'])
            ->assertOk()
            ->assertExactJson(['probe_name' => 'valid']);
        $this->postJson('/v1/probe-request', [])
            ->assertUnprocessable()
            ->assertJsonPath('errors.0.field', 'probe_name')
            ->assertJsonPath('errors.0.code', 'required');
    });
});
