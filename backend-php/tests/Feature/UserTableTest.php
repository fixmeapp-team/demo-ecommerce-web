<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

uses(RefreshDatabase::class);

it('gives a new user a UUID v7 id', function () {
    $user = User::factory()->create();

    expect(Str::isUuid($user->id, 7))->toBeTrue();
});

it('stores a phone number on a user', function () {
    $user = User::factory()->create(['phone' => '+84901234567']);

    expect($user->fresh()->phone)->toBe('+84901234567');
});

it('allows a user without a phone number', function () {
    $user = User::factory()->create(['phone' => null]);

    expect($user->fresh()->phone)->toBeNull();
});

it('links a session to a user by its UUID', function () {
    $user = User::factory()->create();

    DB::table('sessions')->insert([
        'id' => Str::random(40),
        'user_id' => $user->id,
        'payload' => '',
        'last_activity' => now()->timestamp,
    ]);

    expect(DB::table('sessions')->where('user_id', $user->id)->exists())->toBeTrue();
});
