<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;

/**
 * "RecoveryCodeRequest" in contracts/openapi.yaml.
 */
final class RecoveryCodeRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ['recovery_code' => ['bail', 'required', 'string', 'max:100']];
    }
}
