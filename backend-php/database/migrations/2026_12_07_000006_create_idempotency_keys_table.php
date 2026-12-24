<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('idempotency_keys', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('user_id');
            $keyColumn = $table->string('idempotency_key');

            // Keys that differ only in case are different keys. SQLite, used in
            // tests, compares that way already.
            if (DB::connection()->getDriverName() === 'mysql') {
                $keyColumn->collation('utf8mb4_bin');
            }

            $table->char('request_hash', 64);
            $table->smallInteger('response_status');
            $table->json('response_body');
            $table->timestamp('created_at');

            $table->unique(['user_id', 'idempotency_key']);
            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('idempotency_keys');
    }
};
