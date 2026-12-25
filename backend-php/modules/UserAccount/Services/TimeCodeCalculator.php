<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use SensitiveParameter;

/**
 * The six-digit codes of authenticator apps: TOTP (RFC 6238) with SHA-1 and a
 * new code every 30 seconds, which every common app supports.
 */
final class TimeCodeCalculator
{
    public const int STEP_SECONDS = 30;

    public const int DIGIT_COUNT = 6;

    /** Clocks differ a little: the codes of the step before and after work too. */
    private const int TOLERATED_STEP_COUNT = 1;

    public function calculate(#[SensitiveParameter] string $rawSecret, int $timeStep): string
    {
        $hashBytes = hash_hmac('sha1', pack('J', $timeStep), $rawSecret, true);
        $byteOffset = ord($hashBytes[19]) & 0x0F;
        /** @var array{1: int} $unpackedItems */
        $unpackedItems = unpack('N', substr($hashBytes, $byteOffset, 4));

        return str_pad((string) (($unpackedItems[1] & 0x7FFFFFFF) % 10 ** self::DIGIT_COUNT), self::DIGIT_COUNT, '0', STR_PAD_LEFT);
    }

    public function getCurrentStep(): int
    {
        return intdiv(now()->getTimestamp(), self::STEP_SECONDS);
    }

    /**
     * The time step that this code belongs to, or null when it is not a code of now.
     */
    public function findTimeStep(#[SensitiveParameter] string $rawSecret, string $typedCode): ?int
    {
        $currentStep = $this->getCurrentStep();
        $matchedStep = null;

        foreach (range($currentStep - self::TOLERATED_STEP_COUNT, $currentStep + self::TOLERATED_STEP_COUNT) as $timeStep) {
            if (hash_equals($this->calculate($rawSecret, $timeStep), $typedCode)) {
                $matchedStep = $timeStep;
            }
        }

        return $matchedStep;
    }
}
