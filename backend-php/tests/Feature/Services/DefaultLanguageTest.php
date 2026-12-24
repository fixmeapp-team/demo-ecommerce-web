<?php

declare(strict_types=1);

use App\Enums\LanguageCode;
use App\Services\DefaultLanguage;
use Illuminate\Support\Facades\Log;

// Without RefreshDatabase there are no tables, so nothing can be read.
it('goes on with Vietnamese when the setting cannot be read', function () {
    Log::shouldReceive('warning')->once();
    $defaultLanguage = new DefaultLanguage;

    expect($defaultLanguage->read())->toBe(LanguageCode::Vietnamese)
        ->and($defaultLanguage->read())->toBe(LanguageCode::Vietnamese);
});
