<?php

declare(strict_types=1);

namespace Modules\UserAccount\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The email is unknown or the password is wrong. The answer never says which.
 */
final class InvalidCredentialsException extends BaseException
{
    public function getErrorCode(): string
    {
        return 'invalid_credentials';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_UNAUTHORIZED;
    }
}
