<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use App\Models\BaseModel;
use Illuminate\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Access\Authorizable as AuthorizableContract;
use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\Access\Authorizable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;
use Laravel\Sanctum\PersonalAccessToken;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Enums\RoleCode;

/**
 * A customer or an admin: the auth model (config/auth.php), stored in the
 * contract's "users" table.
 *
 * @property string $id
 * @property string $name
 * @property string $email Always lowercase.
 * @property string $password A bcrypt hash.
 * @property RoleCode $role
 * @property string|null $phone
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[UseFactory(UserAccountFactory::class)]
final class UserAccount extends BaseModel implements AuthenticatableContract, AuthorizableContract
{
    use Authenticatable;
    use Authorizable;

    /** @use HasApiTokens<PersonalAccessToken> */
    use HasApiTokens;

    /** @use HasFactory<UserAccountFactory> */
    use HasFactory;

    /**
     * Stored in polymorphic columns instead of the class name, so that the
     * other backends can read them (contracts/database.md, rule 4).
     */
    public const string MORPH_ALIAS = 'user';

    /** bcrypt ignores the rest of a longer password. */
    public const int MAX_PASSWORD_BYTES = 72;

    protected $table = 'users';

    protected $fillable = ['name', 'email', 'password', 'role', 'phone'];

    protected $hidden = ['password', 'remember_token'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => RoleCode::class,
        ];
    }
}
