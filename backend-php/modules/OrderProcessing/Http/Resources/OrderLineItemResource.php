<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\OrderProcessing\Models\OrderLineItem;

/**
 * "OrderItem" in contracts/openapi.yaml.
 *
 * @property OrderLineItem $resource
 */
final class OrderLineItemResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->resource->id,
            'product_id' => $this->resource->product_id,
            'sku' => $this->resource->sku,
            'name' => $this->resource->name,
            'unit_price' => $this->resource->unit_price,
            'quantity' => $this->resource->quantity,
            'line_total' => $this->resource->line_total,
        ];
    }
}
