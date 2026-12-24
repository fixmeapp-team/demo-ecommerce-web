<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Requests;

use App\Http\Requests\DetailRequest;

/**
 * GET /v1/products/{product_id}.
 */
final class ShowProductItemRequest extends DetailRequest
{
    protected function getIncludableRelationMap(): array
    {
        return ['category' => 'productCategory'];
    }
}
