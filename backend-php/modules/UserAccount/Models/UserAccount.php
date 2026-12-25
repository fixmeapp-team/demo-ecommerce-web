<?php

declare(strict_types=1);

namespace Modules\UserAccount\Models;

use App\Models\BaseModel;
use App\Models\RecordedModel;
use Illuminate\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Access\Authorizable as AuthorizableContract;
use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\Access\Authorizable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;
use Laravel\Sanctum\PersonalAccessToken;
use Modules\UserAccount\Database\Factories\UserAccountFactory;
use Modules\UserAccount\Enums\RoleCode;

/**
 * A person who can sign in, with any number of roles: the auth model (config/auth.php), stored in the
 * contract's "users" table.
 *
 * @property string $id
 * @property string|null $username Always lowercase.
 * @property string $first_name
 * @property string|null $middle_name
 * @property string $last_name
 * @property string $email Always lowercase.
 * @property string $password A bcrypt hash.
 * @property string|null $phone E.164.
 * @property string|null $phone_country_code ISO 3166-1 alpha-2, set when phone is.
 * @property Carbon|null $blocked_at Set while an admin keeps the account out.
 * @property string|null $blocked_reason
 * @property-read Collection<int, AccountRole> $accountRoles
 * @property-read TwoFactorSecret|null $twoFactorSecret
 * @property-read AdminSetupCode|null $setupCode
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[UseFactory(UserAccountFactory::class)]
final class UserAccount extends BaseModel implements AuthenticatableContract, AuthorizableContract, RecordedModel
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

    /** Without "@", so a username never looks like an email. */
    public const string USERNAME_PATTERN = '/^[a-z0-9][a-z0-9._-]*$/D';

    public const string COUNTRY_CODE_PATTERN = '/^[A-Z]{2}$/D';

    /** Not a column: LoadOrderCounts sets it. */
    public int $orderCount = 0;

    protected $table = 'users';

    protected $fillable = ['username', 'first_name', 'middle_name', 'last_name', 'email', 'password', 'phone', 'phone_country_code'];

    protected $hidden = ['password', 'remember_token'];

    /**
     * The account with this username or email, whatever its case.
     */
    public static function findByLogin(string $loginText): ?self
    {
        $loginText = mb_strtolower($loginText);
        $columnName = str_contains($loginText, '@') ? 'email' : 'username';
        $userAccount = self::query()->where($columnName, $loginText)->first();

        // MySQL ignores accents, so "ádmin@" finds "admin@". Only the exact text counts.
        return $userAccount?->getAttribute($columnName) === $loginText ? $userAccount : null;
    }

    /**
     * @return BelongsToMany<AccountRole, $this>
     */
    public function accountRoles(): BelongsToMany
    {
        return $this->belongsToMany(AccountRole::class, 'user_roles', 'user_id', 'role_id')->orderBy('code');
    }

    /**
     * @return HasOne<TwoFactorSecret, $this>
     */
    public function twoFactorSecret(): HasOne
    {
        return $this->hasOne(TwoFactorSecret::class, 'user_id');
    }

    /**
     * @return HasMany<RecoveryCode, $this>
     */
    public function recoveryCodes(): HasMany
    {
        return $this->hasMany(RecoveryCode::class, 'user_id');
    }

    /**
     * @return HasOne<AdminSetupCode, $this>
     */
    public function setupCode(): HasOne
    {
        return $this->hasOne(AdminSetupCode::class, 'user_id');
    }

    /**
     * Whether an authenticator app is set up. One that somebody has only started to set up does not count.
     */
    public function hasSecondStep(): bool
    {
        return $this->twoFactorSecret?->confirmed_at !== null;
    }

    public function isBlocked(): bool
    {
        return $this->blocked_at !== null;
    }

    public function hasRole(RoleCode $roleCode): bool
    {
        return $this->accountRoles->contains('code', $roleCode->value);
    }

    /**
     * Adds a role and keeps the others.
     */
    public function assignRole(RoleCode $roleCode): void
    {
        $this->accountRoles()->syncWithoutDetaching(AccountRole::query()->where('code', $roleCode->value)->sole());
        $this->unsetRelation('accountRoles');
    }

    public function getRecordedType(): string
    {
        return 'user';
    }

    public function getRecordedLabel(): string
    {
        return $this->email;
    }

    public function getRecordedValues(): array
    {
        return [
            ...$this->only(['username', 'first_name', 'middle_name', 'last_name', 'email', 'phone', 'phone_country_code']),
            'roles' => $this->accountRoles->pluck('code')->all(),
            'is_blocked' => $this->isBlocked(),
            'blocked_reason' => $this->blocked_reason,
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'blocked_at' => 'datetime',
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
