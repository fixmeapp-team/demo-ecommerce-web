<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use Illuminate\Support\Str;

/**
 * A code that a person writes down or passes on, such as "k7qa-2mzp-x4bd-9wtc". Only its hash is stored.
 */
final class OneTimeCode
{
    /** 80 bits: too many to guess, even for someone who has read the hashes. */
    private const int BYTE_COUNT = 10;

    public static function make(): string
    {
        return implode('-', str_split(Str::lower(Base32Text::encode(random_bytes(self::BYTE_COUNT))), 4));
    }

    /**
     * Dashes, spaces and capitals do not matter when a code is typed.
     */
    public static function hash(string $plainCode): string
    {
        return hash('sha256', strtolower((string) preg_replace('/[\s-]+/', '', $plainCode)));
    }
}
