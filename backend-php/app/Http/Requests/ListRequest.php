<?php

declare(strict_types=1);

namespace App\Http\Requests;

use App\Exceptions\InvalidListQueryException;
use App\Services\FieldError;
use App\Services\FilterCondition;
use App\Services\IncludeParameter;
use App\Services\ListFilterField;
use App\Services\ListQuery;
use App\Services\SortExpression;
use App\Services\SortTerm;
use Illuminate\Contracts\Database\Query\Expression;
use LogicException;

/**
 * Parent of every list endpoint's request. It reads the contract's list
 * parameters (limit, cursor, sort, filter[...], q, include, include_total),
 * answers mistakes with 400 bad_request, and gives the controller a ListQuery
 * for CursorPaginator.
 *
 * A subclass declares what its list allows:
 *
 *     protected function getSortableFieldMap(): array
 *     {
 *         return ['price' => 'price', 'created_at' => 'created_at'];
 *     }
 *
 *     protected function getFilterFieldMap(): array
 *     {
 *         return ['price' => new ListFilterField('price', FilterValueType::IntegerValue)];
 *     }
 *
 * Sort columns are plain columns, or a SortExpression such as TranslatedText: the
 * cursor compares their stored values.
 */
abstract class ListRequest extends BaseRequest
{
    public const int DEFAULT_LIMIT = 20;

    public const int MAX_LIMIT = 100;

    public const int MAX_SEARCH_LENGTH = 100;

    /**
     * Query parameters every list understands. "q" and "include" are only
     * accepted when the list declares search columns or relations.
     */
    public const array LIST_PARAMETER_ITEMS = ['limit', 'cursor', 'sort', 'filter', 'q', 'include', 'include_total'];

    private ?ListQuery $listQuery = null;

    /** @var list<FieldError> */
    private array $fieldErrorItems = [];

    /**
     * The checked parameters. Available once the request is resolved.
     */
    public function getListQuery(): ListQuery
    {
        return $this->listQuery ?? throw new LogicException('The list request is not validated yet.');
    }

    /**
     * Wire sort field => database column. The id is always added as the last
     * key, so the order is stable even when values repeat.
     *
     * @return array<string, string|SortExpression>
     */
    protected function getSortableFieldMap(): array
    {
        return ['created_at' => 'created_at'];
    }

    /**
     * Fields in the "sort" format, such as "-created_at" or "price,-name".
     */
    protected function getDefaultSort(): string
    {
        return '-created_at';
    }

    /**
     * Wire filter field => how to filter it.
     *
     * @return array<string, ListFilterField>
     */
    protected function getFilterFieldMap(): array
    {
        return [];
    }

    /**
     * Wire include name => Eloquent relation.
     *
     * @return array<string, string>
     */
    protected function getIncludableRelationMap(): array
    {
        return [];
    }

    /**
     * Columns that "q" is matched against (contains, case-insensitive). None
     * means the list has no search.
     *
     * @return list<string|Expression>
     */
    protected function getSearchColumnItems(): array
    {
        return [];
    }

    /**
     * Other query parameters the subclass checks with its own rules().
     *
     * @return list<string>
     */
    protected function getExtraParameterItems(): array
    {
        return [];
    }

    /**
     * What else decides which rows there are, such as the market. A cursor works only with the same one.
     */
    protected function getScopeName(): ?string
    {
        return null;
    }

    /**
     * The primary key used as the last sort key.
     */
    protected function getIdColumn(): string
    {
        return 'id';
    }

    /**
     * Runs before every other check: text that is not UTF-8 can be neither
     * compared by the database nor repeated in a JSON error message.
     */
    protected function prepareForValidation(): void
    {
        $this->fieldErrorItems = [];

        foreach ($this->query() as $parameterName => $parameterValue) {
            if (! $this->isValidUtf8([$parameterName => $parameterValue])) {
                $this->addFieldError(mb_scrub((string) $parameterName, 'UTF-8'), 'invalid_value', 'problem.list_query.invalid_value');
            }
        }

        if ($this->fieldErrorItems !== []) {
            throw new InvalidListQueryException($this->fieldErrorItems);
        }
    }

    protected function passedValidation(): void
    {
        $this->fieldErrorItems = [];
        $this->checkParameterNames();

        $listQuery = new ListQuery(
            $this->readPageLimit(),
            $this->readCursorToken(),
            $this->readSortTermItems(),
            $this->readFilterConditionItems(),
            $this->readSearchText(),
            $this->getSearchColumnItems(),
            $this->readIncludeRelationItems(),
            $this->readIncludeTotal(),
            $this->getScopeName(),
        );

        if ($this->fieldErrorItems !== []) {
            throw new InvalidListQueryException($this->fieldErrorItems);
        }

        $this->listQuery = $listQuery;
    }

