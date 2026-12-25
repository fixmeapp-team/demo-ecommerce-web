<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LanguageCode;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Fetches one page of a list with keyset ("cursor") pagination: the next page
 * starts after the sort values of the previous page's last row, so pages stay
 * fast and do not skip or repeat rows when rows are added in between.
 *
 *     $listQuery = $listProductRequest->getListQuery();
 *
 *     return $cursorPaginator->paginate(ProductItem::query(), $listQuery)
 *         ->makeJsonResponse(ProductResource::class, $request);
 */
final class CursorPaginator
{
    public function __construct(private readonly CursorTokenCodec $cursorTokenCodec) {}

    /**
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $queryBuilder  Already limited to what the caller may see.
     * @return CursorPage<TModel>
     */
    public function paginate(Builder $queryBuilder, ListQuery $listQuery): CursorPage
    {
        $this->applyFilterConditions($queryBuilder, $listQuery);
        $this->applySearchText($queryBuilder, $listQuery);

        $totalCount = $listQuery->includeTotal ? (clone $queryBuilder)->count() : null;
        $querySignature = $listQuery->makeSignature();

        if ($listQuery->cursorToken !== null) {
            $afterValueItems = $this->cursorTokenCodec->decode(
                $listQuery->cursorToken,
                $querySignature,
                count($listQuery->sortTermItems),
            );
            $this->applyKeysetCondition($queryBuilder, $listQuery->sortTermItems, $afterValueItems);
        }

        $this->selectTranslatedSortValues($queryBuilder, $listQuery->sortTermItems);

        foreach ($listQuery->sortTermItems as $sortTerm) {
            $queryBuilder->orderBy($sortTerm->getSqlColumn(), $sortTerm->getDirection());
        }

        if ($listQuery->includeRelationItems !== []) {
            $queryBuilder->with($listQuery->includeRelationItems);
        }

        // One row more than the page tells whether a next page exists.
        $modelItems = $queryBuilder->limit($listQuery->pageLimit + 1)->get();
        $hasMore = $modelItems->count() > $listQuery->pageLimit;

        if ($hasMore) {
            $modelItems = $modelItems->slice(0, $listQuery->pageLimit)->values();
        }

        $lastModel = $modelItems->last();
        $nextCursor = $hasMore && $lastModel !== null
            ? $this->cursorTokenCodec->encode($this->readSortValueItems($lastModel, $listQuery->sortTermItems), $querySignature)
            : null;

        return new CursorPage($modelItems, $nextCursor, $hasMore, $totalCount);
    }

    /**
     * Adds sort values that are not columns to the select, so that the next
     * cursor can be read from the last row.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $queryBuilder
     * @param  list<SortTerm>  $sortTermItems
     */
    private function selectTranslatedSortValues(Builder $queryBuilder, array $sortTermItems): void
    {
        $queryGrammar = $queryBuilder->getQuery()->getGrammar();

        foreach ($sortTermItems as $sortTerm) {
            if ($sortTerm->translatedText === null) {
                continue;
            }

            if ($queryBuilder->getQuery()->columns === null) {
                $queryBuilder->select($queryBuilder->getModel()->getTable().'.*');
            }

            $queryBuilder->selectRaw($sortTerm->translatedText->getValue($queryGrammar).' as '.$queryGrammar->wrap($sortTerm->columnName));
        }
    }

    /**
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $queryBuilder
     */
    private function applyFilterConditions(Builder $queryBuilder, ListQuery $listQuery): void
    {
        foreach ($listQuery->filterConditionItems as $filterCondition) {
            match ($filterCondition->filterOperator) {
                FilterCondition::GTE_OPERATOR => $queryBuilder->where($filterCondition->columnName, '>=', $filterCondition->valueItems[0]),
                FilterCondition::LTE_OPERATOR => $queryBuilder->where($filterCondition->columnName, '<=', $filterCondition->valueItems[0]),
                FilterCondition::PRESENT_OPERATOR => $this->applyPresenceCondition($queryBuilder, $filterCondition),
                FilterCondition::MISSING_TEXT_OPERATOR => $queryBuilder->where(function (Builder $textBuilder) use ($filterCondition): void {
                    foreach ($filterCondition->valueItems as $languageValue) {
                        $textBuilder->orWhereNull(TranslatedText::forLanguage($filterCondition->columnName, LanguageCode::from((string) $languageValue)));
                    }
                }),
                default => $this->applyValueCondition($queryBuilder, $filterCondition),
            };
        }
    }

    /**
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $queryBuilder
     */
    private function applyPresenceCondition(Builder $queryBuilder, FilterCondition $filterCondition): void
    {
        // With both values, every row matches.
        if (count($filterCondition->valueItems) === 1) {
            $queryBuilder->whereNull($filterCondition->columnName, not: $filterCondition->valueItems[0] === true);
        }
    }

