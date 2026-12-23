<?php

declare(strict_types=1);

use App\Exceptions\InvalidFieldException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Modules\UserAccount\Actions\RegisterCustomer;

uses(RefreshDatabase::class);

// Two sign-ups at once can both pass the request's "unique" rule.
it('refuses an email that was registered after the request was validated', function () {
    $registerCustomer = app(RegisterCustomer::class);
    $registerCustomer->execute('First', 'user@example.com', 'correct-horse-battery');

    expect(fn () => $registerCustomer->execute('Second', 'USER@example.com', 'correct-horse-battery'))
        ->toThrow(function (InvalidFieldException $fieldException) {
            expect($fieldException->getHttpStatus())->toBe(422)
                ->and($fieldException->getFieldErrorItems()[0]->fieldPath)->toBe('email')
                ->and($fieldException->getFieldErrorItems()[0]->errorCode)->toBe('already_taken');
        });
});
