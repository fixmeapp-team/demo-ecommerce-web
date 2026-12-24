<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Services;

use DateTimeInterface;
use DateTimeZone;
use Illuminate\Support\Facades\DB;

/**
 * Makes order codes, ORD-YYMM-NNNN, counted per UTC month. Call it inside the
 * order's transaction: the counter's row stays locked until the end, so the
 * three backends never give the same number twice, and a failed order gives
 * its number back.
 */
final class OrderCodeGenerator
{
    public function generate(DateTimeInterface $orderTime): string
    {
        $periodCode = \DateTimeImmutable::createFromInterface($orderTime)->setTimezone(new DateTimeZone('UTC'))->format('ym');

        DB::table('order_code_sequences')->upsert(
            [['period' => $periodCode, 'last_number' => 1]],
            ['period'],
            ['last_number' => DB::raw('order_code_sequences.last_number + 1')],
        );
        $lastNumber = (int) DB::table('order_code_sequences')->where('period', $periodCode)->value('last_number');

        return sprintf('ORD-%s-%04d', $periodCode, $lastNumber);
    }
}
