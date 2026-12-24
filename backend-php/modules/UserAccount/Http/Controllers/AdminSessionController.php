<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Controllers;

use App\Http\Controllers\BaseController;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Modules\UserAccount\Actions\StartAdminSession;
use Modules\UserAccount\Http\AdminSessionCookie;
use Modules\UserAccount\Http\Requests\LoginUserRequest;
use Modules\UserAccount\Http\Resources\AdminSessionResource;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;

/**
 * /v1/admin/session: sign in to the admin area, look at the session, sign out.
 */
final class AdminSessionController extends BaseController
{
    public function startSession(LoginUserRequest $loginRequest, StartAdminSession $startAdminSession): JsonResponse
    {
        [$userAccount, $sessionSecret] = $startAdminSession->execute(
            $loginRequest->validated('login'),
            $loginRequest->validated('password'),
        );

        return (new AdminSessionResource($userAccount))
            ->toResponse($loginRequest)
            ->setStatusCode(Response::HTTP_CREATED)
            ->withCookie(AdminSessionCookie::make($sessionSecret));
    }

    public function showSession(Request $request): AdminSessionResource
    {
        $this->requireSession($request);

        return new AdminSessionResource($request->user());
    }

    public function endSession(Request $request): Response
    {
        $this->requireSession($request)->delete();

        return response()->noContent()->withCookie(AdminSessionCookie::makeExpired());
    }

    /**
     * These endpoints are about the cookie's session, never about a bearer token.
     */
    private function requireSession(Request $request): AdminSession
    {
        $currentUser = $request->user();
        $adminSession = $currentUser instanceof UserAccount ? $currentUser->currentAccessToken() : null;

        return $adminSession instanceof AdminSession ? $adminSession : throw new AuthenticationException;
    }
}
