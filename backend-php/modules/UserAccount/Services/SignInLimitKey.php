<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use Modules\UserAccount\Models\AdminChange;

/**
 * Whose failed sign-ins are counted together: those of one account, whatever address they come from.
 * An address that this admin has signed in from before is counted on its own, so that somebody else's
 * failures do not keep the admin out there.
 */
final class SignInLimitKey
{
    private const array FINISHED_SIGN_IN_ACTIONS = ['admin.signed_in', 'admin.second_step_set_up', 'admin.recovery_code_used'];

    private const int REMEMBERED_DAYS = 90;

    /** An IPv6 connection gets a whole /64 and changes its address within it. */
    private const int NETWORK_BYTES = 8;

    /**
     * @param  string  $accountKey  The user's id, or any text for a login that nobody has. It takes the
     *                              same steps, so that the time does not tell which accounts exist.
     */
    public function make(string $accountKey): string
    {
        $callerNetwork = $this->findNetwork((string) request()->ip());

        $isKnown = $callerNetwork !== null && AdminChange::query()
            ->where('admin_id', $accountKey)
            ->where('created_at', '>=', now()->subDays(self::REMEMBERED_DAYS))
            ->whereIn('action', self::FINISHED_SIGN_IN_ACTIONS)
            ->whereNotNull('ip_address')
            ->distinct()
            ->pluck('ip_address')
            ->contains(fn (string $knownAddress): bool => $this->findNetwork($knownAddress) === $callerNetwork);

        return $isKnown ? "{$accountKey}|known|{$callerNetwork}" : $accountKey;
    }

    private function findNetwork(string $ipAddress): ?string
    {
        // A server that listens on IPv6 may see 10.0.0.1 as ::ffff:10.0.0.1.
        $plainAddress = (string) preg_replace('/^::ffff:(?=\d+\.)/i', '', $ipAddress);

        if (filter_var($plainAddress, FILTER_VALIDATE_IP) === false) {
            return null;
        }

        return str_contains($plainAddress, ':')
            ? bin2hex(substr((string) inet_pton($plainAddress), 0, self::NETWORK_BYTES))
            : $plainAddress;
    }
}
