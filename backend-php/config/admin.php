<?php

declare(strict_types=1);

// The admin area: who may call it from a browser, and how long a session lasts
// (contracts/README.md, "Admin sessions").
$readOriginItems = fn (string $listText): array => array_values(array_filter(array_map(
    fn (string $originText): string => rtrim(trim($originText), '/'),
    explode(',', $listText),
)));

return [

    // Addresses of the admin app. Only these pages may use the session cookie.
    'web_origins' => $readOriginItems((string) env('ADMIN_WEB_ORIGINS', 'http://localhost:5174')),

    // IP addresses and ranges that reach /v1/admin, comma-separated. Others get 404.
    // "any": no limit. Empty: no limit either, but in production the backend does not start without a decision.
    'allowed_networks' => env('ADMIN_ALLOWED_NETWORKS', ''),

    'session' => [
        // Minutes without a request after which a session ends.
        'idle_minutes' => (int) env('ADMIN_SESSION_IDLE_MINUTES', 30),
        // Minutes after signing in when a session ends in any case.
        'lifetime_minutes' => (int) env('ADMIN_SESSION_LIFETIME_MINUTES', 720),
        // Minutes for which an entered password counts for changes that ask for it again.
        'password_minutes' => (int) env('ADMIN_PASSWORD_MINUTES', 5),
        // Browsers accept a Secure cookie from http://localhost, except Safari.
        'is_cookie_secure' => (bool) env('ADMIN_COOKIE_SECURE', true),
    ],

    'two_factor' => [
        // 32 random bytes in base64, the same for every backend. Changing it makes the saved secrets useless.
        'encryption_key' => env('TWO_FACTOR_KEY'),
        // Wrong codes of one account within 15 minutes.
        'attempt_limit' => (int) env('ADMIN_SECOND_STEP_ATTEMPT_LIMIT', 5),
    ],

    // Failed sign-ins of one account within 15 minutes, from all addresses together.
    'login_failure_limit' => (int) env('ADMIN_LOGIN_FAILURE_LIMIT', 20),

];
