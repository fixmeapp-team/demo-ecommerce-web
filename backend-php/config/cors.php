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
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', 'http://localhost:5173')),
    ))),
    'allowed_origins_patterns' => [],

    'allowed_methods' => ['GET', 'POST', 'PATCH', 'DELETE'],
    'allowed_headers' => ['Accept', 'Accept-Language', 'Authorization', 'Content-Type', 'Idempotency-Key'],
    'exposed_headers' => ['Content-Language', 'Retry-After'],

    // Browsers may remember a preflight answer for two hours.
    'max_age' => 7200,

    // Callers send a bearer token, never a cookie.
    'supports_credentials' => false,
];
