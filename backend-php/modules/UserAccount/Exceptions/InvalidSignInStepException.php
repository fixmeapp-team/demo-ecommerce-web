<?php

declare(strict_types=1);

namespace Modules\UserAccount\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * This is not the step that signing in is at, such as a code before the setup.
 */
final class InvalidSignInStepException extends BaseException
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
