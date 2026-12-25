<?php

declare(strict_types=1);

namespace Modules\UserAccount\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The user cannot be changed like this, such as blocking a blocked user or oneself.
 */
final class InvalidUserStateException extends BaseException
{
    public function getErrorCode(): string
    {
        return 'invalid_state';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_CONFLICT;
    }
}
