<?php

declare(strict_types=1);

namespace App\Exceptions;

use App\Services\FieldError;
use Symfony\Component\HttpFoundation\Response;

/**
 * A business rule refused a field's value after the request's own validation
 * passed: a product that is out of stock, for example. Rendered exactly like
 * a validation error, 422 validation_failed with one item per field.
 */
final class InvalidFieldException extends BaseException
{
    /** @var list<FieldError> */
    private readonly array $fieldErrorItems;

    public function __construct(FieldError ...$fieldErrorItems)
    {
        $this->fieldErrorItems = array_values($fieldErrorItems);

        parent::__construct(trans_choice('problem.invalid_field_count', count($this->fieldErrorItems)));
    }

    public function getErrorCode(): string
    {
        return 'validation_failed';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_UNPROCESSABLE_ENTITY;
    }

    public function getFieldErrorItems(): array
    {
        return $this->fieldErrorItems;
    }
}
