<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * An order keeps the market it was placed in, names its products in one language, and can be sent
 * abroad. All orders so far are from Vietnam and go there.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', fn (Blueprint $table) => $table->uuid('market_id')->nullable()->after('user_id'));
        DB::table('orders')->update([
            'market_id' => DB::table('markets')->where('code', 'vn')->value('id'),
            'shipping_address' => DB::raw("json_set(shipping_address, '$.country_code', 'VN', '$.region', null, '$.postal_code', null)"),
        ]);
        Schema::table('orders', function (Blueprint $table) {
            $table->uuid('market_id')->nullable(false)->change();
            $table->index(['market_id', 'created_at']);
            $table->foreign('market_id')->references('id')->on('markets')->restrictOnDelete();
        });

        Schema::table('order_items', fn (Blueprint $table) => $table->string('plain_name', 2000)->nullable()->after('sku'));
        // The Vietnamese name, or else the one that the customer saw in its place.
        DB::table('order_items')->update([
            'plain_name' => DB::raw("coalesce(name->>'$.vi', name->>'$.en', sku)"),
        ]);
        Schema::table('order_items', fn (Blueprint $table) => $table->dropColumn('name'));
        Schema::table('order_items', fn (Blueprint $table) => $table->renameColumn('plain_name', 'name'));
        Schema::table('order_items', fn (Blueprint $table) => $table->string('name', 2000)->nullable(false)->change());
    }

    /**
     * Orders of other markets stay, with their currency: orders are never deleted.
     */
    public function down(): void
    {
        Schema::table('order_items', fn (Blueprint $table) => $table->json('name_map')->nullable()->after('sku'));
        DB::table('order_items')->update(['name_map' => DB::raw("json_object('vi', name)")]);
        Schema::table('order_items', fn (Blueprint $table) => $table->dropColumn('name'));
        Schema::table('order_items', fn (Blueprint $table) => $table->renameColumn('name_map', 'name'));
        Schema::table('order_items', fn (Blueprint $table) => $table->json('name')->nullable(false)->change());

        Schema::table('orders', function (Blueprint $table) {
            $table->dropForeign(['market_id']);
            $table->dropIndex(['market_id', 'created_at']);
        });
        Schema::table('orders', fn (Blueprint $table) => $table->dropColumn('market_id'));
        DB::table('orders')->update([
            'shipping_address' => DB::raw("json_remove(shipping_address, '$.country_code', '$.region', '$.postal_code')"),
        ]);
    }
};
