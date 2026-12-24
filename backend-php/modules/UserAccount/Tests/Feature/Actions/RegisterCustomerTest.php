<?php

declare(strict_types=1);

use App\Exceptions\InvalidFieldException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Actions\RegisterCustomer;

uses(RefreshDatabase::class);

// Two sign-ups at once can both pass the request's "unique" rule.
it('refuses an email that was registered after the request was validated', function () {
    $registerCustomer = app(RegisterCustomer::class);
    $attributeMap = ['first_name' => 'An', 'last_name' => 'Nguyễn', 'email' => 'user@example.com', 'password' => 'correct-horse-battery'];
    $registerCustomer->execute($attributeMap);

    expect(fn () => $registerCustomer->execute($attributeMap))
        ->toThrow(function (InvalidFieldException $fieldException) {
            expect($fieldException->getHttpStatus())->toBe(422)
                ->and($fieldException->getFieldErrorItems()[0]->fieldPath)->toBe('email')
                ->and($fieldException->getFieldErrorItems()[0]->errorCode)->toBe('already_taken');
        });
});
