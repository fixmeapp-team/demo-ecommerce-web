<?php

declare(strict_types=1);

namespace Modules\OrderProcessing\Providers;

use App\Providers\BaseServiceProvider;
use Illuminate\Console\Scheduling\Schedule;
use Modules\OrderProcessing\Jobs\CancelUnpaidOrders;
use Modules\OrderProcessing\Services\CustomerOrderCounter;
use Modules\UserAccount\Services\OrderCounter;

final class OrderProcessingServiceProvider extends BaseServiceProvider
{
    public function register(): void
    {
        parent::register();

        $this->app->bind(OrderCounter::class, CustomerOrderCounter::class);
    }

    public function boot(): void
    {
        parent::boot();

        // On the "sync" connection it runs in the scheduler itself, so the demo
        // needs no queue worker.
        $this->callAfterResolving(Schedule::class, function (Schedule $taskSchedule): void {
            $taskSchedule->job(new CancelUnpaidOrders, connection: 'sync')->everyMinute()->withoutOverlapping();
        });
    }
}
