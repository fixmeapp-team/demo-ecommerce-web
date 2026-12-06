<?php

use App\Providers\AppServiceProvider;
use Modules\SharedKernel\Providers\SharedKernelServiceProvider;

return [
    AppServiceProvider::class,

    // Modules, in dependency order (docs/architecture/backend-php-structure.md).
    SharedKernelServiceProvider::class,
];
