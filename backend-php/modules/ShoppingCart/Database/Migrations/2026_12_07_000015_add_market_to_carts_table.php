<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * One cart per user and market, so that a cart never mixes currencies. All carts so far were filled
 * in Vietnam.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('carts', fn (Blueprint $table) => $table->uuid('market_id')->nullable()->after('user_id'));
        DB::table('carts')->update(['market_id' => $this->findMarketId()]);

        Schema::table('carts', function (Blueprint $table) {
            $table->uuid('market_id')->nullable(false)->change();
            $table->foreign('market_id')->references('id')->on('markets')->restrictOnDelete();
            // The new index first: MySQL needs one for the foreign key of user_id all the time.
            $table->unique(['user_id', 'market_id']);
        });
        Schema::table('carts', fn (Blueprint $table) => $table->dropUnique(['user_id']));
    }

    /**
     * Carts of other markets are lost: a user can only have one again.
     */
    public function down(): void
    {
        DB::table('carts')->where('market_id', '<>', $this->findMarketId())->delete();

        Schema::table('carts', fn (Blueprint $table) => $table->unique('user_id'));
        Schema::table('carts', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'market_id']);
            $table->dropForeign(['market_id']);
        });
        Schema::table('carts', fn (Blueprint $table) => $table->dropColumn('market_id'));
    }

    private function findMarketId(): string
    {
        return (string) DB::table('markets')->where('code', 'vn')->value('id');
    }
};
