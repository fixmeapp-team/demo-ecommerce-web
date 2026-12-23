<?php

declare(strict_types=1);

use App\Services\DemoFixture;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Database\Seeders\UserAccountSeeder;

uses(RefreshDatabase::class);

it('lets every demo account sign in with the documented password', function () {
    $this->seed(UserAccountSeeder::class);
    $readmeText = file_get_contents(base_path('README.md'));

    foreach (app(DemoFixture::class)->getRows('accounts') as $accountRow) {
        $this->postJson('/v1/auth/login', ['email' => $accountRow['email'], 'password' => $accountRow['password']])
            ->assertOk()
            ->assertJsonPath('user.role', $accountRow['role']);
        expect($readmeText)->toContain("| `{$accountRow['email']}` | `{$accountRow['password']}` |");
    }
});
