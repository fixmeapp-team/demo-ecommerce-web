<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Services;

use Modules\OrderProcessing\Enums\PaymentOutcome;
use Modules\OrderProcessing\Exceptions\PaymentFailedException;

/**
 * Stands in for a payment provider. The caller chooses the outcome; no real
 * money moves.
 */
final class FakePaymentGateway
{
    /**
     * @throws PaymentFailedException when the payment is declined.
     */
    public function charge(int $chargedAmount, PaymentOutcome $paymentOutcome): void
    {
        if ($paymentOutcome === PaymentOutcome::Failed) {
            throw new PaymentFailedException;
        }
    }
}
