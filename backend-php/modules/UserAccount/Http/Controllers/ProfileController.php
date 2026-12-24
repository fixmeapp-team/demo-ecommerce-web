<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Controllers;

use App\Http\Controllers\BaseController;
use Illuminate\Container\Attributes\CurrentUser;
use Modules\UserAccount\Actions\UpdateProfile;
use Modules\UserAccount\Http\Requests\UpdateProfileRequest;
use Modules\UserAccount\Http\Resources\UserAccountResource;
use Modules\UserAccount\Models\UserAccount;

/**
 * /v1/me: the signed-in user's own account.
 */
final class ProfileController extends BaseController
{
    public function showProfile(#[CurrentUser] UserAccount $currentUser): UserAccountResource
    {
        return new UserAccountResource($currentUser);
    }

    public function updateProfile(UpdateProfileRequest $updateRequest, UpdateProfile $updateProfile, #[CurrentUser] UserAccount $currentUser): UserAccountResource
    {
        return new UserAccountResource($updateProfile->execute($currentUser, $updateRequest->getAttributeMap()));
    }
}
