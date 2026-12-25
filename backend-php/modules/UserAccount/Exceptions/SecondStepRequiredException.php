<?php

declare(strict_types=1);

namespace Modules\UserAccount\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The password was right, but the second step of signing in is still missing.
 */
final class SecondStepRequiredException extends BaseException
{
    public function getErrorCode(): string
    {
        return 'second_step_required';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_FORBIDDEN;
    }
}
