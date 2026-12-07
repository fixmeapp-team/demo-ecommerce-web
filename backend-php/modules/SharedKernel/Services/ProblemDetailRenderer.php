<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Lang;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Validator;
use Modules\SharedKernel\Exceptions\BaseException;
use Modules\SharedKernel\Http\Middleware\AssignTraceId;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Turns every error into RFC 9457 problem details, the one error shape of the
 * API contract: {type, title, status, code, detail?, errors?, trace_id?}.
 *
 * - Business exceptions (BaseException) bring their own code, status and detail.
 * - Validation errors become 422 validation_failed with one item per failed rule.
 * - HTTP errors (404, 405, 429 …) get the contract's code for their status.
 * - Anything else is a 500 internal_error that only shows a trace_id: the
 *   cause is in the logs, never in the response (except with APP_DEBUG on).
 *
 * Titles and messages are in the request language (SetRequestLanguage).
 */
final class ProblemDetailRenderer
{
    public const string CONTENT_TYPE = 'application/problem+json';

    /**
     * The contract's error code for each HTTP status Laravel or Symfony may
     * raise by themselves. Other 4xx statuses use the words of their status
     * text ("payload_too_large"); other 5xx are internal_error.
     */
    public const array STATUS_CODE_MAP = [
        Response::HTTP_BAD_REQUEST => 'bad_request',
        Response::HTTP_UNAUTHORIZED => 'unauthenticated',
        Response::HTTP_FORBIDDEN => 'forbidden',
        Response::HTTP_NOT_FOUND => 'not_found',
        Response::HTTP_METHOD_NOT_ALLOWED => 'method_not_allowed',
        Response::HTTP_UNPROCESSABLE_ENTITY => 'validation_failed',
        Response::HTTP_TOO_MANY_REQUESTS => 'rate_limited',
        Response::HTTP_SERVICE_UNAVAILABLE => 'service_unavailable',
    ];

    /**
     * Field error codes for Laravel's validation rules, where the contract's
     * name differs from the rule's own name in snake case.
     */
    public const array RULE_CODE_MAP = [
        'email' => 'invalid_email',
        'exists' => 'not_found',
        'regex' => 'invalid_format',
        'not_regex' => 'invalid_format',
        'unique' => 'already_taken',
        'url' => 'invalid_url',
        'uuid' => 'invalid_format',
        'date' => 'invalid_format',
        'in' => 'invalid_value',
        'not_in' => 'invalid_value',
        'enum' => 'invalid_value',
        'string' => 'invalid_type',
        'integer' => 'invalid_type',
        'numeric' => 'invalid_type',
        'boolean' => 'invalid_type',
        'array' => 'invalid_type',
    ];

    /**
     * Problem details for any exception, or null for the few that already are a
     * response (HttpResponseException), which Laravel then returns as they are.
     */
    public function renderException(Throwable $thrownError): ?JsonResponse
    {
        return match (true) {
            $thrownError instanceof HttpResponseException => null,
            $thrownError instanceof BaseException => $thrownError->render(),
            $thrownError instanceof ValidationException => $this->renderValidationException($thrownError),
            $thrownError instanceof AuthenticationException => $this->makeResponse(Response::HTTP_UNAUTHORIZED),
            $thrownError instanceof HttpExceptionInterface => $this->renderHttpException($thrownError),
            default => $this->renderInternalError($thrownError),
        };
    }

    /**
     * Problem details built by hand, for errors that are not exceptions (the
     * failed health check, for example).
     *
     * @param  list<FieldError>  $fieldErrorItems
     * @param  array<string, string>  $headerMap
     * @param  array<string, mixed>  $extensionMap  Extra members, such as "checks".
     */
    public function makeResponse(
        int $statusCode,
        ?string $errorCode = null,
        ?string $detailText = null,
        array $fieldErrorItems = [],
        array $headerMap = [],
        array $extensionMap = [],
        ?string $problemTitle = null,
    ): JsonResponse {
        $errorCode ??= $this->findStatusErrorCode($statusCode);
        $problemBody = [
            'type' => "/problems/{$errorCode}",
            'title' => $problemTitle ?? $this->findProblemTitle($errorCode),
            'status' => $statusCode,
            'code' => $errorCode,
        ];

        if ($detailText !== null && $detailText !== '') {
            $problemBody['detail'] = $detailText;
        }

        if ($fieldErrorItems !== []) {
            $problemBody['errors'] = array_map(
                fn (FieldError $fieldError): array => $fieldError->toWireArray(),
                $fieldErrorItems,
            );
        }

        if ($statusCode >= Response::HTTP_INTERNAL_SERVER_ERROR && $errorCode === 'internal_error') {
            $problemBody['trace_id'] = $this->findTraceId();
        }

        return new JsonResponse(
            [...$problemBody, ...$extensionMap],
            $statusCode,
            [...$headerMap, 'Content-Type' => self::CONTENT_TYPE],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
        );
    }

    /**
     * The title for an error code in the request language. Codes with no
     * translation fall back to their words: "invalid_state" → "Invalid state".
     */
    public function findProblemTitle(string $errorCode): string
    {
        $translationKey = "problem.titles.{$errorCode}";

        if (Lang::has($translationKey)) {
            return (string) __($translationKey);
        }

        return Str::ucfirst(str_replace('_', ' ', $errorCode));
    }

