<?php

declare(strict_types=1);

namespace Modules\UserAccount\Providers;

use App\Providers\BaseServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;
use Modules\UserAccount\Console\ResetSecondStepCommand;
use Modules\UserAccount\Console\ShowDemoCodeCommand;
use Modules\UserAccount\Http\Middleware\EnsureAdminOrigin;
use Modules\UserAccount\Http\Middleware\EnsureAdminSession;
use Modules\UserAccount\Http\Middleware\EnsureRecentPassword;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\SignInLimitKey;
use Symfony\Component\HttpFoundation\Response;

final class UserAccountServiceProvider extends BaseServiceProvider
{
    public function boot(): void
    {
        parent::boot();

        Relation::enforceMorphMap([UserAccount::MORPH_ALIAS => UserAccount::class]);
        Route::aliasMiddleware('admin', EnsureAdminSession::class);
        Route::aliasMiddleware('admin-origin', EnsureAdminOrigin::class);
        Route::aliasMiddleware('recent-password', EnsureRecentPassword::class);

        // The secret of an admin session works in its cookie only, never as a bearer token. Blocking
        // deletes the tokens, but a sign-in at the same moment could still make a new one.
        Sanctum::authenticateAccessTokensUsing(
            fn (PersonalAccessToken $accessToken, bool $isValid): bool => $isValid
                && $accessToken->getAttribute('name') !== AdminSession::TOKEN_NAME
                && $accessToken->tokenable instanceof UserAccount && ! $accessToken->tokenable->isBlocked(),
        );

        $this->commands([ResetSecondStepCommand::class, ShowDemoCodeCommand::class]);
        $this->registerRateLimits();
    }

    private function registerRateLimits(): void
    {
        // Only failed attempts count, so signing in often is never refused.
        RateLimiter::for('login', function (Request $request): Limit {
            return Limit::perMinute((int) config('auth.rate_limits.login'))
                ->by("{$this->findLoginKey($request)}|{$request->ip()}")
                ->after($this->isFailedLogin(...));
        });

        // Also per account from all addresses together: guessing from many places does not help.
        // Addresses that the admin has signed in from before are counted on their own.
        RateLimiter::for('admin-login', fn (Request $request): array => [
            Limit::perMinute((int) config('auth.rate_limits.login'))
                ->by("address|{$this->findLoginKey($request)}|{$request->ip()}")
                ->after($this->isFailedLogin(...)),
            Limit::perMinutes(15, (int) config('admin.login_failure_limit'))
                ->by('account|'.$this->app->make(SignInLimitKey::class)->make($this->findLoginKey($request)))
                ->after($this->isFailedLogin(...)),
        ]);

        RateLimiter::for('register', fn (Request $request): Limit => Limit::perMinute((int) config('auth.rate_limits.register'))
            ->by((string) $request->ip()));
    }

    /**
     * By account: its username and its email share one limit.
     */
    private function findLoginKey(Request $request): string
    {
        $loginInput = $request->input('login');
        $loginText = is_string($loginInput) ? mb_strtolower($loginInput) : '';

        return UserAccount::findByLogin($loginText)->id ?? $loginText;
    }

    private function isFailedLogin(Response $response): bool
    {
        return $response->getStatusCode() === Response::HTTP_UNAUTHORIZED;
    }
}
