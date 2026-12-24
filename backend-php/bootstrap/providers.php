<?php

use App\Providers\AppServiceProvider;
use Modules\OrderProcessing\Providers\OrderProcessingServiceProvider;
use Modules\ProductCatalog\Providers\ProductCatalogServiceProvider;
use Modules\ShoppingCart\Providers\ShoppingCartServiceProvider;
use Modules\UserAccount\Providers\UserAccountServiceProvider;

return [
    AppServiceProvider::class,

    // Business modules, in dependency order (docs/architecture/backend-php-structure.md).
    UserAccountServiceProvider::class,
    ProductCatalogServiceProvider::class,
    ShoppingCartServiceProvider::class,
    OrderProcessingServiceProvider::class,
];
