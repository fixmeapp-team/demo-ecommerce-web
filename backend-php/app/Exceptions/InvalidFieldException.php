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

    private ?string $problemTitle = null;

    public function __construct(FieldError ...$fieldErrorItems)
    {
        $this->fieldErrorItems = array_values($fieldErrorItems);

        parent::__construct(trans_choice('problem.invalid_field_count', count($this->fieldErrorItems)));
    }

    /**
     * Replaces the general title, "Some fields are invalid", for this case.
     */
    public function setProblemTitle(string $problemTitle): self
    {
        $this->problemTitle = $problemTitle;

        return $this;
    }

    public function getProblemTitle(): ?string
    {
        return $this->problemTitle;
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
