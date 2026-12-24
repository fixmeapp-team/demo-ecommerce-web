<?php

use App\Providers\AppServiceProvider;
use Modules\UserAccount\Providers\UserAccountServiceProvider;

return [
    AppServiceProvider::class,

    // Business modules, in dependency order (docs/architecture/backend-php-structure.md).
    UserAccountServiceProvider::class,
];
