<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Fails with "already_taken" for a value that another row of the same request
 * has. For values in the database, use Laravel's "unique".
 */
final readonly class AlreadyTaken implements ValidationRule
{
    /**
     * @param  list<mixed>  $takenValueItems
     */
    public function __construct(private array $takenValueItems) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (in_array($value, $this->takenValueItems, true)) {
            $fail('problem.field_errors.already_taken')->translate();
        }
    }
}
