<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Fails with "not_supported" for a value outside a short list that may grow
 * later, such as currencies and payment methods.
 */
final readonly class NotSupported implements ValidationRule
{
    /**
     * @param  list<string>  $supportedValueItems
     */
    public function __construct(private array $supportedValueItems) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! in_array($value, $this->supportedValueItems, true)) {
            $fail('problem.field_errors.not_supported')->translate(['values' => implode(', ', $this->supportedValueItems)]);
        }
    }
}
