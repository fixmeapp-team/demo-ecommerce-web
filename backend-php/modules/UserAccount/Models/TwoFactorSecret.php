<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use App\Models\BaseModel;
use Illuminate\Support\Carbon;

/**
 * The secret that an admin's authenticator app makes its codes from: one row
 * per account. It counts only once "confirmed_at" is set.
 *
 * @property string $user_id
 * @property string $encrypted_secret See SecretCipher.
 * @property Carbon|null $confirmed_at
 * @property int|null $last_used_step Codes of this time step and earlier ones no longer work.
 */
final class TwoFactorSecret extends BaseModel
{
    protected $primaryKey = 'user_id';

    protected $fillable = ['user_id', 'encrypted_secret', 'confirmed_at', 'last_used_step'];

    protected $hidden = ['encrypted_secret'];

    /**
     * Marks the time step of a code as used. False when it was used before,
     * also when two requests bring the same code at the same time.
     */
    public function claimTimeStep(int $timeStep): bool
    {
        return self::query()
            ->whereKey($this->user_id)
            ->where(fn ($stepQuery) => $stepQuery->whereNull('last_used_step')->orWhere('last_used_step', '<', $timeStep))
            ->update(['last_used_step' => $timeStep]) === 1;
    }

    /**
     * False when another secret has taken its place, or it was confirmed before.
     */
    public function confirmSecret(): bool
    {
        return self::query()
            ->whereKey($this->user_id)
            ->whereNull('confirmed_at')
            ->where('encrypted_secret', $this->encrypted_secret)
            ->update(['confirmed_at' => now()]) === 1;
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['confirmed_at' => 'datetime', 'last_used_step' => 'integer'];
    }
}
