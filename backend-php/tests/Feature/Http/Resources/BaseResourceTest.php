<?php

declare(strict_types=1);

use App\Http\Resources\BaseResource;
use Illuminate\Support\Facades\Route;

describe('BaseResource', function () {
    it('does not wrap the response in data', function () {
        $probeResource = new class(['probe_name' => 'plain']) extends BaseResource {};
        Route::get('/v1/probe-resource', fn () => $probeResource);

        $this->getJson('/v1/probe-resource')
            ->assertOk()
            ->assertExactJson(['probe_name' => 'plain']);
    });
});
