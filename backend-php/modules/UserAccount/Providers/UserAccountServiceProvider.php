<?php

declare(strict_types=1);

namespace Modules\UserAccount\Providers;

use App\Providers\BaseServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Modules\UserAccount\Http\Middleware\EnsureUserRole;
use Modules\UserAccount\Models\UserAccount;
use Symfony\Component\HttpFoundation\Response;

final class UserAccountServiceProvider extends BaseServiceProvider
{
    public function boot(): void
    {
        parent::boot();

        Relation::enforceMorphMap([UserAccount::MORPH_ALIAS => UserAccount::class]);
        Route::aliasMiddleware('role', EnsureUserRole::class);
        $this->registerRateLimits();
    }

    private function registerRateLimits(): void
    {
        // Only failed attempts count, so signing in often is never refused.
        RateLimiter::for('login', function (Request $request): Limit {
            $emailInput = $request->input('email');
            $emailKey = is_string($emailInput) ? mb_strtolower($emailInput) : '';

            return Limit::perMinute((int) config('auth.rate_limits.login'))
                ->by("{$emailKey}|{$request->ip()}")
                ->after(fn (Response $response): bool => $response->getStatusCode() === Response::HTTP_UNAUTHORIZED);
        });

        RateLimiter::for('register', fn (Request $request): Limit => Limit::perMinute((int) config('auth.rate_limits.register'))
            ->by((string) $request->ip()));
    }
}
