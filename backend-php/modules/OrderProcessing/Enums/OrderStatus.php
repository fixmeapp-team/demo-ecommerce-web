<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Enums;

/**
 * "OrderStatus" in contracts/openapi.yaml. OrderStatusTransition decides which
 * one may follow which.
 */
enum OrderStatus: string
{
    case PendingPayment = 'pending_payment';
    case Paid = 'paid';
    case Shipped = 'shipped';
    case Delivered = 'delivered';
    case Canceled = 'canceled';
}
