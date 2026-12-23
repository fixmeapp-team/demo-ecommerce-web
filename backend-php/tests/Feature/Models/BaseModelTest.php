<?php

declare(strict_types=1);

use App\Models\BaseModel;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

describe('BaseModel', function () {
    beforeEach(function () {
        Schema::create('probe_items', function (Blueprint $probeTable) {
            $probeTable->uuid('id')->primary();
            $probeTable->string('probe_name');
            $probeTable->timestamps();
        });

        $this->probeModel = new class extends BaseModel
        {
            protected $table = 'probe_items';

            protected $guarded = [];
        };
    });

    afterEach(fn () => Schema::dropIfExists('probe_items'));

    it('gives new rows a UUID v7 primary key', function () {
        $savedItem = $this->probeModel->newInstance(['probe_name' => 'first']);
        $savedItem->save();

        expect(Str::isUuid($savedItem->getKey()))->toBeTrue()
            ->and($savedItem->getKey()[14])->toBe('7')
            ->and($savedItem->getIncrementing())->toBeFalse();
    });

    it('serializes dates as RFC 3339 in UTC with Z', function () {
        config(['app.timezone' => 'Asia/Ho_Chi_Minh']);
        date_default_timezone_set('Asia/Ho_Chi_Minh');
        Carbon::setTestNow(Carbon::parse('2026-12-05 15:30:00', 'Asia/Ho_Chi_Minh'));

        $savedItem = $this->probeModel->newInstance(['probe_name' => 'dated']);
        $savedItem->save();

        expect($savedItem->toArray()['created_at'])->toBe('2026-12-05T08:30:00Z');

        Carbon::setTestNow();
        date_default_timezone_set('UTC');
    });
});
