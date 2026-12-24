<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\NotSupported;
use Illuminate\Validation\Rule;
use Modules\OrderProcessing\Enums\PaymentMethod;
use Modules\OrderProcessing\Enums\PaymentOutcome;

/**
 * "PayOrderRequest" in contracts/openapi.yaml.
 */
final class PayOrderRequest extends BaseRequest
{
    public function getPaymentOutcome(): PaymentOutcome
    {
        return PaymentOutcome::from($this->validated('test_outcome', PaymentOutcome::Succeeded->value));
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'payment_method' => ['bail', 'required', new NotSupported(array_column(PaymentMethod::cases(), 'value'))],
            'test_outcome' => ['bail', 'sometimes', 'required', 'string', Rule::enum(PaymentOutcome::class)],
        ];
    }
}
