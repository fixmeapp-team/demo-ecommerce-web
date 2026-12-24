<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Enums;

/**
 * "PaymentMethod" in contracts/openapi.yaml. No real money moves in the demo.
 */
enum PaymentMethod: string
{
    case FakeCard = 'fake_card';
}
