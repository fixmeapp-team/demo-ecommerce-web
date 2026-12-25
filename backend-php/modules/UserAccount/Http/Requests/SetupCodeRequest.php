<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;

/**
 * "TwoFactorSetupRequest" in contracts/openapi.yaml.
 */
final class SetupCodeRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ['setup_code' => ['bail', 'required', 'string', 'max:100']];
    }
}
