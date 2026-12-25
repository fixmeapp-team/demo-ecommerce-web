<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use App\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * One thing that an admin did, stored in "admin_changes". Written by
 * AdminChangeLog, and never changed or deleted afterwards.
 *
 * @property string $id
 * @property string|null $admin_id Null when it was done on the server, not in the admin area.
 * @property string $action Such as "product.updated".
 * @property string $target_type
 * @property string $target_id
 * @property string $target_label
 * @property array<string, array{old: mixed, new: mixed}> $changed_fields
 * @property string|null $ip_address
 * @property string|null $trace_id
 * @property Carbon $created_at
 * @property-read UserAccount|null $adminAccount
 */
final class AdminChange extends BaseModel
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'admin_id', 'action', 'target_type', 'target_id', 'target_label', 'changed_fields', 'ip_address', 'trace_id',
    ];

    protected static function booted(): void
    {
        $refuseChange = fn () => throw new LogicException('Records of admin changes are never changed or deleted.');

        self::updating($refuseChange);
        self::deleting($refuseChange);
    }

    /**
     * @return BelongsTo<UserAccount, $this>
     */
    public function adminAccount(): BelongsTo
    {
        return $this->belongsTo(UserAccount::class, 'admin_id');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['changed_fields' => 'array'];
    }
}
