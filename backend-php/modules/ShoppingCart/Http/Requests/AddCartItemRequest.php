<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Http\Requests;

use App\Http\Requests\BaseRequest;
use Modules\ShoppingCart\Models\CartItem;

/**
 * "AddCartItemRequest" in contracts/openapi.yaml. The AddCartItem action checks
 * the product itself.
 */
final class AddCartItemRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'product_id' => ['bail', 'required', 'string'],
            'quantity' => ['bail', 'sometimes', 'required', 'integer:strict', 'between:'.CartItem::MIN_QUANTITY.','.CartItem::MAX_QUANTITY],
        ];
    }
}
