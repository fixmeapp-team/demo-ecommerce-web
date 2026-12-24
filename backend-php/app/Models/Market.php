<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CurrencyCode;
use App\Enums\LanguageCode;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

/**
 * Where the shop sells: one language and one currency. Exactly one market is
 * the default, which the database makes sure of ("default_marker").
 *
 * @property string $id
 * @property string $code "vn" or "intl", in the X-Market header.
 * @property string $name In the market's own language.
 * @property string $locale "vi-VN" or "en-US".
 * @property CurrencyCode $currency
 * @property string|null $country_code The only country it delivers to. Null: every country without a market.
 * @property bool $is_default
 * @property bool $is_active
 * @property int $position
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
final class Market extends BaseModel implements RecordedModel
{
    public const int MAX_POSITION = 2_147_483_647;

    protected $fillable = ['name', 'is_default', 'is_active', 'position'];

    /**
     * The markets of the shop, the default first.
     *
     * @return Builder<self>
     */
    public static function queryActive(): Builder
    {
        return self::query()->where('is_active', true)->orderByDesc('is_default')->orderBy('position')->orderBy('id');
    }

    public function getLanguage(): LanguageCode
    {
        return LanguageCode::from(explode('-', $this->locale)[0]);
    }

    public function getRecordedType(): string
    {
        return 'market';
    }

    public function getRecordedLabel(): string
    {
        return $this->code;
    }

    public function getRecordedValues(): array
    {
        return $this->only(['name', 'position', 'is_active', 'is_default']);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['currency' => CurrencyCode::class, 'is_default' => 'boolean', 'is_active' => 'boolean', 'position' => 'integer'];
    }
}
