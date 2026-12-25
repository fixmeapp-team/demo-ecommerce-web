<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Requests;

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Services\FilterCondition;
use App\Services\ListFilterField;
use Illuminate\Support\Facades\DB;
use Modules\UserAccount\Enums\RoleCode;

/**
 * GET /v1/admin/users.
 */
final class ListAdminUserRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return ['created_at' => 'created_at', 'first_name' => 'first_name', 'last_name' => 'last_name'];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'role' => new ListFilterField('roles.code', FilterValueType::EnumValue, array_column(RoleCode::cases(), 'value'), relationName: 'accountRoles'),
            'is_blocked' => new ListFilterField('blocked_at', FilterValueType::BooleanValue, filterOperator: FilterCondition::PRESENT_OPERATOR),
            'created_at' => new ListFilterField('created_at', FilterValueType::TimestampValue),
        ];
    }

    /**
     * A full name is typed as in Vietnamese ("Nguyễn Văn An") or as in English ("An Nguyễn"),
     * and with or without accents. The database ignores accents, but takes "đ" for another
     * letter than "d".
     */
    protected function getSearchColumnItems(): array
    {
        $fullNameItems = ["concat_ws(' ', last_name, middle_name, first_name)", "concat_ws(' ', first_name, middle_name, last_name)"];

        return ['email', 'username', 'phone', ...array_map(DB::raw(...), [
            ...$fullNameItems,
            ...array_map(fn (string $fullName): string => "replace(replace({$fullName}, 'đ', 'd'), 'Đ', 'd')", $fullNameItems),
        ])];
    }
}
