<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * The shop always has a default market, and it is open.
 */
final class InvalidMarketStateException extends BaseException
{
    public function __construct()
    {
        parent::__construct((string) __('problem.market_state.default_closed'));
    }

    public function getErrorCode(): string
    {
        return 'invalid_state';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_CONFLICT;
    }
}
