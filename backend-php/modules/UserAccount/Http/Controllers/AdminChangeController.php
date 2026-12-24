<?php

declare(strict_types=1);

namespace Modules\UserAccount\Http\Controllers;

use App\Http\Controllers\BaseController;
use App\Services\CursorPaginator;
use Illuminate\Http\JsonResponse;
use Modules\UserAccount\Http\Requests\ListAdminChangeRequest;
use Modules\UserAccount\Http\Resources\AdminChangeResource;
use Modules\UserAccount\Models\AdminChange;

/**
 * /v1/admin/changes: what admins did. Reading is all that the API offers.
 */
final class AdminChangeController extends BaseController
{
    public function listChanges(ListAdminChangeRequest $listRequest, CursorPaginator $cursorPaginator): JsonResponse
    {
        return $cursorPaginator->paginate(AdminChange::query()->with('adminAccount'), $listRequest->getListQuery())
            ->makeJsonResponse(AdminChangeResource::class, $listRequest);
    }
}
