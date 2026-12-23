<?php

use App\Http\Middleware\AssignTraceId;
use App\Http\Middleware\RejectMalformedJson;
use App\Http\Middleware\SetRequestLanguage;
use App\Services\ProblemDetailRenderer;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

// API-only application. App-wide routes are in routes/api.php; each business
// module registers its own /v1 routes from its service provider (see
// docs/architecture/backend-php-structure.md).
return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'v1',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Global, not in the "api" group: a request that matches no route
        // (404, 405) must still get a trace id and an answer in its language.
        $middleware->append([
            AssignTraceId::class,
            SetRequestLanguage::class,
            RejectMalformedJson::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Every error is RFC 9457 problem details (contracts/openapi.yaml).
        $exceptions->shouldRenderJsonWhen(fn () => true);
        $exceptions->render(
            fn (Throwable $thrownError) => app(ProblemDetailRenderer::class)->renderException($thrownError),
        );
    })->create();
