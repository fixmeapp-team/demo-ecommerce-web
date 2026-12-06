<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Exceptions;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Parent of every business exception. Each one names its error code and HTTP
 * status from the API contract, and Laravel renders it as RFC 9457 problem
 * details. The message, if any, becomes "detail" and must be safe to show.
 *
 * Business exceptions are expected outcomes (an order in the wrong state,
 * a term still in use), so they are not reported as errors.
 */
abstract class BaseException extends RuntimeException
{
    /**
     * Stable, machine-readable code from the contract, such as "invalid_state".
     */
    abstract public function getErrorCode(): string;

    /**
     * HTTP status from the contract, such as 409.
     */
    abstract public function getHttpStatus(): int;

    public function render(): JsonResponse
    {
        $errorCode = $this->getErrorCode();
        $problemBody = [
            'type' => "/problems/{$errorCode}",
            'title' => Str::ucfirst(str_replace('_', ' ', $errorCode)),
            'status' => $this->getHttpStatus(),
            'code' => $errorCode,
        ];

        if ($this->getMessage() !== '') {
            $problemBody['detail'] = $this->getMessage();
        }

        return new JsonResponse($problemBody, $this->getHttpStatus(), [
            'Content-Type' => 'application/problem+json',
        ]);
    }

    public function report(): void
    {
        // Expected outcome, not an error: nothing to report.
    }
}
