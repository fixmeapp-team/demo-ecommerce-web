<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Models;

use App\Models\BaseModel;

/**
 * One product of an order, stored in "order_items": a copy of the SKU, name and
 * price at the time of the order, which never changes afterwards.
 *
 * @property string $id
 * @property string $order_id
 * @property string $product_id
 * @property string $sku
 * @property array<string, string> $name Text by language code.
 * @property int $unit_price
 * @property int $quantity
 * @property int $line_total
 */
final class OrderLineItem extends BaseModel
{
    protected $table = 'order_items';

    protected $fillable = ['order_id', 'product_id', 'sku', 'name', 'unit_price', 'quantity', 'line_total'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'name' => 'array',
            'unit_price' => 'integer',
            'quantity' => 'integer',
            'line_total' => 'integer',
        ];
    }
}
