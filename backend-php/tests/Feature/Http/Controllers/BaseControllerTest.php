<?php

declare(strict_types=1);

use App\Http\Controllers\BaseController;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;

describe('BaseController', function () {
    it('can authorize with policies and gates', function () {
        Gate::define('view-probe', fn (): bool => false);

        $probeController = new class extends BaseController
        {
            public function show(): string
            {
                $this->authorize('view-probe');

                return 'visible';
            }
        };
        app()->instance('probe.controller', $probeController);
        Route::get('/v1/probe-authorize', fn () => app('probe.controller')->show());

        $this->getJson('/v1/probe-authorize')->assertForbidden();
    });
});
