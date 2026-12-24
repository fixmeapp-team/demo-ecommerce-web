<?php

declare(strict_types=1);

namespace App\Services;

/**
 * The "include" query parameter, such as "customer,items": the relations to
 * load, and one field error per mistake.
 */
final readonly class IncludeParameter
{
    /**
     * @param  list<string>  $relationItems
     * @param  list<FieldError>  $fieldErrorItems
     */
    private function __construct(
        public array $relationItems,
        public array $fieldErrorItems,
    ) {}

    /**
     * @param  mixed  $includeInput  The parameter as sent, or null when it was not.
     * @param  array<string, string>  $includableRelationMap  Wire name => Eloquent relation.
     */
    public static function parse(mixed $includeInput, array $includableRelationMap): self
    {
        if ($includeInput === null) {
            return new self([], []);
        }

        if (! is_string($includeInput) || $includeInput === '') {
            return new self([], [self::makeFieldError('invalid_value', 'include')]);
        }

        $relationItems = [];
        $fieldErrorItems = [];

        foreach (array_unique(explode(',', $includeInput)) as $includeName) {
            if (isset($includableRelationMap[$includeName])) {
                $relationItems[] = $includableRelationMap[$includeName];
            } else {
                $fieldErrorItems[] = self::makeFieldError('not_includable', $includeName);
            }
        }

        return new self($relationItems, $fieldErrorItems);
    }

    private static function makeFieldError(string $errorCode, string $fieldName): FieldError
    {
        return new FieldError('include', $errorCode, (string) __("problem.list_query.{$errorCode}", ['field' => $fieldName]));
    }
}
