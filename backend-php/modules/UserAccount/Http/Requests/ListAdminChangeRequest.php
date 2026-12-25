<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Services\ListFilterField;

/**
 * GET /v1/admin/changes.
 */
final class ListAdminChangeRequest extends ListRequest
{
    protected function getFilterFieldMap(): array
    {
        return [
            'admin_id' => new ListFilterField('admin_id', FilterValueType::UuidValue),
            'action' => new ListFilterField('action', FilterValueType::TextValue),
            'target_type' => new ListFilterField('target_type', FilterValueType::TextValue),
            'target_id' => new ListFilterField('target_id', FilterValueType::UuidValue),
            'created_at' => new ListFilterField('created_at', FilterValueType::TimestampValue),
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return ['target_label'];
    }
}
