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
        Schema::create('orders', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('code', 20)->unique();
            $table->uuid('user_id');
            $table->string('status', 20);
            $table->char('currency', 3);
            $table->bigInteger('subtotal');
            $table->bigInteger('shipping_fee')->default(0);
            $table->bigInteger('total');
            $table->json('shipping_address');
            $table->string('note', 500)->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('shipped_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('canceled_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'created_at']);
            $table->index(['status', 'created_at']);
            $table->foreign('user_id')->references('id')->on('users')->restrictOnDelete();
        });

        CheckConstraint::addToColumn('orders', 'status', "status in ('pending_payment', 'paid', 'shipped', 'delivered', 'canceled')");

        Schema::create('order_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('order_id')->index();
            $table->uuid('product_id')->index();
            $table->string('sku', 64);
            $table->json('name');
            $table->bigInteger('unit_price');
            $table->smallInteger('quantity');
            $table->bigInteger('line_total');
            $table->timestamps();

            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->foreign('product_id')->references('id')->on('products')->restrictOnDelete();
        });

        CheckConstraint::addToColumn('order_items', 'quantity', 'quantity between 1 and 99');

        Schema::create('order_code_sequences', function (Blueprint $table) {
            $table->char('period', 4)->primary();
            $table->integer('last_number');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_code_sequences');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
