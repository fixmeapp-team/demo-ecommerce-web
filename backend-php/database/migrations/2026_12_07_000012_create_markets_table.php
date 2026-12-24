<?php

declare(strict_types=1);

use App\Services\CheckConstraint;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('markets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code', 10)->unique();
            $table->string('name');
            $table->string('locale', 10);
            $table->char('currency', 3);
            $table->boolean('is_default')->default(false);
            $table->boolean('is_active')->default(true);
            $table->integer('position')->default(0);
            // Unique, and null for all others: the database refuses a second default.
            $table->boolean('default_marker')->nullable()->virtualAs('case when is_default = 1 then 1 end')->unique();
            $table->timestamps();
        });

        CheckConstraint::addToColumn('markets', 'currency', "currency in ('VND', 'USD')");
        CheckConstraint::addToColumn('markets', 'is_default', 'is_default = 0 or is_active = 1');

        // Every backend needs both, also without demo data. New markets come with a migration too.
        DB::table('markets')->insert([
            [
                'id' => '01940000-0000-7000-8000-000000000011', 'code' => 'vn', 'name' => 'Việt Nam', 'locale' => 'vi-VN', 'currency' => 'VND',
                'is_default' => true, 'position' => 1, 'created_at' => now(), 'updated_at' => now(),
            ],
            [
                'id' => '01940000-0000-7000-8000-000000000012', 'code' => 'intl', 'name' => 'International', 'locale' => 'en-US', 'currency' => 'USD',
                'is_default' => false, 'position' => 2, 'created_at' => now(), 'updated_at' => now(),
            ],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('markets');
    }
};
