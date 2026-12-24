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
        Schema::create('roles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code')->unique();
            $table->timestamps();
        });

        Schema::create('user_roles', function (Blueprint $table) {
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignUuid('role_id')->constrained('roles')->restrictOnDelete();
            $table->primary(['user_id', 'role_id']);
        });

        // Sign-up needs these rows, so they come with the table, not with the demo
        // data. The ids are the same on every backend (contracts/database.md).
        DB::table('roles')->insert(array_map(fn (array $roleRow): array => [...$roleRow, 'created_at' => now(), 'updated_at' => now()], [
            ['id' => '01940000-0000-7000-8000-000000000001', 'code' => 'customer'],
            ['id' => '01940000-0000-7000-8000-000000000002', 'code' => 'admin'],
        ]));
    }

    public function down(): void
    {
        Schema::dropIfExists('user_roles');
        Schema::dropIfExists('roles');
    }
};
