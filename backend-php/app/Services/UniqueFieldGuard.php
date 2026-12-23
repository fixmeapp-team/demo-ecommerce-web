<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\InvalidFieldException;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;

/**
 * Two requests may both pass the "unique" validation rule and then save the
 * same value. The database refuses the second one; this answers it like the
 * rule would, with already_taken, instead of a 500.
 */
final class UniqueFieldGuard
{
    /**
     * @template TResult
     *
     * @param  Closure(): TResult  $saveCallback
     * @return TResult
     */
    public static function run(string $fieldPath, Closure $saveCallback): mixed
    {
        try {
            return $saveCallback();
        } catch (UniqueConstraintViolationException) {
            throw new InvalidFieldException(new FieldError(
                $fieldPath,
                'already_taken',
                (string) __('validation.unique', ['attribute' => $fieldPath]),
            ));
        }
    }
}
