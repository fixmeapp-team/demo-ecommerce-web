<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use App\Models\BaseModel;
use Illuminate\Support\Carbon;

/**
 * A code that replaces the authenticator app once. Only its hash is stored.
 *
 * @property string $id
 * @property string $user_id
 * @property string $code_hash
 * @property Carbon|null $used_at
 */
final class RecoveryCode extends BaseModel
{
    protected $fillable = ['user_id', 'code_hash', 'used_at'];

    protected $hidden = ['code_hash'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['used_at' => 'datetime'];
    }
}
