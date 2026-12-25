<?php

declare(strict_types=1);

namespace Modules\UserAccount\Enums;

/**
 * "Role" in contracts/openapi.yaml: the rows of "roles" that this backend
 * knows. Customers sign up; admins get their role from another admin.
 */
enum RoleCode: string
{
    case Customer = 'customer';
    case Admin = 'admin';
}
