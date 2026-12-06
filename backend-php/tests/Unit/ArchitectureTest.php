<?php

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

if (hasModuleFolder('*/Services', '*/Http/Controllers')) {
    arch('controllers do not call services directly')
        ->expect('Modules\*\Services')
        ->not->toBeUsedIn('Modules\*\Http\Controllers');
} else {
    test('controller rules')->skip('No module has both Services and Http/Controllers yet.');
}
