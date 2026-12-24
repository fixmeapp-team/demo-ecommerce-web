<?php

use App\Exceptions\BaseException;
use App\Http\Controllers\BaseController;
use App\Http\Requests\BaseRequest;
use App\Http\Resources\BaseResource;
use App\Jobs\BaseJob;
use App\Models\BaseModel;
use App\Providers\BaseServiceProvider;
use Modules\UserAccount\Models\AdminSession;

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

arch('app code uses strict types')
    ->expect('App')
    ->toUseStrictTypes();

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
    'jobs extend BaseJob' => ['*/Jobs', 'Modules\*\Jobs', BaseJob::class],
    'exceptions extend BaseException' => ['*/Exceptions', 'Modules\*\Exceptions', BaseException::class],
    'service providers extend BaseServiceProvider' => ['*/Providers', 'Modules\*\Providers', BaseServiceProvider::class],
];

foreach ($baseClassRules as $ruleName => [$folderPattern, $namespacePattern, $baseClass]) {
    if (hasModuleFolder($folderPattern)) {
        arch($ruleName)
            ->expect($namespacePattern)
            ->classes()
            ->toExtend($baseClass)
            // A row of Sanctum's table, which has its own parent class.
            ->ignoring([$baseClass, AdminSession::class]);
    } else {
        test($ruleName)->skip("No module has a {$folderPattern} folder yet.");
    }
}

// Dependencies go one way: app ← UserAccount ← ProductCatalog ← ShoppingCart ← OrderProcessing.
arch('shared code does not depend on a module')
    ->expect('App')
    ->not->toUse('Modules');

const MODULE_ORDER_ITEMS = ['UserAccount', 'ProductCatalog', 'ShoppingCart', 'OrderProcessing'];

foreach (MODULE_ORDER_ITEMS as $modulePosition => $moduleName) {
    $laterModuleItems = array_slice(MODULE_ORDER_ITEMS, $modulePosition + 1);

    if ($laterModuleItems !== []) {
        arch("{$moduleName} does not depend on later modules")
            ->expect("Modules\\{$moduleName}")
            ->not->toUse(array_map(fn (string $laterModule): string => "Modules\\{$laterModule}", $laterModuleItems));
    }
}

test('every module has its place in the dependency order', function () {
    expect(array_map(basename(...), glob(dirname(__DIR__, 2).'/modules/*', GLOB_ONLYDIR)))
        ->toEqualCanonicalizing(MODULE_ORDER_ITEMS);
});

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

/*
| Test files mirror the code they test. A test of app/<Path>/<Name>.php lives at
| tests/{Feature,Unit}/<Path>/<Name>Test.php, and a test of
| modules/<Module>/<Path>/<Name>.php at modules/<Module>/Tests/{Feature,Unit}/<Path>/<Name>Test.php.
|
| Only tests of code that has no class of its own stay at the root of a test
| suite, and they are listed here.
*/
const ROOT_TEST_FILE_ITEMS = [
    'tests/Unit/ArchitectureTest.php',      // rules for the whole code base
    'tests/Feature/ApiRoutingTest.php',     // routing in bootstrap/app.php
    'tests/Feature/CrossOriginTest.php',    // config/cors.php
    'tests/Feature/DatabaseSeederTest.php', // database/seeders
];

/**
 * Every *Test.php file whose class or file under test is missing, as
 * "test file => expected source file".
 *
 * @return array<string, string>
 */
function findUnmirroredTestFiles(): array
{
    $backendRoot = dirname(__DIR__, 2);
    $suiteFolderItems = [['tests/Feature', 'app'], ['tests/Unit', 'app']];

    foreach (glob("{$backendRoot}/modules/*", GLOB_ONLYDIR) ?: [] as $moduleFolder) {
        $moduleName = basename($moduleFolder);

        foreach (['Feature', 'Unit'] as $suiteName) {
            $suiteFolderItems[] = ["modules/{$moduleName}/Tests/{$suiteName}", "modules/{$moduleName}"];
        }
    }

    $unmirroredFileMap = [];

    foreach ($suiteFolderItems as [$suiteFolder, $sourceFolder]) {
        if (! is_dir("{$backendRoot}/{$suiteFolder}")) {
            continue;
        }

        $fileIterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator("{$backendRoot}/{$suiteFolder}", FilesystemIterator::SKIP_DOTS));

        foreach ($fileIterator as $testFile) {
            $relativeTestPath = substr($testFile->getPathname(), strlen("{$backendRoot}/{$suiteFolder}/"));

            if (! str_ends_with($relativeTestPath, 'Test.php') || in_array("{$suiteFolder}/{$relativeTestPath}", ROOT_TEST_FILE_ITEMS, true)) {
                continue;
            }

            $sourcePath = $sourceFolder.'/'.substr($relativeTestPath, 0, -strlen('Test.php')).'.php';

            if (! is_file("{$backendRoot}/{$sourcePath}")) {
                $unmirroredFileMap["{$suiteFolder}/{$relativeTestPath}"] = $sourcePath;
            }
        }
    }

    ksort($unmirroredFileMap);

    return $unmirroredFileMap;
}

test('test files sit in the same relative folder as the code they test', function () {
    expect(findUnmirroredTestFiles())->toBe([]);
});
