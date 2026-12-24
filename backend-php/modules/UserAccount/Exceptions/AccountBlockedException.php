<?php

declare(strict_types=1);

namespace Modules\UserAccount\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The password was right, but an admin has blocked the account.
 */
final class AccountBlockedException extends BaseException
{
    public function getErrorCode(): string
    {
        return 'account_blocked';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_FORBIDDEN;
    }
}
