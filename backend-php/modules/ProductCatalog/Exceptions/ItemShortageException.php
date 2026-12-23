<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Exceptions;

use App\Exceptions\BaseException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Some products cannot be reserved. Callers that know which of their own
 * fields the products came from catch it and name those fields.
 */
final class ItemShortageException extends BaseException
{
    /**
     * @param  array<string, int|null>  $remainingStockMap  Product id => stock left, or null when
     *                                                      the product is inactive, deleted or unknown.
     */
    public function __construct(public readonly array $remainingStockMap)
    {
        parent::__construct();
    }

    public function getErrorCode(): string
    {
        return 'out_of_stock';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_UNPROCESSABLE_ENTITY;
    }
}
