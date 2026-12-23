<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * A category with products or child categories cannot be deleted.
 */
final class CategoryInUseException extends BaseException
{
    public function __construct()
    {
        parent::__construct((string) __('problem.category_in_use'));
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
