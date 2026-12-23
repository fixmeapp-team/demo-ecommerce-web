<?php

declare(strict_types=1);

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Modules\OrderProcessing\Services\OrderCodeGenerator;

uses(RefreshDatabase::class);

it('counts from 1 in each UTC month', function () {
    $codeGenerator = app(OrderCodeGenerator::class);
    $generatedCodeItems = array_map(fn (string $orderTime): string => $codeGenerator->generate(Carbon::parse($orderTime)), [
        '2026-12-31T23:59:58Z',
        '2026-12-31T23:59:59Z',
        // Already January in Vietnam, still December in UTC.
        '2027-01-01T06:59:59+07:00',
        '2027-01-01T00:00:00Z',
        '2027-01-01T00:00:01Z',
    ]);

    expect($generatedCodeItems)->toBe(['ORD-2612-0001', 'ORD-2612-0002', 'ORD-2612-0003', 'ORD-2701-0001', 'ORD-2701-0002']);
});

it('goes on after 9999', function () {
    DB::table('order_code_sequences')->insert(['period' => '2612', 'last_number' => 9999]);

    expect(app(OrderCodeGenerator::class)->generate(Carbon::parse('2026-12-15')))->toBe('ORD-2612-10000');
});
