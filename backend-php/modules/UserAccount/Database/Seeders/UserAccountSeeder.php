<?php

declare(strict_types=1);

namespace Modules\UserAccount\Database\Seeders;

use App\Services\DemoFixture;
use Illuminate\Database\Seeder;
use Illuminate\Support\Arr;
use Modules\UserAccount\Models\AccountRole;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\Base32Text;
use Modules\UserAccount\Services\SecretCipher;

/**
 * The demo admin and customers. Their passwords are public (README.md).
 */
final class UserAccountSeeder extends Seeder
{
    public function run(DemoFixture $demoFixture): void
    {
        foreach ($demoFixture->getRows('accounts') as $accountRow) {
            $savedAccount = $demoFixture->saveModel(UserAccount::class, Arr::except($accountRow, ['roles', 'two_factor_secret']));
            $savedAccount->accountRoles()->sync(AccountRole::query()->whereIn('code', $accountRow['roles'])->pluck('id'));
            $this->saveTwoFactorSecret($savedAccount, $accountRow['two_factor_secret'] ?? null);
        }
    }

    /**
     * The demo admin's authenticator app is set up already, so that people and tests can sign in.
     */
    private function saveTwoFactorSecret(UserAccount $userAccount, ?string $secretText): void
    {
        $userAccount->recoveryCodes()->delete();
        $userAccount->twoFactorSecret()->delete();

        if ($secretText !== null) {
            $userAccount->twoFactorSecret()->create([
                'encrypted_secret' => app(SecretCipher::class)->encrypt(Base32Text::decode($secretText), $userAccount->id),
                'confirmed_at' => now(),
            ]);
        }
    }
}
