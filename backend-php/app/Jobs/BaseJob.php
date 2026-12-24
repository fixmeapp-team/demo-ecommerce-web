<?php

declare(strict_types=1);

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Parent of every job: the queue defaults they share. Never business logic.
 */
abstract class BaseJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** Seconds one run may take. */
    public int $timeout = 60;

    /**
     * Seconds to wait before each new try.
     *
     * @return list<int>
     */
    public function backoff(): array
    {
        return [10, 60];
    }

    public function failed(?Throwable $thrownError): void
    {
        Log::error('A job failed after its last try.', [
            'job' => static::class,
            'exception' => $thrownError,
        ]);
    }
}
