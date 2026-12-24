<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Where a market delivers: to its own country, or without one to all countries that have no market.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('markets', fn (Blueprint $table) => $table->char('country_code', 2)->nullable()->unique()->after('currency'));
        DB::table('markets')->where('code', 'vn')->update(['country_code' => 'VN']);
    }

    public function down(): void
    {
        Schema::table('markets', fn (Blueprint $table) => $table->dropUnique(['country_code']));
        Schema::table('markets', fn (Blueprint $table) => $table->dropColumn('country_code'));
    }
};
