<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\LanguageCode;
use App\Exceptions\InvalidFieldException;
use App\Models\ShopSetting;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Log;

/**
 * The language that admins set for the shop: for visitors whose language the
 * shop does not have, and the one that every name must have. Read at most once
 * per request, and only by requests that need it.
 */
final class DefaultLanguage
{
    private ?LanguageCode $currentLanguage = null;

    public function read(): LanguageCode
    {
        try {
            return $this->currentLanguage ??= ShopSetting::query()->sole()->default_language;
        } catch (QueryException $queryException) {
            // Even the answer that the database is down needs a language.
            Log::warning('The default language cannot be read.', ['reason' => $queryException->getMessage()]);

            return $this->currentLanguage = LanguageCode::Vietnamese;
        }
    }

    /**
     * Reads it again. It cannot change until the transaction ends. Call it first in the
     * transaction that saves a name: a name without the new default could slip in otherwise.
     */
    public function lock(): LanguageCode
    {
        return $this->currentLanguage = ShopSetting::query()->sharedLock()->sole()->default_language;
    }

    /** After a change of the setting. */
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
