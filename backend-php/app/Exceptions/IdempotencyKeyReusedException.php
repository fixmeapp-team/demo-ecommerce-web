<?php

declare(strict_types=1);

namespace App\Exceptions;

use Symfony\Component\HttpFoundation\Response;

/**
 * The Idempotency-Key was already used for a different request.
 */
final class IdempotencyKeyReusedException extends BaseException
{
    public function getErrorCode(): string
    {
        return 'idempotency_key_reused';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_CONFLICT;
    }
}
