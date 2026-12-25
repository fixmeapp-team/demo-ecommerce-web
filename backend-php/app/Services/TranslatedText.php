<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LanguageCode;
use Illuminate\Contracts\Database\Query\Expression;
use Illuminate\Database\Grammar;
use Illuminate\Database\Query\Grammars\MySqlGrammar;

/**
 * SQL for the text inside a multi-language JSON column ({"vi": "...", "en": "..."}),
 * so that lists can sort by it and search it like a plain column.
 *
 * MySQL compares text taken out of JSON byte by byte ("a" after "Z", "é" not
 * found by "e"). The explicit collation makes it behave like every other text
 * column of the shared database (contracts/database.md, rule 8).
 */
final readonly class TranslatedText implements Expression
{
    /**
     * @param  list<LanguageCode>  $languageItems  The first of these that has text is used.
     */
    private function __construct(
        public string $columnName,
        public array $languageItems,
    ) {}

    /**
     * What a reader sees: the request language, or the default language when
     * the text is not translated, or else any language it has.
     */
    public static function forRequestLanguage(string $columnName): self
    {
        $requestLanguage = LanguageCode::tryFrom(app()->getLocale()) ?? LanguageCode::getDefault();

        return new self($columnName, array_values(array_unique([$requestLanguage, LanguageCode::getDefault(), ...LanguageCode::cases()], SORT_REGULAR)));
    }

    public static function forLanguage(string $columnName, LanguageCode $languageCode): self
    {
        return new self($columnName, [$languageCode]);
    }

    /**
     * One expression per supported language, to search them all.
     *
     * @return list<self>
     */
    public static function forEveryLanguage(string $columnName): array
    {
        return array_map(
            fn (LanguageCode $languageCode): self => self::forLanguage($columnName, $languageCode),
            LanguageCode::cases(),
        );
    }

    /**
     * Names the selected sort value. It includes the language, so a cursor made
     * for one language is refused with another, whose order is different.
     */
    public function getAliasName(): string
    {
        return "sort_{$this->columnName}_{$this->languageItems[0]->value}";
    }

    public function getValue(Grammar $grammar): string
    {
        $isMySql = $grammar instanceof MySqlGrammar;
        $wrappedColumn = $grammar->wrap($this->columnName);

        // Not the shorter "column->>'$.vi'": Laravel takes any "->" for its own
        // JSON syntax and would rewrite the expression.
        $textItems = array_map(
            function (LanguageCode $languageCode) use ($isMySql, $wrappedColumn): string {
                $jsonSql = "json_extract({$wrappedColumn}, '$.{$languageCode->value}')";

                return $isMySql ? "json_unquote({$jsonSql})" : $jsonSql;
            },
            $this->languageItems,
        );
        $textSql = count($textItems) === 1 ? $textItems[0] : 'coalesce('.implode(', ', $textItems).')';

        return $textSql.' collate '.($isMySql ? 'utf8mb4_unicode_ci' : 'nocase');
    }
}
