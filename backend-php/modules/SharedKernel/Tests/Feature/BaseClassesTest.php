<?php

declare(strict_types=1);

use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Modules\SharedKernel\Exceptions\BaseException;
use Modules\SharedKernel\Http\Controllers\BaseController;
use Modules\SharedKernel\Http\Requests\BaseRequest;
use Modules\SharedKernel\Http\Resources\BaseResource;
use Modules\SharedKernel\Models\BaseModel;
use Modules\SharedKernel\Services\FieldError;

describe('BaseModel', function () {
    beforeEach(function () {
        Schema::create('probe_items', function (Blueprint $probeTable) {
            $probeTable->uuid('id')->primary();
            $probeTable->string('probe_name');
            $probeTable->timestamps();
        });

        $this->probeModel = new class extends BaseModel
        {
            protected $table = 'probe_items';

            protected $guarded = [];
        };
    });

    afterEach(fn () => Schema::dropIfExists('probe_items'));

    it('gives new rows a UUID v7 primary key', function () {
        $savedItem = $this->probeModel->newInstance(['probe_name' => 'first']);
        $savedItem->save();

        expect(Str::isUuid($savedItem->getKey()))->toBeTrue()
            ->and($savedItem->getKey()[14])->toBe('7')
            ->and($savedItem->getIncrementing())->toBeFalse();
    });

    it('serializes dates as RFC 3339 in UTC with Z', function () {
        config(['app.timezone' => 'Asia/Ho_Chi_Minh']);
        date_default_timezone_set('Asia/Ho_Chi_Minh');
        Carbon::setTestNow(Carbon::parse('2026-12-05 15:30:00', 'Asia/Ho_Chi_Minh'));

        $savedItem = $this->probeModel->newInstance(['probe_name' => 'dated']);
        $savedItem->save();

        expect($savedItem->toArray()['created_at'])->toBe('2026-12-05T08:30:00Z');

        Carbon::setTestNow();
        date_default_timezone_set('UTC');
    });
});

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

describe('BaseResource', function () {
    it('does not wrap the response in data', function () {
        $probeResource = new class(['probe_name' => 'plain']) extends BaseResource {};
        Route::get('/v1/probe-resource', fn () => $probeResource);

        $this->getJson('/v1/probe-resource')
            ->assertOk()
            ->assertExactJson(['probe_name' => 'plain']);
    });
});

describe('BaseException', function () {
    beforeEach(function () {
        $this->probeException = new class('Cancel the order before shipping it.') extends BaseException
        {
            public function getErrorCode(): string
            {
                return 'invalid_state';
            }

            public function getHttpStatus(): int
            {
                return 409;
            }
        };
    });

    it('renders as problem details with its code and status', function () {
        $probeException = $this->probeException;
        Route::get('/v1/probe-exception', fn () => throw $probeException);

        $this->getJson('/v1/probe-exception', ['Accept-Language' => 'en'])
            ->assertConflict()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson([
                'type' => '/problems/invalid_state',
                'title' => 'This action is not allowed now',
                'status' => 409,
                'code' => 'invalid_state',
                'detail' => 'Cancel the order before shipping it.',
            ]);
    });

    it('uses its own title and field errors when it has them', function () {
        $probeException = new class extends BaseException
        {
            public function getErrorCode(): string
            {
                return 'out_of_stock';
            }

            public function getHttpStatus(): int
            {
                return 409;
            }

            public function getProblemTitle(): string
            {
                return 'Two items are sold out';
            }

            public function getFieldErrorItems(): array
            {
                return [new FieldError('items.0.quantity', 'out_of_stock', 'Only 2 left')];
            }
        };
        Route::get('/v1/probe-exception-fields', fn () => throw $probeException);

        $this->getJson('/v1/probe-exception-fields')
            ->assertConflict()
            ->assertExactJson([
                'type' => '/problems/out_of_stock',
                'title' => 'Two items are sold out',
                'status' => 409,
                'code' => 'out_of_stock',
                'errors' => [['field' => 'items.0.quantity', 'code' => 'out_of_stock', 'message' => 'Only 2 left']],
            ]);
    });

    it('is not reported as an error', function () {
        $exceptionHandler = app(ExceptionHandler::class);
        Log::spy();

        $exceptionHandler->report($this->probeException);

        Log::shouldNotHaveReceived('error');
    });
});
