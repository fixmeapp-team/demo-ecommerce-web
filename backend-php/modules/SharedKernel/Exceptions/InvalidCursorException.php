<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Exceptions;

use Symfony\Component\HttpFoundation\Response;

/**
 * The cursor of a list request is expired, was changed, or was made for a
 * different sort, filter or search. The client starts again from page one.
 */
final class InvalidCursorException extends BaseException
{
    public function __construct()
    {
        parent::__construct((string) __('problem.invalid_cursor'));
    }

    public function getErrorCode(): string
    {
        return 'invalid_cursor';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_BAD_REQUEST;
    }
}
