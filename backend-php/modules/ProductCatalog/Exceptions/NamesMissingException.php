<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Exceptions;

use App\Enums\LanguageCode;
use App\Exceptions\BaseException;
use App\Services\FieldError;
use Symfony\Component\HttpFoundation\Response;

/**
 * A language cannot become the default while the shop shows names without it.
 */
final class NamesMissingException extends BaseException
{
    /**
     * @param  array<string, int>  $missingCountMap  "products" and "categories" => how many have no name in the language.
     */
    public function __construct(
        private readonly LanguageCode $newLanguage,
        private readonly array $missingCountMap,
    ) {
        parent::__construct((string) __('problem.names_missing.detail'));
    }

    public function getErrorCode(): string
    {
        return 'names_missing';
    }

    public function getHttpStatus(): int
    {
        return Response::HTTP_CONFLICT;
    }

    public function getFieldErrorItems(): array
    {
        $fieldErrorItems = [];

        foreach (array_filter($this->missingCountMap) as $listName => $missingCount) {
            $fieldErrorItems[] = new FieldError($listName, 'missing_name', trans_choice("problem.names_missing.{$listName}", $missingCount, [
                'language' => __("problem.language_names.{$this->newLanguage->value}"),
            ]));
        }

        return $fieldErrorItems;
    }
}
