<?php

declare(strict_types=1);

use App\Exceptions\InvalidFieldException;
use App\Services\UniqueFieldGuard;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Models\UserAccount;

uses(RefreshDatabase::class);

it('names the field whose value another request just saved', function (string $fieldName) {
    $savedAccount = UserAccount::factory()->create(['email' => 'a@example.com', 'username' => 'a']);

    expect(fn () => UniqueFieldGuard::run(
        ['email', 'username'],
        fn () => UserAccount::factory()->create([$fieldName => $savedAccount->getAttribute($fieldName)]),
    ))->toThrow(function (InvalidFieldException $thrownError) use ($fieldName): void {
        expect($thrownError->getFieldErrorItems())->toHaveCount(1)
            ->and($thrownError->getFieldErrorItems()[0]->fieldPath)->toBe($fieldName)
            ->and($thrownError->getFieldErrorItems()[0]->errorCode)->toBe('already_taken');
    });
})->with(['email', 'username']);
