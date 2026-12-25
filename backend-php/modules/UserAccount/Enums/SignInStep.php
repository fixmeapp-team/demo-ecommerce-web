<?php

declare(strict_types=1);

namespace Modules\UserAccount\Enums;

/**
 * What an admin still has to do after the password ("next_step" in the contract).
 */
enum SignInStep: string
{
    case TwoFactorSetup = 'two_factor_setup';
    case TwoFactorCode = 'two_factor_code';
}
