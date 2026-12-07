<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Exceptions;

use Illuminate\Http\JsonResponse;
use Modules\SharedKernel\Services\FieldError;
use Modules\SharedKernel\Services\ProblemDetailRenderer;
use RuntimeException;

/**
 * Parent of every business exception. Each one names its error code and HTTP
 * status from the API contract, and is rendered as RFC 9457 problem details
 * by ProblemDetailRenderer. The message, if any, becomes "detail": it is shown
 * to users, so pass text that is safe and translated (__('...')).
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

    /**
     * Items of the problem's "errors" list. None by default.
     *
     * @return list<FieldError>
     */
    public function getFieldErrorItems(): array
    {
        return [];
    }

    /**
     * A title for this case only, such as "This order cannot be canceled now".
     * Null uses the title of the error code from lang/<locale>/problem.php.
     */
    public function getProblemTitle(): ?string
    {
        return null;
    }

    public function render(): JsonResponse
    {
        return app(ProblemDetailRenderer::class)->makeResponse(
            $this->getHttpStatus(),
            $this->getErrorCode(),
            $this->getMessage(),
            $this->getFieldErrorItems(),
            problemTitle: $this->getProblemTitle(),
        );
    }

    public function report(): void
    {
        // Expected outcome, not an error: nothing to report.
    }
}
