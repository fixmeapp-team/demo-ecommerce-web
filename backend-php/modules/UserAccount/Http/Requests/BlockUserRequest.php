<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Http\Requests\BaseRequest;

/**
 * "BlockUserRequest" in contracts/openapi.yaml.
 */
final class BlockUserRequest extends BaseRequest
{
    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return ['reason' => ['bail', 'required', 'string', 'max:500']];
    }
}
