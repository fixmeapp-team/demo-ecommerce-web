<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;
use App\Rules\InvalidPhone;
use Illuminate\Validation\Rules\Unique;
use Modules\UserAccount\Models\UserAccount;

/**
 * What signing up and changing the profile have in common.
 */
abstract class BaseProfileRequest extends BaseRequest
{
    /**
     * The validated fields to save. A phone number and its country are one
     * value in two fields: removing either removes both.
     *
     * @return array<string, mixed>
     */
    public function getAttributeMap(): array
    {
        $attributeMap = $this->validated();

        if (array_key_exists('phone', $attributeMap) || array_key_exists('phone_country_code', $attributeMap)) {
            $attributeMap['phone'] ??= null;
            $attributeMap['phone_country_code'] ??= null;
        }

        return $attributeMap;
    }

    /**
     * @return array<string, list<mixed>>
     */
    protected function getOptionalFieldRules(Unique $uniqueUsername): array
    {
        return [
            'username' => ['bail', 'nullable', 'string', 'max:255', 'regex:'.UserAccount::USERNAME_PATTERN, $uniqueUsername],
            'middle_name' => ['bail', 'nullable', 'string', 'max:255'],
            'phone' => ['bail', 'required_with:phone_country_code', 'nullable', 'string', new InvalidPhone],
            'phone_country_code' => ['bail', 'required_with:phone', 'nullable', 'string', 'regex:'.UserAccount::COUNTRY_CODE_PATTERN],
        ];
    }

    protected function prepareForValidation(): void
    {
        parent::prepareForValidation();

        foreach (['email', 'username'] as $fieldName) {
            $fieldValue = $this->input($fieldName);

            if (is_string($fieldValue)) {
                $this->merge([$fieldName => mb_strtolower($fieldValue)]);
            }
        }
    }
}
