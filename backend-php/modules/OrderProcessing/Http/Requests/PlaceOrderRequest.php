<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\InvalidPhone;

/**
 * "PlaceOrderRequest" in contracts/openapi.yaml. The items come from the cart.
 */
final class PlaceOrderRequest extends BaseRequest
{
    /**
     * Every field of "ShippingAddress", in its order, with null for one left out.
     *
     * @return array<string, string|null>
     */
    public function getShippingAddress(): array
    {
        $addressInput = $this->validated('shipping_address');

        return [
            'recipient_name' => $addressInput['recipient_name'],
            'phone' => $addressInput['phone'],
            'address_line_1' => $addressInput['address_line_1'],
            'address_line_2' => $addressInput['address_line_2'] ?? null,
            'city' => $addressInput['city'],
        ];
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'shipping_address' => ['bail', 'required', 'array'],
            'shipping_address.recipient_name' => ['bail', 'required', 'string', 'max:100'],
            'shipping_address.phone' => ['bail', 'required', 'string', new InvalidPhone],
            'shipping_address.address_line_1' => ['bail', 'required', 'string', 'max:255'],
            'shipping_address.address_line_2' => ['bail', 'nullable', 'string', 'max:255'],
            'shipping_address.city' => ['bail', 'required', 'string', 'max:100'],
            'note' => ['bail', 'nullable', 'string', 'max:500'],
        ];
    }
}
