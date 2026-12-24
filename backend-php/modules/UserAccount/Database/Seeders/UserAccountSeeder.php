<?php

declare(strict_types=1);

namespace Modules\UserAccount\Database\Seeders;

use App\Services\DemoFixture;
use Illuminate\Database\Seeder;
use Illuminate\Support\Arr;
use Modules\UserAccount\Models\AccountRole;
use Modules\UserAccount\Models\UserAccount;

/**
 * The demo admin and customers. Their passwords are public (README.md).
 */
final class UserAccountSeeder extends Seeder
{
    public function run(DemoFixture $demoFixture): void
    {
        foreach ($demoFixture->getRows('accounts') as $accountRow) {
            $savedAccount = $demoFixture->saveModel(UserAccount::class, Arr::except($accountRow, 'roles'));
            $savedAccount->accountRoles()->sync(AccountRole::query()->whereIn('code', $accountRow['roles'])->pluck('id'));
        }
    }
}
