<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Fails with "too_long" when the text takes more bytes than allowed. Unlike
 * Laravel's "max", which counts characters: "ậ" is one character but 3 bytes.
 */
final readonly class TooLong implements ValidationRule
{
    public function __construct(private int $maxByteCount) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && strlen($value) > $this->maxByteCount) {
            $fail('problem.field_errors.too_long')->translate(['max' => $this->maxByteCount]);
        }
    }
}
