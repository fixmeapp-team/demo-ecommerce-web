<?php

declare(strict_types=1);

namespace Modules\ProductCatalog\Http\Controllers;

use App\Enums\LanguageCode;
use App\Http\Controllers\BaseController;
use App\Models\ShopSetting;
use Modules\ProductCatalog\Actions\ChangeShopSettings;
use Modules\ProductCatalog\Http\Requests\UpdateShopSettingsRequest;
use Modules\ProductCatalog\Http\Resources\ShopSettingResource;

/**
 * /v1/admin/settings. The routes let admins in only (admin).
 */
final class AdminShopSettingController extends BaseController
{
    public function showSettings(): ShopSettingResource
    {
        return new ShopSettingResource(ShopSetting::query()->sole());
    }

    public function updateSettings(UpdateShopSettingsRequest $updateRequest, ChangeShopSettings $changeShopSettings): ShopSettingResource
    {
        return new ShopSettingResource(
            $changeShopSettings->execute(LanguageCode::from($updateRequest->validated('default_language'))),
        );
    }
}
