<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Process;

it('does not start with a wrong list of networks', function (string $settingName) {
    $processResult = Process::path(base_path())->env([$settingName => '10.0.0.0/99'])->run([PHP_BINARY, 'artisan', 'serve', '--port=1']);

    expect($processResult->failed())->toBeTrue()
        ->and($processResult->output().$processResult->errorOutput())->toContain($settingName)->toContain('10.0.0.0/99');
})->with(['ADMIN_ALLOWED_NETWORKS', 'TRUSTED_PROXIES']);
