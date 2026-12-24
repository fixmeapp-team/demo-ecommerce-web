<?php

declare(strict_types=1);

namespace App\Services;

use InvalidArgumentException;
use Symfony\Component\HttpFoundation\IpUtils;

/**
 * IP addresses and ranges from a setting, such as "203.0.113.7, 10.0.0.0/8, 2001:db8::/32".
 */
final class NetworkList
{
    /**
     * @param  list<string>  $networkItems
     */
    private function __construct(private readonly array $networkItems) {}

    /**
     * Refuses the whole setting for one wrong value: skipping it could leave an
     * empty list, which means "no limit".
     *
     * @param  mixed  $settingValue  As env() returns it. "false" or "null" are not text any more, and are wrong too.
     */
    public static function parse(string $settingName, mixed $settingValue): self
    {
        if ($settingValue === '') {
            return new self([]);
        }

        if (! is_string($settingValue)) {
            throw new InvalidArgumentException("{$settingName} must be a list of IP addresses and ranges, not ".json_encode($settingValue).'.');
        }

        $networkItems = array_map(trim(...), explode(',', $settingValue));

        foreach ($networkItems as $networkText) {
            if (! self::isNetwork($networkText)) {
                throw new InvalidArgumentException("{$settingName} has a wrong value: \"{$networkText}\" is no IP address or range such as 10.0.0.0/8.");
            }
        }

        return new self($networkItems);
    }

    public function isEmpty(): bool
    {
        return $this->networkItems === [];
    }

    public function hasAddress(?string $ipAddress): bool
    {
        // A server that listens on IPv6 may see 10.0.0.1 as ::ffff:10.0.0.1.
        $plainAddress = preg_replace('/^::ffff:(?=\d+\.)/i', '', (string) $ipAddress);

        return IpUtils::checkIp((string) $plainAddress, $this->networkItems);
    }

    private static function isNetwork(string $networkText): bool
    {
        [$ipAddress, $prefixLength] = [...explode('/', $networkText, 2), null];
        $isVersion6 = filter_var($ipAddress, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false;

        if (! $isVersion6 && filter_var($ipAddress, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) {
            return false;
        }

        return $prefixLength === null
            || (preg_match('/^(0|[1-9]\d{0,2})$/D', $prefixLength) === 1 && (int) $prefixLength <= ($isVersion6 ? 128 : 32));
    }
}
