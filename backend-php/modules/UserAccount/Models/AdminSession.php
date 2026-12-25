<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use Carbon\CarbonImmutable;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\PersonalAccessToken;
use Modules\UserAccount\Enums\SignInStep;

/**
 * A session of the admin area: a row of personal_access_tokens that only the
 * session cookie can use (contracts/database.md, rule 6). It ends after some
 * time without a request, and at the latest some hours after signing in.
 *
 * @property int $id
 * @property string $name
 * @property string $token
 * @property string $tokenable_id
 * @property list<string>|null $abilities
 * @property Carbon $created_at
 * @property Carbon $expires_at
 * @property Carbon|null $password_confirmed_at
 */
final class AdminSession extends PersonalAccessToken
{
    /** Name of the row. Tokens of the shop have the name "web". */
    public const string TOKEN_NAME = 'admin';

    /** The only ability of a session, which says how far signing in has come. */
    public const string COMPLETE_ABILITY = 'admin';

    public const string UNFINISHED_ABILITY = 'admin:second-step';

    protected $table = 'personal_access_tokens';

    /**
     * The running session with this secret ("<id>|<plain>").
     */
    public static function findRunning(string $sessionSecret): ?self
    {
        if (preg_match('/^(\d{1,18})\|(.+)$/sD', $sessionSecret, $secretParts) !== 1) {
            return null;
        }

        $adminSession = self::query()
            ->where('name', self::TOKEN_NAME)
            ->where('expires_at', '>', now())
            ->find((int) $secretParts[1]);

        return $adminSession !== null && hash_equals($adminSession->token, hash('sha256', $secretParts[2])) ? $adminSession : null;
    }

    /**
     * The session that this account's request came with. These endpoints are
     * about the cookie's session, never about a bearer token.
     */
    public static function requireCurrent(?UserAccount $userAccount): self
    {
        $currentToken = $userAccount?->currentAccessToken();

        return $currentToken instanceof self ? $currentToken : throw new AuthenticationException;
    }

    /**
     * Whether the password was entered in the last minutes, at the sign-in or again later.
     */
    public function hasRecentPassword(): bool
    {
        return $this->password_confirmed_at?->isAfter(now()->subMinutes((int) config('admin.session.password_minutes'))) === true;
    }

    public function isComplete(): bool
    {
        return $this->abilities === [self::COMPLETE_ABILITY];
    }

    /**
     * What is left to do after the password, or null when signing in is complete.
     */
    public function findNextStep(UserAccount $userAccount): ?SignInStep
    {
        return match (true) {
            $this->isComplete() => null,
            $userAccount->twoFactorSecret?->confirmed_at !== null => SignInStep::TwoFactorCode,
            default => SignInStep::TwoFactorSetup,
        };
    }

    public function completeSignIn(): void
    {
        $this->forceFill(['abilities' => [self::COMPLETE_ABILITY]])->save();
    }

    /**
     * Moves the end of the session: a request counts as activity.
     */
    public function extendTime(): void
    {
        $idleEnd = CarbonImmutable::now()->addMinutes((int) config('admin.session.idle_minutes'));

        $this->forceFill(['last_used_at' => now(), 'expires_at' => $idleEnd->min($this->findLatestEnd())])->save();
    }

    public function findLatestEnd(): CarbonImmutable
    {
        return CarbonImmutable::instance($this->created_at)->addMinutes((int) config('admin.session.lifetime_minutes'));
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['password_confirmed_at' => 'datetime'];
    }
}
