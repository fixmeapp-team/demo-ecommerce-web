<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Controllers;

use App\Http\Controllers\BaseController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Modules\UserAccount\Actions\IssueAccessToken;
use Modules\UserAccount\Actions\RegisterCustomer;
use Modules\UserAccount\Actions\VerifyCredentials;
use Modules\UserAccount\Http\Requests\LoginUserRequest;
use Modules\UserAccount\Http\Requests\RegisterCustomerRequest;
use Modules\UserAccount\Http\Resources\AccessTokenResource;

/**
 * /v1/auth/*: sign up, sign in and sign out.
 */
final class AuthSessionController extends BaseController
{
    public function register(
        RegisterCustomerRequest $registerRequest,
        RegisterCustomer $registerCustomer,
        IssueAccessToken $issueAccessToken,
    ): JsonResponse {
        $userAccount = $registerCustomer->execute(
            $registerRequest->validated('name'),
            $registerRequest->validated('email'),
            $registerRequest->validated('password'),
            $registerRequest->validated('phone'),
        );

        return (new AccessTokenResource($issueAccessToken->execute($userAccount), $userAccount))
            ->toResponse($registerRequest)
            ->setStatusCode(Response::HTTP_CREATED);
    }

    public function login(
        LoginUserRequest $loginRequest,
        VerifyCredentials $verifyCredentials,
        IssueAccessToken $issueAccessToken,
    ): AccessTokenResource {
        $userAccount = $verifyCredentials->execute(
            $loginRequest->validated('email'),
            $loginRequest->validated('password'),
        );

        return new AccessTokenResource($issueAccessToken->execute($userAccount), $userAccount);
    }

    /**
     * Revokes the token of this request only; other devices stay signed in.
     */
    public function logout(Request $request): Response
    {
        $request->user()?->currentAccessToken()->delete();

        return response()->noContent();
    }
}
