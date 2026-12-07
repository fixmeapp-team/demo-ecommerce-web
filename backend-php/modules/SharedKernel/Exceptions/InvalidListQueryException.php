<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Exceptions;

use Modules\SharedKernel\Services\FieldError;
use Symfony\Component\HttpFoundation\Response;

/**
 * A list's query parameters are wrong: an unknown sort or filter field, a
 * limit outside 1–100 and so on. The contract answers 400 bad_request (not
 * 422: the query string is not a form) with one field error per problem.
 */
final class InvalidListQueryException extends BaseException
{
    /**
     * @param  list<FieldError>  $fieldErrorItems
     */
    public function __construct(private readonly array $fieldErrorItems)
    {
        parent::__construct();
    }

    public function getErrorCode(): string
    {
        return 'bad_request';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_BAD_REQUEST;
    }

    public function getFieldErrorItems(): array
    {
        return $this->fieldErrorItems;
    }

    public function getProblemTitle(): string
    {
        return (string) __('problem.titles.invalid_query');
    }
}
