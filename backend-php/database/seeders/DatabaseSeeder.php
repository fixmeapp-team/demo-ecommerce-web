<?php

declare(strict_types=1);

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Modules\OrderProcessing\Database\Seeders\SalesOrderSeeder;
use Modules\ProductCatalog\Database\Seeders\ProductCatalogSeeder;
use Modules\UserAccount\Database\Seeders\UserAccountSeeder;
use RuntimeException;

/**
 * Fills the database with the demo shop: everything, or nothing if a step fails.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('The demo data has an admin with a public password. It must never be seeded in production.');
        }

        DB::transaction(fn () => $this->call([
            UserAccountSeeder::class,
            ProductCatalogSeeder::class,
            SalesOrderSeeder::class,
        ]));
    }
}
