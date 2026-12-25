<?php

declare(strict_types=1);

namespace App\Exceptions;

use Symfony\Component\HttpFoundation\Response;

/**
 * X-Market names no market that is open. Never answered with another market,
 * whose prices would look like the right ones.
 */
final class UnknownMarketException extends BaseException
{
    public function __construct()
    {
        parent::__construct((string) __('problem.unknown_market'));
    }

    public function getErrorCode(): string
    {
        return 'unknown_market';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_BAD_REQUEST;
    }
}
