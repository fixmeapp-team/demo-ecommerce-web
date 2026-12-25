<?php

declare(strict_types=1);

use App\Services\CheckConstraint;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Name, description, price and visibility belong to a listing now. Texts in other languages than
 * Vietnamese go away: they have no price in another currency, so they are not on sale anywhere.
 */
return new class extends Migration
{
    private const int ROWS_PER_STEP = 500;

    public function up(): void
    {
        // On its own: SQLite cannot drop a column that an index still uses.
        Schema::table('products', fn (Blueprint $table) => $table->dropIndex(['is_active', 'created_at']));
        Schema::table('products', function (Blueprint $table) {
            // MySQL drops the CHECK constraints of these columns with them.
            $table->dropColumn(['name', 'description', 'price', 'currency', 'is_active']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex(['created_at']);
            $table->json('name')->nullable();
            $table->json('description')->nullable();
            $table->bigInteger('price')->default(0);
            $table->char('currency', 3)->default('VND');
            $table->boolean('is_active')->default(false);
            $table->index(['is_active', 'created_at']);
        });

        $this->copyListings((string) DB::table('markets')->where('code', 'vn')->value('id'));

        Schema::table('products', function (Blueprint $table) {
            $table->json('name')->nullable(false)->change();
            $table->bigInteger('price')->default(null)->change();
            $table->boolean('is_active')->default(true)->change();
        });
        CheckConstraint::addToColumn('products', 'price', 'price >= 0');
        CheckConstraint::addToColumn('products', 'currency', "currency = 'VND'");
    }

    /**
     * A product that is not sold in Vietnam is hidden, with its SKU as its name.
     */
    private function copyListings(string $marketId): void
    {
        DB::table('products')->orderBy('id')->chunkById(self::ROWS_PER_STEP, function ($productRows) use ($marketId): void {
            $listingMap = DB::table('product_listings')->where('market_id', $marketId)->whereIn('product_id', $productRows->pluck('id'))->get()->keyBy('product_id');

            foreach ($productRows as $productRow) {
                $listingRow = $listingMap->get($productRow->id);

                DB::table('products')->where('id', $productRow->id)->update([
                    'name' => json_encode(['vi' => $listingRow->name ?? $productRow->sku], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                    'description' => ($listingRow->description ?? null) === null ? null : json_encode(['vi' => $listingRow->description], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                    'price' => $listingRow->price ?? 0,
                    'is_active' => $listingRow !== null && $listingRow->deleted_at === null && $listingRow->is_active,
                ]);
            }
        });
    }
};
