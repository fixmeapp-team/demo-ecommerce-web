<?php

declare(strict_types=1);

namespace App\Services;

use App\Exceptions\BaseException;
use App\Http\Middleware\AssignTraceId;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Lang;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Validator;
use Symfony\Component\HttpFoundation\File\File;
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
        'required_if' => 'required',
        'required_if_accepted' => 'required',
        'required_if_declined' => 'required',
        'required_unless' => 'required',
        'required_with' => 'required',
        'required_with_all' => 'required',
        'required_without' => 'required',
        'required_without_all' => 'required',
        'closure_validation_rule' => 'invalid_value',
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
        'list' => 'invalid_type',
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
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE,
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
        $fieldValidator = $validationError->validator instanceof Validator ? $validationError->validator : null;
        $declaredRuleMap = $fieldValidator?->getRules() ?? [];
        $fieldErrorItems = [];

        foreach ($validationError->errors() as $fieldPath => $messageItems) {
            $fieldPath = (string) $fieldPath;
            $errorCodeItems = $this->collectErrorCodeItems(
                $failedRuleMap[$fieldPath] ?? [],
                $declaredRuleMap[$fieldPath] ?? [],
                $fieldValidator?->getValue($fieldPath),
                count($messageItems),
            );

            foreach (array_values($messageItems) as $messagePosition => $errorMessage) {
                $fieldErrorItems[] = new FieldError(
                    $fieldPath,
                    $errorCodeItems[$messagePosition] ?? 'invalid_value',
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
     * The error code of each of a field's messages, in message order. Laravel
     * does not say which rule made a message: a built-in rule makes one, but a
     * rule object (Password, for example) may make several. Positions that no
     * rule can be matched to are left out, and get a generic code.
     *
     * @param  array<string, array<int, mixed>>  $failedRuleMap  Failed rule => its parameters.
     * @param  array<int, mixed>  $declaredRuleItems  Every rule of the field, passed or failed.
     * @return list<string>
     */
    private function collectErrorCodeItems(array $failedRuleMap, array $declaredRuleItems, mixed $fieldValue, int $messageCount): array
    {
        $objectRuleCount = count(array_filter(array_keys($failedRuleMap), $this->isRuleObject(...)));
        $extraMessageCount = $messageCount - count($failedRuleMap);

        if ($extraMessageCount < 0 || ($extraMessageCount > 0 && $objectRuleCount > 1)) {
            return [];
        }

        $errorCodeItems = [];

        foreach ($failedRuleMap as $ruleName => $ruleParameterItems) {
            $ruleMessageCount = $this->isRuleObject($ruleName) ? 1 + $extraMessageCount : 1;

            array_push($errorCodeItems, ...($ruleName === Password::class
                ? $this->collectPasswordCodeItems($declaredRuleItems, $fieldValue, $ruleMessageCount)
                : array_fill(0, $ruleMessageCount, $this->convertRuleToCode($ruleName, $ruleParameterItems, $declaredRuleItems, $fieldValue))));
        }

        return $errorCodeItems;
    }

    /**
     * Failed rule objects are listed by class name, built-in rules by the name
     * of their Validator method ("Min" for validateMin).
     */
    private function isRuleObject(string $ruleName): bool
    {
        return ! method_exists(Validator::class, "validate{$ruleName}");
    }

    /**
     * Password checks the length first, then letters, numbers and so on, which
     * all are "invalid_format".
     *
     * @param  array<int, mixed>  $declaredRuleItems
     * @return list<string>
     */
    private function collectPasswordCodeItems(array $declaredRuleItems, mixed $fieldValue, int $messageCount): array
    {
        $errorCodeItems = array_fill(0, $messageCount, 'invalid_format');

        if (! is_string($fieldValue)) {
            $errorCodeItems[0] = $fieldValue === null ? 'required' : 'invalid_type';

            return $errorCodeItems;
        }

        foreach ($declaredRuleItems as $declaredRule) {
            if (! $declaredRule instanceof Password) {
                continue;
            }

            ['min' => $minLength, 'max' => $maxLength] = $declaredRule->appliedRules();

            if (mb_strlen($fieldValue) < $minLength) {
                $errorCodeItems[0] = 'too_short';
            } elseif ($maxLength !== null && mb_strlen($fieldValue) > $maxLength) {
                $errorCodeItems[0] = 'too_long';
            }
        }

        return $errorCodeItems;
    }

    /**
     * @param  array<int, mixed>  $ruleParameterItems  Such as ["8", "72"] for "between:8,72".
     * @param  array<int, mixed>  $declaredRuleItems  Every rule of the field, passed or failed.
     */
    private function convertRuleToCode(string $ruleName, array $ruleParameterItems, array $declaredRuleItems, mixed $fieldValue): string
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

            return match ($snakeRuleName) {
                'min', 'gt', 'gte' => 'too_short',
                'max', 'lt', 'lte' => 'too_long',
                // Rules with a lower and an upper limit: which one was missed?
                'digits_between' => $this->compareDigitCount($fieldValue, $ruleParameterItems),
                default => $this->measureValueSize($fieldValue) < (float) ($ruleParameterItems[0] ?? 0) ? 'too_short' : 'too_long',
            };
        }

        return $snakeRuleName;
    }

    /**
     * @param  array<int, mixed>  $ruleParameterItems
     */
    private function compareDigitCount(mixed $fieldValue, array $ruleParameterItems): string
    {
        $digitText = is_scalar($fieldValue) ? (string) $fieldValue : '';

        if (preg_match('/^\d+$/', $digitText) !== 1) {
            return 'invalid_format';
        }

        return strlen($digitText) < (int) ($ruleParameterItems[0] ?? 0) ? 'too_short' : 'too_long';
    }

    /**
     * Size of a value that is not a number, measured the way Laravel does:
     * items of an array, kilobytes of a file, characters of text.
     */
    private function measureValueSize(mixed $fieldValue): float
    {
        return match (true) {
            is_array($fieldValue) => (float) count($fieldValue),
            $fieldValue instanceof File => $fieldValue->getSize() / 1024,
            is_scalar($fieldValue) => (float) mb_strlen((string) $fieldValue),
            default => 0.0,
        };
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
