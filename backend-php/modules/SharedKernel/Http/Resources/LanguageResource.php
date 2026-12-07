<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Resources;

use Illuminate\Http\Request;
use Modules\SharedKernel\Enums\LanguageCode;

/**
 * One supported language ("Language" in contracts/openapi.yaml).
 *
 * @property LanguageCode $resource
 */
final class LanguageResource extends BaseResource
{
    /**
     * @return array{code: string, name: string, is_default: bool}
     */
    public function toArray(Request $request): array
    {
        return [
            'code' => $this->resource->value,
            'name' => $this->resource->getNativeName(),
            'is_default' => $this->resource->isDefault(),
        ];
    }
}
