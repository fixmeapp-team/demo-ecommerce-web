<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * A session of the admin area: a row of personal_access_tokens that only the
 * session cookie can use (contracts/database.md, rule 6). It ends after some
 * time without a request, and at the latest some hours after signing in.
 *
 * @property int $id
 * @property string $name
 * @property string $token
 * @property Carbon $created_at
 * @property Carbon $expires_at
 */
final class AdminSession extends PersonalAccessToken
{
    /** Name and ability of the row. Tokens of the shop have the name "web" and the ability "*". */
    public const string TOKEN_NAME = 'admin';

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
}
