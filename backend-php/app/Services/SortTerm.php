<?php

declare(strict_types=1);

namespace App\Services;

/**
 * One key of a list's order: "-price" is the column "price", descending.
 */
final readonly class SortTerm
{
    /**
     * @param  string  $columnName  The row attribute that holds the sort value.
     * @param  TranslatedText|null  $translatedText  How to compute it, when it is not a column of its own.
     */
    public function __construct(
        public string $columnName,
        public bool $isDescending,
        public ?TranslatedText $translatedText = null,
    ) {}

    public static function makeForColumn(string|TranslatedText $sortColumn, bool $isDescending): self
    {
        return $sortColumn instanceof TranslatedText
            ? new self($sortColumn->getAliasName(), $isDescending, $sortColumn)
            : new self($sortColumn, $isDescending);
    }

    public function getDirection(): string
    {
        return $this->isDescending ? 'desc' : 'asc';
    }

    /**
     * What to order by and compare with. SQL does not allow a select alias in
     * WHERE, so a computed value is repeated in full.
     */
    public function getSqlColumn(): string|TranslatedText
    {
        return $this->translatedText ?? $this->columnName;
    }
}
