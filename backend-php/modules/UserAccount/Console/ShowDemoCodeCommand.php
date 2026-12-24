<?php

declare(strict_types=1);

namespace Modules\UserAccount\Console;

use Illuminate\Console\Command;
use Modules\UserAccount\Models\TwoFactorSecret;
use Modules\UserAccount\Models\UserAccount;
use Modules\UserAccount\Services\SecretCipher;
use Modules\UserAccount\Services\TimeCodeCalculator;

/**
 * Saves setting up an authenticator app for the demo admin.
 */
final class ShowDemoCodeCommand extends Command
{
    protected $signature = 'admin:show-code {login=admin : Username or email of the admin}';

    protected $description = 'Show the current sign-in code of an admin (not in production)';

    public function handle(SecretCipher $secretCipher, TimeCodeCalculator $codeCalculator): int
    {
        if (app()->isProduction()) {
            $this->error('Not available in production.');

            return self::FAILURE;
        }

        $twoFactorSecret = UserAccount::findByLogin((string) $this->argument('login'))?->twoFactorSecret;

        if (! $twoFactorSecret instanceof TwoFactorSecret) {
            $this->error('This account has no authenticator app.');

            return self::FAILURE;
        }

        $this->line($codeCalculator->calculate(
            $secretCipher->decrypt($twoFactorSecret->encrypted_secret, $twoFactorSecret->user_id),
            $codeCalculator->getCurrentStep(),
        ));

        return self::SUCCESS;
    }
}
