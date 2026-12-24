<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Exceptions\InvalidListQueryException;
use App\Services\FieldError;
use App\Services\IncludeParameter;
use LogicException;

/**
 * Parent of the requests of detail endpoints that accept "include", such as
 * GET /v1/products/{product_id}?include=category. Any other query parameter,
 * or an unknown relation, is 400 bad_request, like on lists.
 */
abstract class DetailRequest extends BaseRequest
{
    /** @var list<string>|null */
    private ?array $includeRelationItems = null;

    /**
     * The Eloquent relations to load. Available once the request is resolved.
     *
     * @return list<string>
     */
    public function getIncludeRelationItems(): array
    {
        return $this->includeRelationItems ?? throw new LogicException('The detail request is not validated yet.');
    }

    /**
     * Wire include name => Eloquent relation.
     *
     * @return array<string, string>
     */
    abstract protected function getIncludableRelationMap(): array;

    protected function passedValidation(): void
    {
        $fieldErrorItems = [];

        foreach (array_keys($this->query()) as $parameterName) {
            if ($parameterName !== 'include') {
                $parameterName = mb_scrub((string) $parameterName, 'UTF-8');
                $fieldErrorItems[] = new FieldError(
                    $parameterName,
                    'invalid_value',
                    (string) __('problem.list_query.unknown_parameter', ['field' => $parameterName]),
                );
            }
        }

        // "?include=" arrives as null (ConvertEmptyStringsToNull); it was sent, but empty.
        $includeInput = array_key_exists('include', $this->query()) ? ($this->query('include') ?? '') : null;
        $includeParameter = IncludeParameter::parse(
            is_string($includeInput) ? mb_scrub($includeInput, 'UTF-8') : $includeInput,
            $this->getIncludableRelationMap(),
        );
        $fieldErrorItems = [...$fieldErrorItems, ...$includeParameter->fieldErrorItems];

        if ($fieldErrorItems !== []) {
            throw new InvalidListQueryException($fieldErrorItems);
        }

        $this->includeRelationItems = $includeParameter->relationItems;
    }
}
