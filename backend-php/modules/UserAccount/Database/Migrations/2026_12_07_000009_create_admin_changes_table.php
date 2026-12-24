<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admin_changes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('admin_id')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('action', 100);
            $table->string('target_type', 50);
            $table->uuid('target_id');
            $table->string('target_label');
            $table->json('changed_fields');
            $table->string('ip_address', 45)->nullable();
            $table->string('trace_id', 32)->nullable();
            $table->timestamp('created_at')->nullable()->index();

            $table->index(['admin_id', 'created_at']);
            $table->index(['target_id', 'created_at']);
            $table->index(['action', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_changes');
    }
};
