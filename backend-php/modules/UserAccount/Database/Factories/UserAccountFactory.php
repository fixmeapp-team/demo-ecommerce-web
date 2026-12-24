<?php

declare(strict_types=1);

namespace Modules\UserAccount\Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\UserAccount;

/**
 * @extends Factory<UserAccount>
 */
final class UserAccountFactory extends Factory
{
    public const string DEFAULT_PASSWORD = 'correct-horse-battery';

    protected $model = UserAccount::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'username' => null,
            'first_name' => fake()->firstName(),
            'middle_name' => null,
            'last_name' => fake()->lastName(),
            'email' => fake()->unique()->safeEmail(),
            'password' => self::DEFAULT_PASSWORD,
            'phone' => null,
            'phone_country_code' => null,
        ];
    }

    public function configure(): self
    {
        return $this->withRoles(RoleCode::Customer);
    }

    public function asAdmin(): self
    {
        return $this->withRoles(RoleCode::Admin);
    }

    /**
     * These roles, instead of only "customer".
     */
    public function withRoles(RoleCode ...$roleCodeItems): self
    {
        return $this->afterCreating(function (UserAccount $userAccount) use ($roleCodeItems): void {
            $userAccount->accountRoles()->detach();

            foreach ($roleCodeItems as $roleCode) {
                $userAccount->assignRole($roleCode);
            }
        });
    }
}
