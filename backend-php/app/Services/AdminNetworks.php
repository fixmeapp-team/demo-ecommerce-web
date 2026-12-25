<?php

declare(strict_types=1);

namespace App\Services;

use InvalidArgumentException;

/**
 * The networks that reach /v1/admin, from ADMIN_ALLOWED_NETWORKS.
 */
final class AdminNetworks
{
    private const string SETTING_NAME = 'ADMIN_ALLOWED_NETWORKS';

    /** Written out, so that an admin area that is open to everyone is a decision. */
    private const string OPEN_TO_ALL = 'any';

    /**
     * @param  bool  $needsDecision  Whether an empty setting is refused.
     * @return NetworkList Empty: no limit.
     */
    public static function read(bool $needsDecision): NetworkList
    {
        $settingValue = config('admin.allowed_networks');

        if ($settingValue === self::OPEN_TO_ALL) {
            return NetworkList::parse(self::SETTING_NAME, '');
        }

        if ($settingValue === '' && $needsDecision) {
            throw new InvalidArgumentException(
                self::SETTING_NAME.' is not set. In production, list the networks that may reach the admin area, '
                .'such as "203.0.113.7,10.0.0.0/8", or write "any" to leave it open to everyone.',
            );
        }

        return NetworkList::parse(self::SETTING_NAME, $settingValue);
    }
}
