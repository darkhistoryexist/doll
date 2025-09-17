<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'bot_enabled')) {
                $table->boolean('bot_enabled')->default(false)->after('last_login');
            }
        });

        Schema::create('trades', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->string('asset')->default('sBTC');
            $table->enum('side', ['BUY','SELL']);
            $table->decimal('qty', 18, 8)->default(1);
            $table->decimal('entry_price', 18, 8);
            $table->decimal('exit_price', 18, 8)->nullable();
            $table->timestamp('opened_at')->nullable();
            $table->timestamp('closed_at')->nullable();
            $table->decimal('profit_loss', 18, 8)->nullable();
            $table->timestamps();
            $table->index(['user_id','asset']);
            $table->index(['closed_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trades');
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'bot_enabled')) {
                $table->dropColumn('bot_enabled');
            }
        });
    }
};


