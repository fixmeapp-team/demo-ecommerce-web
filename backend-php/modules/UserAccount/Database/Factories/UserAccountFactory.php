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
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => self::DEFAULT_PASSWORD,
            'role' => RoleCode::Customer,
            'phone' => null,
        ];
    }

    public function asAdmin(): self
    {
        return $this->state(['role' => RoleCode::Admin]);
    }
}
