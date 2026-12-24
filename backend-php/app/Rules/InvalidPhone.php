<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Fails with "invalid_phone" unless the value is an E.164 phone number, such
 * as +84901234567 ("Phone" in contracts/openapi.yaml). Rules are named after
 * the error code they give.
 */
final class InvalidPhone implements ValidationRule
{
    public const string PHONE_PATTERN = '/^\+[1-9][0-9]{7,14}$/D';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || preg_match(self::PHONE_PATTERN, $value) !== 1) {
            $fail('problem.field_errors.invalid_phone')->translate();
        }
    }
}
