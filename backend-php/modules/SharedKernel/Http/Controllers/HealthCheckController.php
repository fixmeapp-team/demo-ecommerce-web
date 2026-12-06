<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Modules\SharedKernel\Enums\HealthStatus;
use Modules\SharedKernel\Services\HealthCheckResult;
use Modules\SharedKernel\Services\HealthCheckRunner;
use Symfony\Component\HttpFoundation\Response;

/**
 * GET /v1/health: readiness check, as defined in contracts/openapi.yaml.
 */
final class HealthCheckController extends BaseController
{
    public function showHealthReport(HealthCheckRunner $healthCheckRunner): JsonResponse
    {
        $resultItems = $healthCheckRunner->runAllChecks();
        $checkElements = array_map(
            fn (HealthCheckResult $checkResult): array => $checkResult->toWireArray(),
            $resultItems,
        );
        $failedCount = count(array_filter(
            $resultItems,
            fn (HealthCheckResult $checkResult): bool => $checkResult->checkStatus === HealthStatus::Fail,
        ));

        if ($failedCount === 0) {
            return $this->makeHealthResponse([
                'status' => HealthStatus::Ok->value,
                'checks' => $checkElements,
            ], Response::HTTP_OK, 'application/json');
        }

        return $this->makeHealthResponse([
            'type' => '/problems/service_unavailable',
            'title' => 'Service unavailable',
            'status' => Response::HTTP_SERVICE_UNAVAILABLE,
            'code' => 'service_unavailable',
            'detail' => $failedCount === 1 ? '1 health check failed' : "{$failedCount} health checks failed",
            'checks' => $checkElements,
        ], Response::HTTP_SERVICE_UNAVAILABLE, 'application/problem+json');
    }

    /**
     * @param  array<string, mixed>  $responseBody
     */
    private function makeHealthResponse(array $responseBody, int $statusCode, string $contentType): JsonResponse
    {
        return new JsonResponse($responseBody, $statusCode, [
            'Content-Type' => $contentType,
            'Cache-Control' => 'no-store',
        ]);
    }
}
