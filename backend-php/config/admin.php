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

    'session' => [
        // Minutes without a request after which a session ends.
        'idle_minutes' => (int) env('ADMIN_SESSION_IDLE_MINUTES', 30),
        // Minutes after signing in when a session ends in any case.
        'lifetime_minutes' => (int) env('ADMIN_SESSION_LIFETIME_MINUTES', 720),
        // Browsers accept a Secure cookie from http://localhost, except Safari.
        'is_cookie_secure' => (bool) env('ADMIN_COOKIE_SECURE', true),
    ],

    // Failed sign-ins of one account within 15 minutes, from all addresses together.
    'login_failure_limit' => (int) env('ADMIN_LOGIN_FAILURE_LIMIT', 20),

];
