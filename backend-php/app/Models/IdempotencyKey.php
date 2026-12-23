<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Support\Carbon;

/**
 * The first successful response to a request sent with an Idempotency-Key
 * header (HandleIdempotencyKey). "php artisan model:prune" deletes old ones.
 *
 * @property string $id
 * @property string $user_id
 * @property string $idempotency_key
 * @property string $request_hash
 * @property int $response_status
 * @property string $response_body JSON text.
 * @property Carbon $created_at
 */
final class IdempotencyKey extends BaseModel
{
    use MassPrunable;

    public const null UPDATED_AT = null;

    /** The contract keeps keys for at least 24 hours. */
    public const int LIFETIME_HOURS = 24;

    protected $fillable = ['user_id', 'idempotency_key', 'request_hash', 'response_status', 'response_body'];

    /**
     * @return Builder<self>
     */
    public function prunable(): Builder
    {
        return self::query()->where('created_at', '<', now()->subHours(self::LIFETIME_HOURS));
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['response_status' => 'integer'];
    }
}
