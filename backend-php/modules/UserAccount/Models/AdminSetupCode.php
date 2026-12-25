<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use App\Models\BaseModel;
use Illuminate\Support\Carbon;
use Modules\UserAccount\Services\OneTimeCode;

/**
 * Lets an admin without an authenticator app set one up: one row per account,
 * until the setup is finished. Only its hash is stored.
 *
 * @property string $user_id
 * @property string $code_hash
 * @property Carbon $expires_at
 */
final class AdminSetupCode extends BaseModel
{
    protected $primaryKey = 'user_id';

    protected $fillable = ['user_id', 'code_hash', 'expires_at'];

    protected $hidden = ['code_hash'];

    public function accepts(string $plainCode): bool
    {
        return $this->expires_at->isFuture() && hash_equals($this->code_hash, OneTimeCode::hash($plainCode));
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['expires_at' => 'datetime'];
    }
}
