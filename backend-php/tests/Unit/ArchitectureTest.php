<?php

arch('no debugging calls are left in application code')
    ->expect(['dd', 'dump', 'ray', 'var_dump', 'print_r'])
    ->not->toBeUsed();

arch('modules use strict types')
    ->expect('Modules')
    ->toUseStrictTypes();
