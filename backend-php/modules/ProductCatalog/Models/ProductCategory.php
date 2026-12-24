<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Models;

use App\Models\BaseModel;
use App\Models\Market;
use App\Models\RecordedModel;
use App\Services\TranslatedText;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Support\Carbon;
use Modules\ProductCatalog\Database\Factories\ProductCategoryFactory;

/**
 * A category, at most one level below another. Stored in "categories".
 *
 * @property string $id
 * @property string $slug
 * @property array<string, string> $name Text by language code.
 * @property string|null $parent_id
 * @property int $position
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[UseFactory(ProductCategoryFactory::class)]
final class ProductCategory extends BaseModel implements RecordedModel
{
    /** @use HasFactory<ProductCategoryFactory> */
    use HasFactory;

    public const string SLUG_PATTERN = '/^[a-z0-9]+(-[a-z0-9]+)*$/D';

    /** The largest value of a MySQL integer column. */
    public const int MAX_POSITION = 2_147_483_647;

    protected $table = 'categories';

    protected $fillable = ['slug', 'name', 'parent_id', 'position'];

    protected $attributes = ['position' => 0];

    /**
     * The categories that shoppers see in this market: those with a name in its language.
     *
     * @return Builder<self>
     */
    public static function queryNamed(Market $market): Builder
    {
        return self::query()->whereNotNull(TranslatedText::forLanguage('name', $market->getLanguage()));
    }

    public function isNamedIn(Market $market): bool
    {
        return isset($this->name[$market->getLanguage()->value]);
    }

    public function getRecordedType(): string
    {
        return 'category';
    }

    public function getRecordedLabel(): string
    {
        return $this->slug;
    }

    public function getRecordedValues(): array
    {
        return $this->only(['slug', 'name', 'parent_id', 'position']);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'name' => 'array',
            'position' => 'integer',
        ];
    }
}
