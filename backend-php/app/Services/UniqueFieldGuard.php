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
     * @param  non-empty-list<string>  $fieldPathItems  Every field with a unique column. They are named like their column.
     * @param  Closure(): TResult  $saveCallback
     * @return TResult
     */
    public static function run(array $fieldPathItems, Closure $saveCallback): mixed
    {
        try {
            return $saveCallback();
        } catch (UniqueConstraintViolationException $thrownError) {
            $fieldPath = self::findFieldPath($fieldPathItems, $thrownError);

            throw new InvalidFieldException(new FieldError(
                $fieldPath,
                'already_taken',
                (string) __('validation.unique', ['attribute' => $fieldPath]),
            ));
        }
    }

    /**
     * MySQL reports the index, such as "users_username_unique"; SQLite the column.
     *
     * @param  non-empty-list<string>  $fieldPathItems
     */
    private static function findFieldPath(array $fieldPathItems, UniqueConstraintViolationException $thrownError): string
    {
        foreach ($fieldPathItems as $fieldPath) {
            if (in_array($fieldPath, $thrownError->columns, true) || str_ends_with((string) $thrownError->index, "_{$fieldPath}_unique")) {
                return $fieldPath;
            }
        }

        return $fieldPathItems[0];
    }
}
