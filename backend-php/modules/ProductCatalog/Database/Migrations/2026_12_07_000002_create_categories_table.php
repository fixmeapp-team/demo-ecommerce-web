<?php

declare(strict_types=1);

use App\Services\CheckConstraint;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('slug', 100)->unique();
            $table->json('name');
            $table->uuid('parent_id')->nullable();
            $table->integer('position')->default(0);
            $table->timestamps();

            $table->index(['parent_id', 'position']);
            $table->foreign('parent_id')->references('id')->on('categories')->restrictOnDelete();
        });

        CheckConstraint::addToColumn('categories', 'position', 'position >= 0');
    }

    public function down(): void
    {
        Schema::dropIfExists('categories');
    }
};
