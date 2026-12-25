<?php

declare(strict_types=1);

/*
| Which web pages may call the API from a browser ("Calls from a browser" in
| contracts/README.md). Every other client, such as curl, ignores this.
*/
return [
    'paths' => ['v1/*'],

    // Comma-separated origins: scheme, host and port, without a path.
    'allowed_origins' => array_values(array_filter(array_map(
        fn (string $originText): string => rtrim(trim($originText), '/'),
        explode(',', env('CORS_ALLOWED_ORIGINS', 'http://localhost:5173').','.env('ADMIN_WEB_ORIGINS', 'http://localhost:5174')),
    ))),
    'allowed_origins_patterns' => [],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    'allowed_headers' => ['Accept', 'Accept-Language', 'Authorization', 'Content-Type', 'Idempotency-Key', 'X-Market'],
    'exposed_headers' => ['Content-Language', 'Content-Market', 'Retry-After'],

    // Browsers may remember a preflight answer for two hours.
    'max_age' => 7200,

    // Callers of the shop send a bearer token, never a cookie. AllowAdminCookie turns this on for the admin app's calls to /v1/admin.
    'supports_credentials' => false,
];
