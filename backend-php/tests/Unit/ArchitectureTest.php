<?php

use App\Exceptions\BaseException;
use App\Http\Controllers\BaseController;
use App\Http\Requests\BaseRequest;
use App\Http\Resources\BaseResource;
use App\Models\BaseModel;
use App\Providers\BaseServiceProvider;

/*
| Shape rules from docs/architecture/backend-php-structure.md.
|
| Pest fails on a namespace whose folder does not exist yet, so the module rules
| below are registered only once a module has the folder; until then they show
| up as skipped tests.
*/

function hasModuleFolder(string ...$folderPatterns): bool
{
    foreach ($folderPatterns as $folderPattern) {
        if (glob(dirname(__DIR__, 2).'/modules/'.$folderPattern, GLOB_ONLYDIR) === []) {
            return false;
        }
    }

    return true;
}

arch('no debugging calls are left in application code')
    ->expect(['dd', 'dump', 'ray', 'var_dump', 'print_r'])
    ->not->toBeUsed();

arch('modules use strict types')
    ->expect('Modules')
    ->toUseStrictTypes();

// The skeleton's User model goes away with the UserAccount module (#6).
arch('app code uses strict types')
    ->expect('App')
    ->toUseStrictTypes()
    ->ignoring('App\Models\User');

arch('app controllers extend BaseController')
    ->expect('App\Http\Controllers')
    ->classes()
    ->toExtend(BaseController::class)
    ->ignoring(BaseController::class);

if (hasModuleFolder('*/Actions')) {
    arch('actions are final classes with an execute() method')
        ->expect('Modules\*\Actions')
        ->classes()
        ->toBeFinal()
        ->toHaveMethod('execute');

    arch('actions have no base class')
        ->expect('Modules\*\Actions')
        ->classes()
        ->toExtendNothing();
} else {
    test('action rules')->skip('No module has an Actions folder yet.');
}

$baseClassRules = [
    'models extend BaseModel' => ['*/Models', 'Modules\*\Models', BaseModel::class],
    'controllers extend BaseController' => ['*/Http/Controllers', 'Modules\*\Http\Controllers', BaseController::class],
    'form requests extend BaseRequest' => ['*/Http/Requests', 'Modules\*\Http\Requests', BaseRequest::class],
    'resources extend BaseResource' => ['*/Http/Resources', 'Modules\*\Http\Resources', BaseResource::class],
    'exceptions extend BaseException' => ['*/Exceptions', 'Modules\*\Exceptions', BaseException::class],
    'service providers extend BaseServiceProvider' => ['*/Providers', 'Modules\*\Providers', BaseServiceProvider::class],
];

foreach ($baseClassRules as $ruleName => [$folderPattern, $namespacePattern, $baseClass]) {
    if (hasModuleFolder($folderPattern)) {
        arch($ruleName)
            ->expect($namespacePattern)
            ->classes()
            ->toExtend($baseClass)
            ->ignoring($baseClass);
    } else {
        test($ruleName)->skip("No module has a {$folderPattern} folder yet.");
    }
}

// A module's business Services are called by its Actions only. The app-wide
// services in app/Services (health checks, paginator, translated text) have no
// business meaning and may be used anywhere.
if (hasModuleFolder('*/Services', '*/Http/Controllers')) {
    arch('controllers do not call business services directly')
        ->expect('Modules\*\Services')
        ->not->toBeUsedIn('Modules\*\Http\Controllers');
} else {
    test('controller rules')->skip('No module has both Services and Http/Controllers yet.');
}
