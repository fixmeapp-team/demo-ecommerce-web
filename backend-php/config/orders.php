<?php

return [

    // Orders that are not paid after this many minutes are canceled, and their
    // stock goes back on sale (contracts/openapi.yaml, POST /v1/me/orders).
    'unpaid_timeout_minutes' => (int) env('ORDER_UNPAID_TIMEOUT_MINUTES', 30),

];
