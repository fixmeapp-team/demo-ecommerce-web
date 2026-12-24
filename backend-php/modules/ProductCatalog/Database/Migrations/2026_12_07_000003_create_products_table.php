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
        Schema::create('products', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('category_id')->nullable()->index();
            $table->string('sku', 64)->unique();
            $table->json('name');
            $table->json('description')->nullable();
            $table->bigInteger('price');
            $table->char('currency', 3)->default('VND');
            $table->integer('stock_quantity')->default(0);
            $table->string('image_url', 2048)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['is_active', 'created_at']);
            $table->foreign('category_id')->references('id')->on('categories')->restrictOnDelete();
        });

        CheckConstraint::addToColumn('products', 'price', 'price >= 0');
        CheckConstraint::addToColumn('products', 'currency', "currency = 'VND'");
        CheckConstraint::addToColumn('products', 'stock_quantity', 'stock_quantity >= 0');
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
