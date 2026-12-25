<?php

declare(strict_types=1);

use Illuminate\Contracts\Process\ProcessResult;
use Illuminate\Support\Facades\Process;

it('does not start with a wrong list of networks', function (string $settingName) {
    $processResult = Process::path(base_path())->env([$settingName => '10.0.0.0/99'])->run([PHP_BINARY, 'artisan', 'serve', '--port=1']);

    expect($processResult->failed())->toBeTrue()
        ->and($processResult->output().$processResult->errorOutput())->toContain($settingName)->toContain('10.0.0.0/99');
})->with(['ADMIN_ALLOWED_NETWORKS', 'TRUSTED_PROXIES']);

/** Runs a command as a production server would. A server that starts is stopped after some seconds. */
function runInProduction(string $allowedNetworks, string ...$commandParts): ProcessResult
{
    return Process::path(base_path())
        ->env(['APP_ENV' => 'production', 'ADMIN_ALLOWED_NETWORKS' => $allowedNetworks])
        ->run(['timeout', '3', PHP_BINARY, 'artisan', ...$commandParts]);
}

it('does not start in production without a decision about the networks', function () {
    $processResult = runInProduction('', 'serve', '--port=0');

    expect($processResult->failed())->toBeTrue()
        ->and($processResult->output().$processResult->errorOutput())->toContain('ADMIN_ALLOWED_NETWORKS is not set')->toContain('"any"');
});

it('starts in production with a decision', function (string $allowedNetworks) {
    $processResult = runInProduction($allowedNetworks, 'serve', '--port=0');

    expect($processResult->output().$processResult->errorOutput())->toContain('Server running')->not->toContain('ADMIN_ALLOWED_NETWORKS');
})->with(['any', '10.0.0.0/8']);

it('runs other commands without the setting, such as those that build an image', function () {
    expect(runInProduction('', 'list')->successful())->toBeTrue();
});
