<?php

declare(strict_types=1);

use App\Services\NetworkList;

it('knows which addresses are in it', function (string $networkText, string $ipAddress, bool $isInside) {
    expect(NetworkList::parse('SETTING', $networkText)->hasAddress($ipAddress))->toBe($isInside);
})->with([
    'first' => ['10.1.0.0/16', '10.1.0.0', true],
    'last' => ['10.1.0.0/16', '10.1.255.255', true],
    'one before' => ['10.1.0.0/16', '10.0.255.255', false],
    'one after' => ['10.1.0.0/16', '10.2.0.0', false],
    'one address' => ['203.0.113.7', '203.0.113.7', true],
    'its neighbor' => ['203.0.113.7', '203.0.113.8', false],
    'second of a list' => ['203.0.113.7, 10.0.0.0/8', '10.9.9.9', true],
    'IPv6 first' => ['2001:db8::/32', '2001:db8::', true],
    'IPv6 last' => ['2001:db8::/32', '2001:db8:ffff:ffff:ffff:ffff:ffff:ffff', true],
    'IPv6 one after' => ['2001:db8::/32', '2001:db9::', false],
    'IPv6 written differently' => ['2001:db8::1', '2001:0DB8:0:0:0:0:0:1', true],
    'IPv4 seen as IPv6' => ['10.0.0.0/8', '::ffff:10.0.0.1', true],
    'IPv4 seen as IPv6, outside' => ['10.0.0.0/8', '::ffff:11.0.0.1', false],
    'other version' => ['10.0.0.0/8', '::1', false],
    'no address' => ['10.0.0.0/8', '', false],
]);

it('refuses a wrong value and names it', function (mixed $settingValue, string $namedText) {
    expect(fn () => NetworkList::parse('SETTING', $settingValue))->toThrow(InvalidArgumentException::class, $namedText);
})->with([
    ['10.0.0.0/99', '"10.0.0.0/99"'], ['2001:db8::/129', '"2001:db8::/129"'], ['10.0.0.1, office', '"office"'], ['10.0.0.0/', '"10.0.0.0/"'],
    ['10.0.0.0/8/8', '"10.0.0.0/8/8"'], ['10.0.0.0/-1', '"10.0.0.0/-1"'], ['10.0.0', '"10.0.0"'], ['*', '"*"'], [',', '""'], ['10.0.0.1,', '""'], [' ', '""'],
    [false, 'SETTING'], [null, 'SETTING'],
]);

it('is empty only without a value', function () {
    expect(NetworkList::parse('SETTING', '')->isEmpty())->toBeTrue()
        ->and(NetworkList::parse('SETTING', '10.0.0.1')->isEmpty())->toBeFalse();
});
