<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

/**
 * One item of a problem's "errors" list ("FieldError" in the contract).
 */
final readonly class FieldError
{
    /**
     * @param  string  $fieldPath  Dot path to the field or query parameter, such as "shipping_address.city" or "sort".
     * @param  string  $errorCode  Stable code from the contract, such as "required".
     * @param  string  $errorMessage  Safe to show to users, in the request language.
     */
    public function __construct(
        public string $fieldPath,
        public string $errorCode,
        public string $errorMessage,
    ) {}

    /**
     * @return array{field: string, code: string, message: string}
     */
    public function toWireArray(): array
    {
        return [
            'field' => $this->fieldPath,
            'code' => $this->errorCode,
            'message' => $this->errorMessage,
        ];
    }
}
