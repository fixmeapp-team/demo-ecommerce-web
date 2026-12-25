<?php

declare(strict_types=1);

namespace Modules\UserAccount\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * This change needs the admin's password again. POST /v1/admin/session/confirm-password takes it.
 */
final class PasswordRequiredException extends BaseException
{
    public function getErrorCode(): string
    {
        return 'password_confirmation_required';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_FORBIDDEN;
    }
}
