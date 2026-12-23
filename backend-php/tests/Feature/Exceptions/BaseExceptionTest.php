<?php

declare(strict_types=1);

use App\Exceptions\BaseException;
use App\Services\FieldError;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;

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
