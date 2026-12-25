<?php

declare(strict_types=1);

return [

    // Load balancers in front of the backend: IP addresses and ranges, comma-separated.
    // Only their X-Forwarded-For counts. From anyone else the header could be made up.
    'proxies' => env('TRUSTED_PROXIES', ''),

];
