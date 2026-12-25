<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Controllers;

use App\Http\Controllers\BaseController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\UserAccount\Actions\ConfirmTwoFactorSetup;
use Modules\UserAccount\Actions\StartTwoFactorSetup;
use Modules\UserAccount\Actions\UseRecoveryCode;
use Modules\UserAccount\Actions\VerifySecondStep;
use Modules\UserAccount\Http\Requests\RecoveryCodeRequest;
use Modules\UserAccount\Http\Requests\SetupCodeRequest;
use Modules\UserAccount\Http\Requests\TimeCodeRequest;
use Modules\UserAccount\Http\Resources\AdminSessionResource;
use Modules\UserAccount\Models\AdminSession;
use Modules\UserAccount\Models\UserAccount;

/**
 * The second step of signing in to the admin area: its setup, codes and recovery codes.
 */
final class TwoFactorController extends BaseController
{
    /** Shown in the authenticator app, above the account's email. */
    private const string ISSUER_NAME = 'Demo Shop';

    /** These answers hold secrets, which nothing on the way may keep. */
    private const array NO_STORE_HEADER = ['Cache-Control' => 'no-store'];

    public function startSetup(SetupCodeRequest $codeRequest, StartTwoFactorSetup $startSetup): JsonResponse
    {
        [$userAccount, $adminSession] = $this->readSignIn($codeRequest);
        $secretText = $startSetup->execute($userAccount, $adminSession, $codeRequest->validated('setup_code'));

        return new JsonResponse([
            'secret' => $secretText,
            'otpauth_uri' => sprintf(
                'otpauth://totp/%s:%s?secret=%s&issuer=%1$s&algorithm=SHA1&digits=6&period=30',
                rawurlencode(self::ISSUER_NAME),
                rawurlencode($userAccount->email),
                $secretText,
            ),
        ], headers: self::NO_STORE_HEADER);
    }

    public function confirmSetup(TimeCodeRequest $codeRequest, ConfirmTwoFactorSetup $confirmSetup): JsonResponse
    {
        [$userAccount, $adminSession] = $this->readSignIn($codeRequest);
        $recoveryCodeItems = $confirmSetup->execute($userAccount, $adminSession, $codeRequest->validated('code'));

        return new JsonResponse([
            'session' => new AdminSessionResource($userAccount),
            'recovery_codes' => $recoveryCodeItems,
        ], headers: self::NO_STORE_HEADER);
    }

    public function verifyCode(TimeCodeRequest $codeRequest, VerifySecondStep $verifySecondStep): AdminSessionResource
    {
        [$userAccount, $adminSession] = $this->readSignIn($codeRequest);
        $verifySecondStep->execute($userAccount, $adminSession, $codeRequest->validated('code'));

        return new AdminSessionResource($userAccount);
    }

    public function useRecoveryCode(RecoveryCodeRequest $codeRequest, UseRecoveryCode $useRecoveryCode): AdminSessionResource
    {
        [$userAccount, $adminSession] = $this->readSignIn($codeRequest);
        $useRecoveryCode->execute($userAccount, $adminSession, $codeRequest->validated('recovery_code'));

        return new AdminSessionResource($userAccount);
    }

    /**
     * @return array{UserAccount, AdminSession}
     */
    private function readSignIn(Request $request): array
    {
        /** @var UserAccount $userAccount */
        $userAccount = $request->user();

        return [$userAccount, AdminSession::requireCurrent($userAccount)];
    }
}
