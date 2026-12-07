<?php

declare(strict_types=1);

use App\Exceptions\BaseException;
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

        $this->getJson('/v1/probe-exception')
            ->assertConflict()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson([
                'type' => '/problems/invalid_state',
                'title' => 'Invalid state',
                'status' => 409,
                'code' => 'invalid_state',
                'detail' => 'Cancel the order before shipping it.',
            ]);
    });

    it('is not reported as an error', function () {
        $exceptionHandler = app(ExceptionHandler::class);
        Log::spy();

        $exceptionHandler->report($this->probeException);

        Log::shouldNotHaveReceived('error');
    });
});
