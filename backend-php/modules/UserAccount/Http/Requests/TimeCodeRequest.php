<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;

/**
 * "TwoFactorCodeRequest" in contracts/openapi.yaml.
 */
final class TimeCodeRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ['code' => ['bail', 'required', 'string', 'regex:/^[0-9]{6}$/D']];
    }
}
