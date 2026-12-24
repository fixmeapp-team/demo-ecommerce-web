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

    it('lowercases ids, and nothing else', function () {
        $probeRequestClass = get_class(new class extends BaseRequest
        {
            /** @return array<string, list<string>> */
            public function rules(): array
            {
                return ['probe_id' => ['required'], 'other_id' => ['required'], 'probe_name' => ['required']];
            }
        });
        Route::post('/v1/probe-request', fn () => app($probeRequestClass)->validated());

        $this->postJson('/v1/probe-request', ['probe_id' => '01938B6E-7C1A-7D2E-9F00-5A1B2C3D4E5F', 'other_id' => ['A'], 'probe_name' => 'ABC'])
            ->assertOk()
            ->assertExactJson(['probe_id' => '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f', 'other_id' => ['A'], 'probe_name' => 'ABC']);
    });
});
