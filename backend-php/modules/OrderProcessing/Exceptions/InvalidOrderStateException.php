<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Exceptions;

use App\Exceptions\BaseException;
use Modules\OrderProcessing\Enums\OrderStatus;
use Symfony\Component\HttpFoundation\Response;

/**
 * An order cannot move to a status from the one it is in.
 */
final class InvalidOrderStateException extends BaseException
{
    public function __construct(OrderStatus $currentStatus, private readonly OrderStatus $targetStatus)
    {
        // "Already paid" would not explain why a paid order cannot be delivered.
        $detailKey = $currentStatus === OrderStatus::Paid && $targetStatus === OrderStatus::Delivered
            ? 'not_shipped'
            : "current.{$currentStatus->value}";

        parent::__construct((string) __("problem.order_state.{$detailKey}"));
    }

    public function getErrorCode(): string
    {
        return 'invalid_state';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_CONFLICT;
    }

    public function getProblemTitle(): string
    {
        return (string) __("problem.order_state.target.{$this->targetStatus->value}");
    }
}
