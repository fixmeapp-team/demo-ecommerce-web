<?php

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
        //
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Every response is JSON. The RFC 9457 problem details format comes with #5.
        $exceptions->shouldRenderJsonWhen(fn () => true);
    })->create();
