<?php

use App\Http\Middleware\AllowAdminCookie;
use App\Http\Middleware\AssignTraceId;
use App\Http\Middleware\HandleIdempotencyKey;
use App\Http\Middleware\LimitAdminNetwork;
use App\Http\Middleware\RejectMalformedJson;
use App\Http\Middleware\SetRequestLanguage;
use App\Http\Middleware\SetRequestMarket;
use App\Services\ProblemDetailRenderer;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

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
        // The first two run before Laravel's own middleware, whose errors
        // (maintenance mode, a malformed path) need them as well.
        $middleware->prepend([
            AssignTraceId::class,
            SetRequestLanguage::class,
            AllowAdminCookie::class,
        ]);
        $middleware->append([
            LimitAdminNetwork::class,
            RejectMalformedJson::class,
        ]);

        // The proxies are in config/trustedproxy.php. The host name is not needed from them.
        $middleware->trustProxies(headers: Request::HEADER_X_FORWARDED_FOR | Request::HEADER_X_FORWARDED_PROTO);

        $middleware->alias(['idempotency' => HandleIdempotencyKey::class, 'market' => SetRequestMarket::class]);

        // There is no sign-in page: without this, a caller that does not ask
        // for JSON would be sent to a route "login" that does not exist (500).
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Every error is RFC 9457 problem details (contracts/openapi.yaml).
        $exceptions->shouldRenderJsonWhen(fn () => true);

        // Laravel logs no HttpException. The 5xx ones are answered as 500 with a
        // trace_id, which must lead to a log entry; 4xx and 503 (maintenance)
        // are expected and stay out of the logs.
        $exceptions->stopIgnoring(HttpException::class);
        $exceptions->dontReportWhen(
            fn (Throwable $thrownError) => $thrownError instanceof HttpExceptionInterface
                && ($thrownError->getStatusCode() < 500 || $thrownError->getStatusCode() === 503),
        );
        $exceptions->render(
            fn (Throwable $thrownError) => app(ProblemDetailRenderer::class)->renderException($thrownError),
        );
    })->create();