    /**
     * One field error per failed rule, in the order the rules are declared.
     *
     * @return list<FieldError>
     */
    public function collectFieldErrorItems(ValidationException $validationError): array
    {
        $failedRuleMap = $validationError->validator->failed();
        $declaredRuleMap = $validationError->validator instanceof Validator ? $validationError->validator->getRules() : [];
        $fieldErrorItems = [];

        foreach ($validationError->errors() as $fieldPath => $messageItems) {
            $ruleNameItems = array_keys($failedRuleMap[$fieldPath] ?? []);

            foreach (array_values($messageItems) as $messagePosition => $errorMessage) {
                $ruleName = $ruleNameItems[$messagePosition] ?? null;
                $fieldErrorItems[] = new FieldError(
                    (string) $fieldPath,
                    $ruleName === null ? 'invalid_value' : $this->convertRuleToCode($ruleName, $declaredRuleMap[$fieldPath] ?? []),
                    (string) $errorMessage,
                );
            }
        }

        return $fieldErrorItems;
    }

    private function renderValidationException(ValidationException $validationError): JsonResponse
    {
        $fieldErrorItems = $this->collectFieldErrorItems($validationError);
        $invalidFieldCount = count(array_unique(array_map(
            fn (FieldError $fieldError): string => $fieldError->fieldPath,
            $fieldErrorItems,
        )));

        return $this->makeResponse(
            Response::HTTP_UNPROCESSABLE_ENTITY,
            'validation_failed',
            trans_choice('problem.invalid_field_count', $invalidFieldCount),
            $fieldErrorItems,
        );
    }

    private function renderHttpException(HttpExceptionInterface $httpError): JsonResponse
    {
        $statusCode = $httpError->getStatusCode();

        if ($statusCode >= Response::HTTP_INTERNAL_SERVER_ERROR && $statusCode !== Response::HTTP_SERVICE_UNAVAILABLE) {
            return $this->renderInternalError($httpError);
        }

        // Framework messages are in English and may name internals ("No query
        // results for model [...]"), so only 400s, which our own middleware
        // raises with a translated message, keep theirs.
        $detailText = $statusCode === Response::HTTP_BAD_REQUEST ? $httpError->getMessage() : null;

        /** @var array<string, string> $headerMap */
        $headerMap = $httpError->getHeaders();

        return $this->makeResponse($statusCode, detailText: $detailText, headerMap: $headerMap);
    }

    private function renderInternalError(Throwable $thrownError): JsonResponse
    {
        $detailText = config('app.debug') === true
            ? $thrownError::class.': '.$thrownError->getMessage()
            : null;

        return $this->makeResponse(Response::HTTP_INTERNAL_SERVER_ERROR, 'internal_error', $detailText);
    }

    private function findStatusErrorCode(int $statusCode): string
    {
        if (isset(self::STATUS_CODE_MAP[$statusCode])) {
            return self::STATUS_CODE_MAP[$statusCode];
        }

        if ($statusCode >= Response::HTTP_INTERNAL_SERVER_ERROR) {
            return 'internal_error';
        }

        return Str::snake(str_replace(['-', "'"], ' ', Response::$statusTexts[$statusCode] ?? 'bad request'));
    }

    /**
     * @param  array<int, mixed>  $declaredRuleItems  Every rule of the field, passed or failed.
     */
    private function convertRuleToCode(string $ruleName, array $declaredRuleItems): string
    {
        $snakeRuleName = Str::snake(class_basename($ruleName));

        if (isset(self::RULE_CODE_MAP[$snakeRuleName])) {
            return self::RULE_CODE_MAP[$snakeRuleName];
        }

        // Size rules: "too_short" or "too_long" for text, "out_of_range" for numbers.
        if (in_array($snakeRuleName, ['min', 'max', 'between', 'size', 'gt', 'gte', 'lt', 'lte', 'digits_between'], true)) {
            if ($this->hasNumericRule($declaredRuleItems)) {
                return 'out_of_range';
            }

            return in_array($snakeRuleName, ['min', 'gt', 'gte'], true) ? 'too_short' : 'too_long';
        }

        return $snakeRuleName;
    }

    /**
     * Laravel measures a field as a number only when it has one of these rules;
     * the code follows the same logic.
     *
     * @param  array<int, mixed>  $declaredRuleItems
     */
    private function hasNumericRule(array $declaredRuleItems): bool
    {
        foreach ($declaredRuleItems as $declaredRule) {
            if (is_string($declaredRule) && in_array(strtolower(explode(':', $declaredRule)[0]), ['numeric', 'integer', 'decimal'], true)) {
                return true;
            }
        }

        return false;
    }

    private function findTraceId(): string
    {
        $traceId = Context::get(AssignTraceId::CONTEXT_KEY);

        if (is_string($traceId) && $traceId !== '') {
            return $traceId;
        }

        $traceId = AssignTraceId::makeTraceId();
        Context::add(AssignTraceId::CONTEXT_KEY, $traceId);

        return $traceId;
    }
}
