<?php

use Tests\TestCase;

/*
| Feature tests boot the Laravel application. They live in tests/Feature for
| app-wide behaviour and in modules/<Module>/Tests/Feature for each business module.
*/
pest()->extend(TestCase::class)
    ->in('Feature', '../modules/*/Tests/Feature');
