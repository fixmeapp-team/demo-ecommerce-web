<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Enums\LanguageCode;
use App\Http\Requests\BaseRequest;
use App\Rules\NotSupported;

/**
 * "UpdateShopSettingsRequest" in contracts/openapi.yaml.
 */
final class UpdateShopSettingsRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ['default_language' => ['bail', 'required', new NotSupported(array_column(LanguageCode::cases(), 'value'))]];
    }
}
