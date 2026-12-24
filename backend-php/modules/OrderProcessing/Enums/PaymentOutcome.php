<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Enums;

/**
 * "test_outcome" of a fake payment: what the pretend bank answers.
 */
enum PaymentOutcome: string
{
    case Succeeded = 'succeeded';
    case Failed = 'failed';
}
