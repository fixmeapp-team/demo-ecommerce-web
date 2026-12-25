<?php

declare(strict_types=1);

namespace Modules\UserAccount\Console;

use Illuminate\Console\Command;
use Modules\UserAccount\Actions\ResetSecondStep;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\UserAccount;

final class ResetSecondStepCommand extends Command
{
    protected $signature = 'admin:reset-second-step {login : Username or email of the admin}';

    protected $description = 'Remove the authenticator app and the recovery codes of an admin, and make a setup code';

    public function handle(ResetSecondStep $resetSecondStep): int
    {
        $userAccount = UserAccount::findByLogin((string) $this->argument('login'));

        if ($userAccount === null) {
            $this->error('No account has this username or email.');

            return self::FAILURE;
        }

        if (! $userAccount->hasRole(RoleCode::Admin)) {
            $this->error('This account is not an admin.');

            return self::FAILURE;
        }

        $setupCode = $resetSecondStep->execute($userAccount);
        $this->info("Done. The next sign-in of {$userAccount->email} starts the setup again.");
        $this->line("Setup code, for the next 24 hours: {$setupCode}");
        $this->line('It is not shown again. Give it to the admin in person or by phone.');

        return self::SUCCESS;
    }
}
