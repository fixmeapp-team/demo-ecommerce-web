<?php

declare(strict_types=1);

namespace Modules\UserAccount\Database\Seeders;

use App\Services\DemoFixture;
use Illuminate\Database\Seeder;
use Modules\UserAccount\Models\UserAccount;

/**
 * The demo admin and customers. Their passwords are public (README.md).
 */
final class UserAccountSeeder extends Seeder
{
    public function run(DemoFixture $demoFixture): void
    {
        foreach ($demoFixture->getRows('accounts') as $accountRow) {
            $demoFixture->saveModel(UserAccount::class, $accountRow);
        }
    }
}