    /**
     * Rows whose column is any of the values. SQL's IN never matches NULL, so a
     * null value ("filter[parent_id]=null") needs its own condition.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $queryBuilder
     */
    private function applyValueCondition(Builder $queryBuilder, FilterCondition $filterCondition): void
    {
        if ($filterCondition->relationName !== null) {
            $queryBuilder->whereHas(
                $filterCondition->relationName,
                fn (Builder $relationBuilder) => $relationBuilder->whereIn($filterCondition->columnName, $filterCondition->valueItems),
            );

            return;
        }

        $columnName = $filterCondition->columnName;
        $presentValueItems = array_values(array_filter(
            $filterCondition->valueItems,
            fn (int|bool|string|null $filterValue): bool => $filterValue !== null,
        ));

        if ($presentValueItems === $filterCondition->valueItems) {
            $queryBuilder->whereIn($columnName, $presentValueItems);

            return;
        }

        $queryBuilder->where(function (Builder $valueBuilder) use ($columnName, $presentValueItems): void {
            $valueBuilder->whereNull($columnName);

            if ($presentValueItems !== []) {
                $valueBuilder->orWhereIn($columnName, $presentValueItems);
            }
        });
    }

    /**
     * "q" matches rows where any search column contains it. The database
     * collation (utf8mb4_unicode_ci) makes the match case- and accent-insensitive.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $queryBuilder
     */
    private function applySearchText(Builder $queryBuilder, ListQuery $listQuery): void
    {
        if ($listQuery->searchText === null || $listQuery->searchColumnItems === []) {
            return;
        }

        $likePattern = '%'.addcslashes($listQuery->searchText, '%_\\').'%';
        $queryGrammar = $queryBuilder->getQuery()->getGrammar();

        $queryBuilder->where(function (Builder $searchBuilder) use ($listQuery, $likePattern, $queryGrammar): void {
            foreach ($listQuery->searchColumnItems as $searchColumn) {
                $searchBuilder->orWhereRaw($queryGrammar->wrap($searchColumn).' like ? escape ?', [$likePattern, '\\']);
            }
        });
    }

    /**
     * Rows after the cursor row: for keys (a, b, id) that is
     * a > A or (a = A and b > B) or (a = A and b = B and id > ID),
     * with < instead of > for descending keys. A null key follows the database's
     * own order (see applyAfterCondition), as created_at is nullable.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $queryBuilder
     * @param  list<SortTerm>  $sortTermItems
     * @param  list<int|float|string|null>  $afterValueItems
     */
    private function applyKeysetCondition(Builder $queryBuilder, array $sortTermItems, array $afterValueItems): void
    {
        $queryBuilder->where(function (Builder $keysetBuilder) use ($sortTermItems, $afterValueItems): void {
            foreach ($sortTermItems as $termPosition => $sortTerm) {
                $keysetBuilder->orWhere(function (Builder $branchBuilder) use ($sortTermItems, $afterValueItems, $termPosition, $sortTerm): void {
                    for ($equalPosition = 0; $equalPosition < $termPosition; $equalPosition++) {
                        $branchBuilder->where($sortTermItems[$equalPosition]->getSqlColumn(), '=', $afterValueItems[$equalPosition]);
                    }

                    $this->applyAfterCondition($branchBuilder, $sortTerm, $afterValueItems[$termPosition]);
                });
            }
        });
    }

    /**
     * Rows after one key's value. MySQL and SQLite sort NULL as the lowest
     * value: first when ascending, last when descending.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $branchBuilder
     */
    private function applyAfterCondition(Builder $branchBuilder, SortTerm $sortTerm, int|float|string|null $afterValue): void
    {
        $columnName = $sortTerm->getSqlColumn();

        if ($afterValue === null) {
            // Ascending: every value comes after NULL. Descending: nothing does.
            $sortTerm->isDescending
                ? $branchBuilder->whereRaw('1 = 0')
                : $branchBuilder->whereNotNull($columnName);

            return;
        }

        if (! $sortTerm->isDescending) {
            $branchBuilder->where($columnName, '>', $afterValue);

            return;
        }

        $branchBuilder->where(function (Builder $lowerBuilder) use ($columnName, $afterValue): void {
            $lowerBuilder->where($columnName, '<', $afterValue)->orWhereNull($columnName);
        });
    }

    /**
     * The row's stored values (not cast: a timestamp stays the database text),
     * so the next query compares like with like.
     *
     * @param  list<SortTerm>  $sortTermItems
     * @return list<int|float|string|null>
     */
    private function readSortValueItems(Model $lastModel, array $sortTermItems): array
    {
        return array_map(
            function (SortTerm $sortTerm) use ($lastModel): int|float|string|null {
                $storedValue = $lastModel->getRawOriginal($sortTerm->columnName);

                return is_scalar($storedValue) && ! is_bool($storedValue) ? $storedValue : null;
            },
            $sortTermItems,
        );
    }
}
