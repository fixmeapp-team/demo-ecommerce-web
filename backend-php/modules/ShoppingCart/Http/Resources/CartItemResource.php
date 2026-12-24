<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\ShoppingCart\Models\CartItem;

/**
 * "CartItem" in contracts/openapi.yaml.
 *
 * @property CartItem $resource
 */
final class CartItemResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $productItem = $this->resource->productItem;
        $productListing = $this->resource->getListing();
        $availableQuantity = $this->resource->getAvailableQuantity();

        return [
            'id' => $this->resource->id,
            'product_id' => $this->resource->product_id,
            'product' => [
                'id' => $productItem->id,
                'sku' => $productItem->sku,
                'name' => $productListing->name,
                'image_url' => $productItem->image_url,
            ],
            'quantity' => $this->resource->quantity,
            'unit_price' => $productListing->price,
            'line_total' => $this->resource->getLineTotal(),
            'is_available' => $availableQuantity > 0,
            'available_quantity' => $availableQuantity,
            'created_at' => $this->formatTimestamp($this->resource->created_at),
        ];
    }
}
