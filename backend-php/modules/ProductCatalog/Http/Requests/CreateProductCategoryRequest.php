<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\TranslatedTextRuleSet;
use Illuminate\Validation\Rule;
use Modules\ProductCatalog\Models\ProductCategory;

/**
 * "CreateCategoryRequest" in contracts/openapi.yaml.
 */
final class CreateProductCategoryRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'slug' => ['bail', 'required', 'string', 'max:100', 'regex:'.ProductCategory::SLUG_PATTERN, Rule::unique(ProductCategory::class, 'slug')],
            ...TranslatedTextRuleSet::make('name', ['required']),
            'parent_id' => ['bail', 'nullable', 'string', Rule::exists(ProductCategory::class, 'id')],
            'position' => ['bail', 'sometimes', 'required', 'integer:strict', 'min:0', 'max:'.ProductCategory::MAX_POSITION],
        ];
    }
}
