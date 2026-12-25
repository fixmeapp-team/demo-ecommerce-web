<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LanguageCode;
use App\Exceptions\InvalidFieldException;
use App\Models\Market;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Log;

/**
 * The language of the default market: for visitors whose language the shop does
 * not have, and the one that the name of every category must have. Read at most once
 * per request, and only by requests that need it.
 */
final class DefaultLanguage
{
    private ?LanguageCode $currentLanguage = null;

    public function read(): LanguageCode
    {
        try {
            return $this->currentLanguage ??= Market::query()->where('is_default', true)->sole()->getLanguage();
        } catch (QueryException $queryException) {
            // Even the answer that the database is down needs a language.
            Log::warning('The default language cannot be read.', ['reason' => $queryException->getMessage()]);

            return $this->currentLanguage = LanguageCode::Vietnamese;
        }
    }

    /**
     * Reads it again. It cannot change until the transaction ends. Call it first in the
     * transaction that saves a name: a name without the new default could slip in otherwise.
     * All markets are locked, because another one may be the default after waiting.
     */
    public function lock(): LanguageCode
    {
        return $this->currentLanguage = Market::query()->orderBy('id')->sharedLock()->get()->where('is_default', true)->sole()->getLanguage();
    }

    /** After a change of the default market. */
    public function forget(): void
    {
        $this->currentLanguage = null;
    }

    /**
     * @param  array<string, string>  $textMap  By language code.
     *
     * @throws InvalidFieldException
     */
    public function requireText(string $fieldName, array $textMap): void
    {
        if (! isset($textMap[$this->read()->value])) {
            throw new InvalidFieldException(new FieldError(
                $fieldName, 'missing_default_language', (string) __('problem.field_errors.missing_default_language', ['attribute' => $fieldName]),
            ));
        }
    }
}
