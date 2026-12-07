<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Modules\SharedKernel\Enums\HealthStatus;
use Modules\SharedKernel\Services\HealthCheckResult;
use Modules\SharedKernel\Services\HealthCheckRunner;
use Modules\SharedKernel\Services\ProblemDetailRenderer;
use Symfony\Component\HttpFoundation\Response;

/**
 * GET /v1/health: readiness check, as defined in contracts/openapi.yaml.
 */
final class HealthCheckController extends BaseController
{
    public function showHealthReport(
        HealthCheckRunner $healthCheckRunner,
        ProblemDetailRenderer $problemDetailRenderer,
    ): JsonResponse {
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
            return new JsonResponse([
                'status' => HealthStatus::Ok->value,
                'checks' => $checkElements,
            ], Response::HTTP_OK, ['Cache-Control' => 'no-store']);
        }

        $failedDetail = trans_choice('problem.failed_health_check_count', $failedCount);

        return $problemDetailRenderer->makeResponse(
            Response::HTTP_SERVICE_UNAVAILABLE,
            'service_unavailable',
            $failedDetail,
            headerMap: ['Cache-Control' => 'no-store'],
            extensionMap: ['checks' => $checkElements],
        );
    }
}
