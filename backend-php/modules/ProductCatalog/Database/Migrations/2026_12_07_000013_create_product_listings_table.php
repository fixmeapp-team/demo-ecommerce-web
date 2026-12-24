<?php

declare(strict_types=1);

use App\Services\CheckConstraint;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    private const int ROWS_PER_STEP = 500;

    public function up(): void
    {
        Schema::create('product_listings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('product_id');
            $table->uuid('market_id');
            $table->string('name', 2000);
            $table->string('description', 2000)->nullable();
            $table->bigInteger('price');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['product_id', 'market_id']);
            $table->index(['market_id', 'is_active']);
            $table->foreign('product_id')->references('id')->on('products')->cascadeOnDelete();
            $table->foreign('market_id')->references('id')->on('markets')->restrictOnDelete();
        });

        CheckConstraint::addToColumn('product_listings', 'price', 'price >= 0');

        $this->copyProducts((string) DB::table('markets')->where('code', 'vn')->value('id'));
    }

    public function down(): void
    {
        Schema::dropIfExists('product_listings');
    }

    /**
     * Every product, deleted ones too, stays on sale in Vietnam as it was. There is no price in
     * another currency, so no other market gets a listing.
     */
    private function copyProducts(string $marketId): void
    {
        DB::table('products')->orderBy('id')->chunk(self::ROWS_PER_STEP, function ($productRows) use ($marketId): void {
            DB::table('product_listings')->insert($productRows->map(fn (object $productRow): array => [
                'id' => (string) Str::uuid7(),
                'product_id' => $productRow->id,
                'market_id' => $marketId,
                'name' => $this->pickText($productRow->name),
                'description' => $this->pickText($productRow->description),
                'price' => $productRow->price,
                'is_active' => $productRow->is_active,
                'created_at' => $productRow->created_at,
                'updated_at' => $productRow->updated_at,
            ])->all());
        });
    }

    /** The Vietnamese text, or else the one that shoppers saw in its place. */
    private function pickText(?string $textJson): ?string
    {
        $textMap = json_decode($textJson ?? 'null', true);

        return is_array($textMap) ? ($textMap['vi'] ?? array_first($textMap)) : null;
    }
};
