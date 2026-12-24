<?php

declare(strict_types=1);

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

/**
 * Parent of every form request. Requests only validate input: who may do
 * what is checked by Policies in the controllers, so authorize() allows all.
 * Validation errors are rendered as problem details by ProblemDetailRenderer.
 */
abstract class BaseRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * MySQL finds an id whatever its case, but ids are stored in lowercase
     * (contracts/database.md, rule 4) and compared exactly in PHP.
     */
    protected function prepareForValidation(): void
    {
        foreach ($this->all() as $fieldName => $fieldValue) {
            if (str_ends_with((string) $fieldName, '_id') && Str::isUuid($fieldValue)) {
                $this->merge([$fieldName => strtolower($fieldValue)]);
            }
        }
    }
}
