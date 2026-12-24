<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Exceptions\IdempotencyKeyReusedException;
use App\Models\IdempotencyKey;
use Closure;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\DetectsConcurrencyErrors;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Throwable;

/**
 * Makes repeating a request safe: with the same Idempotency-Key header, the
 * first successful response comes back and nothing is done again. Used after
 * "auth:sanctum", as "idempotency" or, where the key is required,
 * "idempotency:required".
 *
 * The key is saved in the same database transaction as the request's own
 * changes, so neither exists without the other. A second request with the same
 * key waits on the unique index until the first one is done.
 *
 * Failed requests save nothing: after fixing the problem, the client may send
 * the same key again.
 */
final class HandleIdempotencyKey
{
    use DetectsConcurrencyErrors;

    public const string HEADER_NAME = 'Idempotency-Key';

    public const string REQUIRED_MODE = 'required';

    /** Up to 255 visible ASCII characters and spaces. */
    private const string KEY_PATTERN = '/^[\x20-\x7E]{1,255}$/D';

    private const int MAX_ATTEMPT_COUNT = 3;

    public function handle(Request $request, Closure $next, ?string $keyMode = null): Response
    {
        $idempotencyKey = $request->header(self::HEADER_NAME);

        if ($idempotencyKey === null || $idempotencyKey === '') {
            return $keyMode === self::REQUIRED_MODE
                ? throw new BadRequestHttpException(__('problem.idempotency_key_required'))
                : $next($request);
        }

        if (preg_match(self::KEY_PATTERN, $idempotencyKey) !== 1) {
            throw new BadRequestHttpException(__('problem.idempotency_key_invalid'));
        }

        $userId = $request->user()?->getAuthIdentifier() ?? throw new AuthenticationException;
        $keyAttributeMap = ['user_id' => $userId, 'idempotency_key' => $idempotencyKey];
        $requestHash = $this->makeRequestHash($request);

        for ($attemptNumber = 1; ; $attemptNumber++) {
            $storedKey = IdempotencyKey::query()->where($keyAttributeMap)->first();

            if ($storedKey !== null) {
                return $this->replayResponse($storedKey, $requestHash);
            }

            try {
                return $this->runRequest($request, $next, [...$keyAttributeMap, 'request_hash' => $requestHash]);
            } catch (UniqueConstraintViolationException $savedMeanwhile) {
                // The same request was done while this one waited: replay it.
                $lastError = $savedMeanwhile;
            } catch (Throwable $thrownError) {
                if (! $this->causedByConcurrencyError($thrownError)) {
                    throw $thrownError;
                }

                // MySQL undid one of two transactions that waited for each other.
                $lastError = $thrownError;
            }

            if ($attemptNumber >= self::MAX_ATTEMPT_COUNT) {
                throw $lastError;
            }
        }
    }

    /**
     * SHA-256 of method, path, body and, where the answer depends on it, the
     * market, one per line (contracts/database.md): the other backends must
     * find the same hash.
     */
    private function makeRequestHash(Request $request): string
    {
        $marketCode = $request->attributes->get(SetRequestMarket::ATTRIBUTE_NAME);

        return hash('sha256', implode("\n", [
            $request->method(), '/'.$request->path(), $request->getContent(), ...($marketCode === null ? [] : [$marketCode]),
        ]));
    }

    /**
     * @param  array<string, string>  $keyAttributeMap
     */
    private function runRequest(Request $request, Closure $next, array $keyAttributeMap): Response
    {
        DB::beginTransaction();

        try {
            // Takes the key. The real response replaces this one before anyone sees it.
            $savedKey = IdempotencyKey::query()->create([...$keyAttributeMap, 'response_status' => 0, 'response_body' => '{}']);
            $response = $next($request);

            // Laravel renders exceptions inside the route, so they arrive as responses.
            if ($response instanceof JsonResponse && $response->exception !== null && $this->causedByConcurrencyError($response->exception)) {
                throw $response->exception;
            }

            if (! $response->isSuccessful()) {
                DB::rollBack();

                return $response;
            }

            $savedKey->update(['response_status' => $response->getStatusCode(), 'response_body' => (string) $response->getContent()]);
            DB::commit();

            return $response;
        } catch (Throwable $thrownError) {
            DB::rollBack();

            throw $thrownError;
        }
    }

    /**
     * The first response again. What was created then is not created now, so
     * 201 becomes 200.
     */
    private function replayResponse(IdempotencyKey $storedKey, string $requestHash): JsonResponse
    {
        if (! hash_equals($storedKey->request_hash, $requestHash)) {
            throw new IdempotencyKeyReusedException;
        }

        $statusCode = $storedKey->response_status === Response::HTTP_CREATED ? Response::HTTP_OK : $storedKey->response_status;

        return JsonResponse::fromJsonString($storedKey->response_body, $statusCode);
    }
}
