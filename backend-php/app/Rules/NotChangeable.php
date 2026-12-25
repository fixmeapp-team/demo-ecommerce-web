<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Refuses a field that exists but never changes, instead of ignoring it silently.
 */
final readonly class NotChangeable implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $fail('problem.field_errors.not_changeable')->translate();
    }
}
