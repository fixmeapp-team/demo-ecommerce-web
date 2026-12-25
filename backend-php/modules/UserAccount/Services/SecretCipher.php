<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use RuntimeException;
use SensitiveParameter;

/**
 * Encrypts two-factor secrets so that every backend can read them
 * (contracts/database.md, rule 10): AES-256-GCM, stored as base64 of the
 * 12-byte nonce, the encrypted bytes and the 16-byte tag. The account's id is
 * authenticated too, so a secret copied to another row does not work.
 */
final class SecretCipher
{
    private const string CIPHER_NAME = 'aes-256-gcm';

    private const int KEY_LENGTH = 32;

    private const int NONCE_LENGTH = 12;

    private const int TAG_LENGTH = 16;

    /** The key in dev-docker/compose.yaml and .env.example, which everybody can read. */
    private const string PUBLIC_KEY_TEXT = 'demo-key-for-local-use-only-32b!';

    public function encrypt(#[SensitiveParameter] string $rawSecret, string $userId): string
    {
        $nonceBytes = random_bytes(self::NONCE_LENGTH);
        $encryptedBytes = openssl_encrypt(
            $rawSecret, self::CIPHER_NAME, $this->readKey(), OPENSSL_RAW_DATA, $nonceBytes, $tagBytes, $userId, self::TAG_LENGTH,
        );

        return base64_encode($nonceBytes.$encryptedBytes.$tagBytes);
    }

    public function decrypt(string $storedText, string $userId): string
    {
        $storedBytes = (string) base64_decode($storedText, true);

        $rawSecret = openssl_decrypt(
            substr($storedBytes, self::NONCE_LENGTH, -self::TAG_LENGTH),
            self::CIPHER_NAME,
            $this->readKey(),
            OPENSSL_RAW_DATA,
            substr($storedBytes, 0, self::NONCE_LENGTH),
            substr($storedBytes, -self::TAG_LENGTH),
            $userId,
        );

        return $rawSecret === false
            ? throw new RuntimeException('A two-factor secret cannot be decrypted. Is TWO_FACTOR_KEY the key it was saved with?')
            : $rawSecret;
    }

    private function readKey(): string
    {
        $keyBytes = (string) base64_decode((string) config('admin.two_factor.encryption_key'), true);

        if (strlen($keyBytes) !== self::KEY_LENGTH) {
            throw new RuntimeException('TWO_FACTOR_KEY must be 32 random bytes in base64. Make one with: openssl rand -base64 32');
        }

        if ($keyBytes === self::PUBLIC_KEY_TEXT && app()->isProduction()) {
            throw new RuntimeException('TWO_FACTOR_KEY is the public key for local use. Make one with: openssl rand -base64 32');
        }

        return $keyBytes;
    }
}
