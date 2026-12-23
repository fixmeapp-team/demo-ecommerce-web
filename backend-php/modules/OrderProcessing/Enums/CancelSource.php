<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Enums;

/**
 * Who cancels an order. Each may do so in different statuses.
 */
enum CancelSource: string
{
    case Customer = 'customer';
    case Admin = 'admin';
    case PaymentTimeout = 'payment_timeout';
}
