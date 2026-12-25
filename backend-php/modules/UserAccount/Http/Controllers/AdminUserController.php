<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\UserAccount\Actions\BlockUser;
use Modules\UserAccount\Actions\ChangeUserRoles;
use Modules\UserAccount\Actions\CreateSetupCode;
use Modules\UserAccount\Actions\LoadOrderCounts;
use Modules\UserAccount\Actions\UnblockUser;
use Modules\UserAccount\Http\Requests\BlockUserRequest;
use Modules\UserAccount\Http\Requests\ListAdminUserRequest;
use Modules\UserAccount\Http\Requests\UserRolesRequest;
use Modules\UserAccount\Http\Resources\AdminUserResource;
use Modules\UserAccount\Http\Resources\SetupCodeResource;
use Modules\UserAccount\Models\UserAccount;

/**
 * /v1/admin/users: find users, block them, change their roles and let new admins in.
 */
final class AdminUserController extends BaseController
{
    public function __construct(private readonly LoadOrderCounts $loadOrderCounts) {}

    public function listUsers(ListAdminUserRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
    {
        $userBuilder = UserAccount::query()->with(['accountRoles', 'twoFactorSecret']);
        $userPage = $cursorPaginator->paginate($userBuilder, $listRequest->getListQuery());
        $this->loadOrderCounts->execute($userPage->modelItems);

        return $userPage->makeJsonResponse(AdminUserResource::class, $listRequest);
    }

    public function showUser(string $userId): AdminUserResource
    {
        return $this->makeUserResource(UserAccount::query()->findOrFail($userId));
    }

    public function blockUser(BlockUserRequest $blockRequest, BlockUser $blockUser, string $userId): AdminUserResource
    {
        return $this->makeUserResource($blockUser->execute($blockRequest->user(), $userId, $blockRequest->validated('reason')));
    }

    public function unblockUser(Request $request, UnblockUser $unblockUser, string $userId): AdminUserResource
    {
        return $this->makeUserResource($unblockUser->execute($request->user(), $userId));
    }

    public function changeRoles(UserRolesRequest $rolesRequest, ChangeUserRoles $changeUserRoles, string $userId): AdminUserResource
    {
        return $this->makeUserResource($changeUserRoles->execute($rolesRequest->user(), $userId, $rolesRequest->validated('roles')));
    }

    public function createSetupCode(Request $request, CreateSetupCode $createSetupCode, string $userId): JsonResponse
    {
        return (new SetupCodeResource($createSetupCode->execute($request->user(), $userId)))
            ->response($request)
            ->setStatusCode(JsonResponse::HTTP_CREATED)
            ->header('Cache-Control', 'no-store');
    }

    private function makeUserResource(UserAccount $userAccount): AdminUserResource
    {
        $this->loadOrderCounts->execute([$userAccount]);

        return new AdminUserResource($userAccount);
    }
}
