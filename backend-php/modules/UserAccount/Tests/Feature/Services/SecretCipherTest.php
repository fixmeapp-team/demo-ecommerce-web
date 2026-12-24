<?php

declare(strict_types=1);

use Modules\UserAccount\Services\SecretCipher;

const FIRST_USER_ID = '01940000-0001-7000-8000-000000000001';

it('gives back what it encrypted, differently each time', function () {
    $secretCipher = new SecretCipher;
    $storedText = $secretCipher->encrypt('a secret', FIRST_USER_ID);

    expect($secretCipher->decrypt($storedText, FIRST_USER_ID))->toBe('a secret')
        ->and($secretCipher->encrypt('a secret', FIRST_USER_ID))->not->toBe($storedText);
});

it('refuses a changed secret, one of another account and one of another key', function () {
    $secretCipher = new SecretCipher;
    $storedText = $secretCipher->encrypt('a secret', FIRST_USER_ID);

    expect(fn () => $secretCipher->decrypt($storedText, '01940000-0001-7000-8000-000000000002'))->toThrow(RuntimeException::class)
        ->and(fn () => $secretCipher->decrypt(base64_encode(strrev((string) base64_decode($storedText))), FIRST_USER_ID))->toThrow(RuntimeException::class);

    config(['admin.two_factor.encryption_key' => base64_encode(random_bytes(32))]);
    expect(fn () => $secretCipher->decrypt($storedText, FIRST_USER_ID))->toThrow(RuntimeException::class);
});

it('needs a key of its own', function (?string $keyText) {
    config(['admin.two_factor.encryption_key' => $keyText]);

    expect(fn () => (new SecretCipher)->encrypt('a secret', FIRST_USER_ID))->toThrow(RuntimeException::class, 'openssl rand -base64 32');
})->with([null, '', 'too-short', base64_encode('16 bytes only...')]);

it('refuses the public key in production', function () {
    $this->app->detectEnvironment(fn () => 'production');

    expect(fn () => (new SecretCipher)->encrypt('a secret', FIRST_USER_ID))->toThrow(RuntimeException::class, 'public key');
});
