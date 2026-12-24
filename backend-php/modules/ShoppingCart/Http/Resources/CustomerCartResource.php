<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Http\Resources;

use App\Enums\CurrencyCode;
use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\ShoppingCart\Models\CustomerCart;

/**
 * "Cart" in contracts/openapi.yaml.
 *
 * @property CustomerCart $resource
 */
final class CustomerCartResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $cartSubtotal = $this->resource->getSubtotal();

        return [
            'items' => CartItemResource::collection($this->resource->cartItems),
            'item_count' => (int) $this->resource->cartItems->sum('quantity'),
            'currency' => CurrencyCode::VietnameseDong->value,
            'subtotal' => $cartSubtotal,
            'total' => $cartSubtotal,
        ];
    }
}
