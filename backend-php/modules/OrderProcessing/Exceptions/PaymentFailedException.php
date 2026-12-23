<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The payment was declined. The order stays pending_payment and can be paid again.
 */
final class PaymentFailedException extends BaseException
{
    public function getErrorCode(): string
    {
        return 'payment_failed';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_UNPROCESSABLE_ENTITY;
    }
}
