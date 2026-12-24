<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use App\Models\BaseModel;
use Illuminate\Support\Carbon;

/**
 * A role that accounts can have, any number each: the contract's "roles" table.
 *
 * @property string $id
 * @property string $code A RoleCode value, or a role this backend does not use yet.
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
final class AccountRole extends BaseModel
{
    protected $table = 'roles';

    protected $fillable = ['code'];
}
