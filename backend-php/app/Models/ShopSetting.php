<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\LanguageCode;
use Illuminate\Support\Carbon;

/**
 * What admins set for the whole shop. "shop_settings" has exactly one row, which the migration makes.
 *
 * @property string $id
 * @property LanguageCode $default_language
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
final class ShopSetting extends BaseModel implements RecordedModel
{
    protected $fillable = ['default_language'];

    public function getRecordedType(): string
    {
        return 'settings';
    }

    public function getRecordedLabel(): string
    {
        return 'settings';
    }

    public function getRecordedValues(): array
    {
        return $this->only(['default_language']);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['default_language' => LanguageCode::class];
    }
}
