<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Resources;

use App\Http\Resources\BaseResource;
use Illuminate\Http\Request;
use Modules\OrderProcessing\Models\SalesOrder;

/**
 * "Order" in contracts/openapi.yaml. The items and the customer are shown when
 * they are loaded; only admin endpoints load the customer.
 *
 * @property SalesOrder $resource
 */
final class SalesOrderResource extends BaseResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $shippingAddress = $this->resource->shipping_address;

        return [
            'id' => $this->resource->id,
            'code' => $this->resource->code,
            'user_id' => $this->resource->user_id,
            'status' => $this->resource->status->value,
            'market_code' => $this->resource->market->code,
            'currency' => $this->resource->currency->value,
            'subtotal' => $this->resource->subtotal,
            'shipping_fee' => $this->resource->shipping_fee,
            'total' => $this->resource->total,
            'shipping_address' => [
                'recipient_name' => $shippingAddress['recipient_name'],
                'phone' => $shippingAddress['phone'],
                'address_line_1' => $shippingAddress['address_line_1'],
                'address_line_2' => $shippingAddress['address_line_2'] ?? null,
                'city' => $shippingAddress['city'],
                'region' => $shippingAddress['region'] ?? null,
                'postal_code' => $shippingAddress['postal_code'] ?? null,
                'country_code' => $shippingAddress['country_code'],
            ],
            'note' => $this->resource->note,
            'paid_at' => $this->formatTimestamp($this->resource->paid_at),
            'shipped_at' => $this->formatTimestamp($this->resource->shipped_at),
            'delivered_at' => $this->formatTimestamp($this->resource->delivered_at),
            'canceled_at' => $this->formatTimestamp($this->resource->canceled_at),
            'items' => OrderLineItemResource::collection($this->whenLoaded('lineItems')),
            'customer' => new CustomerSummaryResource($this->whenLoaded('customerAccount')),
            'created_at' => $this->formatTimestamp($this->resource->created_at),
            'updated_at' => $this->formatTimestamp($this->resource->updated_at),
        ];
    }
}