    /**
     * @param  array<array-key, mixed>  $inputMap
     */
    private function isValidUtf8(array $inputMap): bool
    {
        foreach ($inputMap as $inputName => $inputValue) {
            $isValueValid = is_array($inputValue)
                ? $this->isValidUtf8($inputValue)
                : ! is_string($inputValue) || mb_check_encoding($inputValue, 'UTF-8');

            if (! $isValueValid || ! mb_check_encoding((string) $inputName, 'UTF-8')) {
                return false;
            }
        }

        return true;
    }

    /**
     * Refuses parameters the list does not know, and known ones sent empty.
     */
    private function checkParameterNames(): void
    {
        $knownParameterItems = [...self::LIST_PARAMETER_ITEMS, ...$this->getExtraParameterItems()];

        if ($this->getSearchColumnItems() === []) {
            $knownParameterItems = array_diff($knownParameterItems, ['q']);
        }

        if ($this->getIncludableRelationMap() === []) {
            $knownParameterItems = array_diff($knownParameterItems, ['include']);
        }

        foreach ($this->query() as $parameterName => $parameterValue) {
            $parameterName = (string) $parameterName;

            if (! in_array($parameterName, $knownParameterItems, true)) {
                $this->addFieldError($parameterName, 'invalid_value', 'problem.list_query.unknown_parameter');

                continue;
            }

            // Laravel's ConvertEmptyStringsToNull has turned "" into null, which
            // the readers below cannot tell from a parameter that was not sent.
            if ($parameterValue === null && in_array($parameterName, self::LIST_PARAMETER_ITEMS, true)) {
                $this->addFieldError($parameterName, 'invalid_value', 'problem.list_query.invalid_value');
            }
        }
    }

    private function readPageLimit(): int
    {
        $limitText = $this->query('limit');

        if ($limitText === null) {
            return self::DEFAULT_LIMIT;
        }

        if (! is_string($limitText) || preg_match('/^\d{1,3}$/', $limitText) !== 1
            || (int) $limitText < 1 || (int) $limitText > self::MAX_LIMIT) {
            $this->addFieldError('limit', 'invalid_value', 'problem.list_query.limit_out_of_range', [
                'min' => 1,
                'max' => self::MAX_LIMIT,
            ]);

            return self::DEFAULT_LIMIT;
        }

        return (int) $limitText;
    }

    private function readCursorToken(): ?string
    {
        $cursorText = $this->query('cursor');

        if ($cursorText === null) {
            return null;
        }

        if (! is_string($cursorText) || $cursorText === '') {
            $this->addFieldError('cursor', 'invalid_value', 'problem.list_query.invalid_cursor_format');

            return null;
        }

        return $cursorText;
    }

    /**
     * @return list<SortTerm>
     */
    private function readSortTermItems(): array
    {
        $sortText = $this->query('sort', $this->getDefaultSort());

        if (! is_string($sortText) || $sortText === '') {
            $this->addFieldError('sort', 'invalid_value', 'problem.list_query.invalid_value');

            return [];
        }

        $sortableFieldMap = $this->getSortableFieldMap();
        $sortTermItems = [];
        $seenFieldMap = [];

        foreach (explode(',', $sortText) as $sortField) {
            $isDescending = str_starts_with($sortField, '-');
            $fieldName = $isDescending ? substr($sortField, 1) : $sortField;

            if (! isset($sortableFieldMap[$fieldName])) {
                $this->addFieldError('sort', 'not_sortable', 'problem.list_query.not_sortable', ['field' => $fieldName]);

                continue;
            }

            if (isset($seenFieldMap[$fieldName])) {
                $this->addFieldError('sort', 'invalid_value', 'problem.list_query.repeated_sort_field', ['field' => $fieldName]);

                continue;
            }

            $seenFieldMap[$fieldName] = true;
            $sortTermItems[] = SortTerm::makeForColumn($sortableFieldMap[$fieldName], $isDescending);
        }

        // The id breaks ties, in the direction of the last key: with UUID v7
        // ids, "-created_at" then goes newest first for equal times too.
        $isLastDescending = $sortTermItems !== [] && $sortTermItems[count($sortTermItems) - 1]->isDescending;
        $sortTermItems[] = new SortTerm($this->getIdColumn(), $isLastDescending);

        return $sortTermItems;
    }

