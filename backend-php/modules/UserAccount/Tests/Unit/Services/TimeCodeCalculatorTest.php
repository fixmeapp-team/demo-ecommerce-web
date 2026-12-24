<?php

declare(strict_types=1);

use Modules\UserAccount\Services\Base32Text;
use Modules\UserAccount\Services\TimeCodeCalculator;

it('makes the codes of RFC 6238, appendix B', function (int $unixTime, string $expectedCode) {
    expect((new TimeCodeCalculator)->calculate('12345678901234567890', intdiv($unixTime, 30)))->toBe($expectedCode);
})->with([
    [59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130'],
]);

it('reads and writes base32 as in RFC 4648', function (string $rawBytes, string $encodedText) {
    expect(Base32Text::encode($rawBytes))->toBe($encodedText)->and(Base32Text::decode(strtolower($encodedText)))->toBe($rawBytes);
})->with([['f', 'MY'], ['fo', 'MZXQ'], ['foo', 'MZXW6'], ['foob', 'MZXW6YQ'], ['fooba', 'MZXW6YTB'], ['foobar', 'MZXW6YTBOI']]);
