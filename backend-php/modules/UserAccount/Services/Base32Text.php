<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

/**
 * Base32 (RFC 4648) without padding, the form in which authenticator apps take a secret.
 */
final class Base32Text
{
    private const string LETTER_ITEMS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    public static function encode(string $rawBytes): string
    {
        $bitText = '';

        foreach (str_split($rawBytes) as $rawByte) {
            $bitText .= sprintf('%08b', ord($rawByte));
        }

        return implode('', array_map(
            fn (string $bitGroup): string => self::LETTER_ITEMS[(int) bindec(str_pad($bitGroup, 5, '0'))],
            str_split($bitText, 5),
        ));
    }

    public static function decode(string $encodedText): string
    {
        $bitText = '';

        foreach (str_split(strtoupper($encodedText)) as $letterText) {
            $bitText .= sprintf('%05b', (int) strpos(self::LETTER_ITEMS, $letterText));
        }

        return implode('', array_map(
            fn (string $bitGroup): string => strlen($bitGroup) === 8 ? chr((int) bindec($bitGroup)) : '',
            str_split($bitText, 8),
        ));
    }
}