    /**
     * @return list<FilterCondition>
     */
    private function readFilterConditionItems(): array
    {
        $filterInputMap = $this->query('filter', []);

        if (! is_array($filterInputMap)) {
            $this->addFieldError('filter', 'invalid_value', 'problem.list_query.invalid_value');

            return [];
        }

        $filterFieldMap = $this->getFilterFieldMap();
        $filterConditionItems = [];

        foreach ($filterInputMap as $fieldName => $filterInput) {
            $fieldName = (string) $fieldName;
            $fieldPath = "filter[{$fieldName}]";

            if (! isset($filterFieldMap[$fieldName])) {
                $this->addFieldError($fieldPath, 'not_filterable', 'problem.list_query.not_filterable', ['field' => $fieldName]);

                continue;
            }

            $filterField = $filterFieldMap[$fieldName];

            if (is_string($filterInput)) {
                $valueItems = $this->convertValueItems($filterField, explode(',', $filterInput), $fieldPath, $filterField->isNullable);

                if ($valueItems !== null) {
                    $filterConditionItems[] = new FilterCondition(
                        $filterField->columnName,
                        $filterField->filterOperator,
                        $valueItems,
                        $filterField->relationName,
                    );
                }

                continue;
            }

            if (! is_array($filterInput) || $filterInput === [] || ! $filterField->valueType->isOrdered()) {
                $this->addFieldError($fieldPath, 'invalid_value', 'problem.list_query.invalid_value', ['field' => $fieldPath]);

                continue;
            }

            foreach ($filterInput as $filterOperator => $operatorInput) {
                $operatorPath = "{$fieldPath}[{$filterOperator}]";

                if (! in_array($filterOperator, [FilterCondition::GTE_OPERATOR, FilterCondition::LTE_OPERATOR], true) || ! is_string($operatorInput)) {
                    $this->addFieldError($operatorPath, 'invalid_value', 'problem.list_query.invalid_value', ['field' => $operatorPath]);

                    continue;
                }

                $valueItems = $this->convertValueItems($filterField, [$operatorInput], $operatorPath);

                if ($valueItems !== null) {
                    $filterConditionItems[] = new FilterCondition($filterField->columnName, $filterOperator, $valueItems);
                }
            }
        }

        return $filterConditionItems;
    }

    /**
     * @param  list<string>  $wireValueItems
     * @return list<int|bool|string|null>|null Null when a value is invalid.
     */
    private function convertValueItems(ListFilterField $filterField, array $wireValueItems, string $fieldPath, bool $acceptsNull = false): ?array
    {
        $valueItems = [];

        // Compared as text: "007" and "7" are different values.
        foreach (array_unique($wireValueItems) as $wireValue) {
            if ($acceptsNull && $wireValue === 'null') {
                $valueItems[] = null;

                continue;
            }

            $convertedValue = $filterField->valueType->convertWireValue($wireValue, $filterField->enumValueItems);

            if ($convertedValue === null || ($filterField->minimumValue !== null && $convertedValue < $filterField->minimumValue)) {
                $this->addFieldError($fieldPath, 'invalid_value', 'problem.list_query.invalid_value', ['field' => $fieldPath]);

                return null;
            }

            $valueItems[] = $convertedValue;
        }

        return $valueItems;
    }

    private function readSearchText(): ?string
    {
        $searchText = $this->query('q');

        if ($searchText === null || $this->getSearchColumnItems() === []) {
            return null;
        }

        if (! is_string($searchText) || trim($searchText) === '' || mb_strlen($searchText) > self::MAX_SEARCH_LENGTH) {
            $this->addFieldError('q', 'invalid_value', 'problem.list_query.search_too_long', ['max' => self::MAX_SEARCH_LENGTH]);

            return null;
        }

        return trim($searchText);
    }

    /**
     * @return list<string>
     */
    private function readIncludeRelationItems(): array
    {
        $includableRelationMap = $this->getIncludableRelationMap();

        // Without relations, checkParameterNames() refuses the parameter itself.
        if ($includableRelationMap === []) {
            return [];
        }

        $includeParameter = IncludeParameter::parse($this->query('include'), $includableRelationMap);
        array_push($this->fieldErrorItems, ...$includeParameter->fieldErrorItems);

        return $includeParameter->relationItems;
    }

    private function readIncludeTotal(): bool
    {
        $includeTotalText = $this->query('include_total');

        return match ($includeTotalText) {
            null, 'false', '0' => false,
            'true', '1' => true,
            default => $this->addFieldError('include_total', 'invalid_value', 'problem.list_query.invalid_value', ['field' => 'include_total']),
        };
    }

    /**
     * @param  array<string, int|string>  $replaceMap
     */
    private function addFieldError(string $fieldPath, string $errorCode, string $messageKey, array $replaceMap = []): false
    {
        $this->fieldErrorItems[] = new FieldError(
            $fieldPath,
            $errorCode,
            (string) __($messageKey, ['field' => $fieldPath, ...$replaceMap]),
        );

        return false;
    }
}
