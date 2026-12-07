<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

use Illuminate\Support\Facades\Date;
use Modules\SharedKernel\Exceptions\InvalidCursorException;

/**
 * Makes and reads the opaque "next_cursor" tokens.
 *
 * A token is base64url(JSON).base64url(HMAC-SHA256 with the app key). The JSON
 * holds the sort values of the page's last row, the ListQuery signature and
 * an expiry time. The HMAC stops clients from editing it; the signature stops
 * them from reusing it with another sort, filter or search.
 */
final class CursorTokenCodec
{
    public const int LIFETIME_SECONDS = 86_400;

    /**
     * @param  list<int|float|string|null>  $sortValueItems
     */
    public function encode(array $sortValueItems, string $querySignature): string
    {
        $payloadText = json_encode([
            's' => $querySignature,
            'v' => $sortValueItems,
            'e' => Date::now()->getTimestamp() + self::LIFETIME_SECONDS,
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);

        return self::encodeBase64Url($payloadText).'.'.self::encodeBase64Url($this->makeHmac($payloadText));
    }

    /**
     * The sort values of the row the next page starts after.
     *
     * @return list<int|float|string|null>
     *
     * @throws InvalidCursorException when the token is changed, expired or made for another query.
     */
    public function decode(string $cursorToken, string $querySignature, int $sortTermCount): array
    {
        $tokenParts = explode('.', $cursorToken);

        if (count($tokenParts) !== 2) {
            throw new InvalidCursorException;
        }

        $payloadText = self::decodeBase64Url($tokenParts[0]);
        $hmacBytes = self::decodeBase64Url($tokenParts[1]);

        if ($payloadText === null || $hmacBytes === null || ! hash_equals($this->makeHmac($payloadText), $hmacBytes)) {
            throw new InvalidCursorException;
        }

        $payloadMap = json_decode($payloadText, true);

        if (! is_array($payloadMap)
            || ($payloadMap['s'] ?? null) !== $querySignature
            || ! is_int($payloadMap['e'] ?? null)
            || $payloadMap['e'] < Date::now()->getTimestamp()
            || ! is_array($payloadMap['v'] ?? null)
            || ! array_is_list($payloadMap['v'])
            || count($payloadMap['v']) !== $sortTermCount) {
            throw new InvalidCursorException;
        }

        /** @var list<int|float|string|null> */
        return $payloadMap['v'];
    }

    private function makeHmac(string $payloadText): string
    {
        return hash_hmac('sha256', $payloadText, 'cursor:'.config('app.key'), true);
    }

    private static function encodeBase64Url(string $rawBytes): string
    {
        return rtrim(strtr(base64_encode($rawBytes), '+/', '-_'), '=');
    }

    private static function decodeBase64Url(string $encodedText): ?string
    {
        if (preg_match('/^[A-Za-z0-9_-]+$/', $encodedText) !== 1) {
            return null;
        }

        $rawBytes = base64_decode(strtr($encodedText, '-_', '+/'), true);

        return $rawBytes === false ? null : $rawBytes;
    }
}
