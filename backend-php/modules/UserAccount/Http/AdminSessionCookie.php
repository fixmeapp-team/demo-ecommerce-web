<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * The cookie that carries an admin session. Scripts cannot read it, other
 * sites cannot make a browser send it, and only the admin API gets it.
 */
final class AdminSessionCookie
{
    public const string COOKIE_NAME = 'admin_session';

    public const string COOKIE_PATH = '/v1/admin';

    public static function make(string $sessionSecret): Cookie
    {
        // No expiry time: the browser drops it when it closes, and the server decides when a session ends.
        return self::buildCookie($sessionSecret, 0);
    }

    public static function makeExpired(): Cookie
    {
        return self::buildCookie('', 1);
    }

    public static function read(Request $request): ?string
    {
        $cookieText = $request->cookie(self::COOKIE_NAME);

        return is_string($cookieText) ? $cookieText : null;
    }

    private static function buildCookie(string $cookieText, int $expireTime): Cookie
    {
        return new Cookie(
            self::COOKIE_NAME,
            $cookieText,
            $expireTime,
            self::COOKIE_PATH,
            secure: (bool) config('admin.session.is_cookie_secure'),
            httpOnly: true,
            sameSite: Cookie::SAMESITE_STRICT,
        );
    }
}
