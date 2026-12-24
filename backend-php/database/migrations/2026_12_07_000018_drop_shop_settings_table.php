<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The default language is the language of the default market.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('shop_settings');
    }

    public function down(): void
    {
        Schema::create('shop_settings', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('default_language', 5);
            $table->timestamps();
        });

        $defaultLocale = (string) DB::table('markets')->where('is_default', true)->value('locale');
        DB::table('shop_settings')->insert([
            'id' => '01940000-0000-7000-8000-000000000001',
            'default_language' => explode('-', $defaultLocale)[0],
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
};
