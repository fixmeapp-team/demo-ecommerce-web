<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Controllers;

use App\Http\Controllers\BaseController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Modules\UserAccount\Actions\ConfirmPassword;
use Modules\UserAccount\Actions\EndAdminSession;
use Modules\UserAccount\Actions\StartAdminSession;
use Modules\UserAccount\Http\AdminSessionCookie;
use Modules\UserAccount\Http\Requests\ConfirmPasswordRequest;
use Modules\UserAccount\Http\Requests\LoginUserRequest;
use Modules\UserAccount\Http\Resources\AdminSessionResource;
use Modules\UserAccount\Models\AdminSession;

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
        AdminSession::requireCurrent($request->user());

        return new AdminSessionResource($request->user());
    }

    public function confirmPassword(ConfirmPasswordRequest $confirmRequest, ConfirmPassword $confirmPassword): Response
    {
        $userAccount = $confirmRequest->user();
        $confirmPassword->execute($userAccount, AdminSession::requireCurrent($userAccount), $confirmRequest->validated('password'));

        return response()->noContent();
    }

    public function endSession(Request $request, EndAdminSession $endAdminSession): Response
    {
        $endAdminSession->execute($request->user(), AdminSession::requireCurrent($request->user()));

        return response()->noContent()->withCookie(AdminSessionCookie::makeExpired());
    }
}
