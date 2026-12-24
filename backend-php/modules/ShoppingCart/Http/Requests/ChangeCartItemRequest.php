<?php

declare(strict_types=1);

namespace Modules\ShoppingCart\Http\Requests;

use App\Http\Requests\BaseRequest;
use Modules\ShoppingCart\Models\CartItem;

/**
 * "UpdateCartItemRequest" in contracts/openapi.yaml.
 */
final class ChangeCartItemRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'quantity' => ['bail', 'required', 'integer:strict', 'between:'.CartItem::MIN_QUANTITY.','.CartItem::MAX_QUANTITY],
        ];
    }
}
