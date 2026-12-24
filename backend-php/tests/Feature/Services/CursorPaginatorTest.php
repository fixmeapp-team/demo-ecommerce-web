<?php

declare(strict_types=1);

use App\Enums\FilterValueType;
use App\Http\Requests\ListRequest;
use App\Http\Resources\BaseResource;
use App\Models\BaseModel;
use App\Services\CursorPaginator;
use App\Services\ListFilterField;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * A probe list like the shop's product list: sortable by price, created_at
 * and name; filterable by status, price and created_at; searchable by name.
 */
final class ProbeListRequest extends ListRequest
{
    protected function getSortableFieldMap(): array
    {
        return ['price' => 'price', 'created_at' => 'created_at', 'name' => 'probe_name'];
    }

    protected function getFilterFieldMap(): array
    {
        return [
            'status' => new ListFilterField('probe_status', FilterValueType::EnumValue, ['active', 'archived']),
            'price' => new ListFilterField('price', FilterValueType::IntegerValue),
            'created_at' => new ListFilterField('created_at', FilterValueType::TimestampValue),
            'code' => new ListFilterField('probe_code', FilterValueType::TextValue),
            'parent_id' => new ListFilterField('parent_id', FilterValueType::UuidValue, isNullable: true),
        ];
    }

    protected function getSearchColumnItems(): array
    {
        return ['probe_name'];
    }
}

final class ProbeListModel extends BaseModel
{
    protected $table = 'probe_list_items';

    protected $guarded = [];
}

final class ProbeListResource extends BaseResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return ['name' => $this->resource->probe_name, 'price' => $this->resource->price];
    }
}

beforeEach(function () {
    $this->withHeader('Accept-Language', 'en');

    Schema::create('probe_list_items', function (Blueprint $probeTable) {
        $probeTable->uuid('id')->primary();
        $probeTable->string('probe_name');
        $probeTable->string('probe_status');
        $probeTable->unsignedInteger('price');
        $probeTable->string('probe_code')->nullable();
        $probeTable->uuid('parent_id')->nullable();
        $probeTable->timestamps();
    });

    // Ten rows: prices repeat (so the id must break ties), created_at one minute apart.
    $startTime = Carbon::parse('2026-12-01 08:00:00', 'UTC');

    foreach (range(1, 10) as $rowNumber) {
        Carbon::setTestNow($startTime->copy()->addMinutes($rowNumber));
        ProbeListModel::query()->create([
            'probe_name' => "Item {$rowNumber}".($rowNumber === 7 ? ' 100%_off' : ''),
            'probe_status' => $rowNumber % 3 === 0 ? 'archived' : 'active',
            'price' => ($rowNumber % 4) * 1000,
        ]);
    }

    Carbon::setTestNow();

    Route::middleware('api')->get('/v1/probe-list', fn (ProbeListRequest $listRequest, CursorPaginator $cursorPaginator) => $cursorPaginator
        ->paginate(ProbeListModel::query(), $listRequest->getListQuery())
        ->makeJsonResponse(ProbeListResource::class, $listRequest));
});

// Tests run on in-memory SQLite, but the same file also runs against MySQL.
afterEach(fn () => Schema::dropIfExists('probe_list_items'));

/**
 * Follows next_cursor until the last page and returns every row name.
 *
 * @return list<string>
 */
function readAllPages(TestCase $testCase, string $queryText): array
{
    $nameItems = [];
    $pageUrl = "/v1/probe-list?{$queryText}";

    for ($pageNumber = 1; $pageNumber <= 20; $pageNumber++) {
        $pageJson = $testCase->getJson($pageUrl)->assertOk()->json();
        array_push($nameItems, ...array_column($pageJson['items'], 'name'));

        if ($pageJson['next_cursor'] === null) {
            expect($pageJson['has_more'])->toBeFalse();

            return $nameItems;
        }

        expect($pageJson['has_more'])->toBeTrue();
        $pageUrl = "/v1/probe-list?{$queryText}&cursor=".urlencode($pageJson['next_cursor']);
    }

    throw new LogicException('The list did not end.');
}

it('returns the first page newest first by default', function () {
    $this->getJson('/v1/probe-list?limit=3')
        ->assertOk()
        ->assertJsonPath('items', [
            ['name' => 'Item 10', 'price' => 2000],
            ['name' => 'Item 9', 'price' => 1000],
            ['name' => 'Item 8', 'price' => 0],
        ])
        ->assertJsonPath('has_more', true)
        ->assertJsonMissingPath('total_count');
});

it('walks every page once, in order, with any sort', function (string $queryText, array $expectedNameItems) {
    expect(readAllPages($this, $queryText))->toBe($expectedNameItems);
})->with([
    'default sort' => ['limit=3', ['Item 10', 'Item 9', 'Item 8', 'Item 7 100%_off', 'Item 6', 'Item 5', 'Item 4', 'Item 3', 'Item 2', 'Item 1']],
    'repeated prices, ties by id' => ['limit=4&sort=price,created_at', ['Item 4', 'Item 8', 'Item 1', 'Item 5', 'Item 9', 'Item 2', 'Item 6', 'Item 10', 'Item 3', 'Item 7 100%_off']],
    'descending price' => ['limit=2&sort=-price', ['Item 7 100%_off', 'Item 3', 'Item 10', 'Item 6', 'Item 2', 'Item 9', 'Item 5', 'Item 1', 'Item 8', 'Item 4']],
    'one page' => ['limit=100&sort=created_at', ['Item 1', 'Item 2', 'Item 3', 'Item 4', 'Item 5', 'Item 6', 'Item 7 100%_off', 'Item 8', 'Item 9', 'Item 10']],
]);

it('pages 20 rows by default and accepts limits 1 to 100', function () {
    foreach (range(11, 25) as $rowNumber) {
        ProbeListModel::query()->create(['probe_name' => "Item {$rowNumber}", 'probe_status' => 'active', 'price' => 0]);
    }

    $this->getJson('/v1/probe-list')->assertOk()->assertJsonCount(20, 'items')->assertJsonPath('has_more', true);
    $this->getJson('/v1/probe-list?limit=1')->assertOk()->assertJsonCount(1, 'items');
    $this->getJson('/v1/probe-list?limit=100')->assertOk()->assertJsonCount(25, 'items')
        ->assertJsonPath('has_more', false)
        ->assertJsonPath('next_cursor', null);
});

it('neither repeats nor skips rows with equal created_at across pages', function () {
    ProbeListModel::query()->update(['created_at' => '2026-12-01 08:00:00']);
    $expectedNameItems = ProbeListModel::query()->orderByDesc('id')->pluck('probe_name')->all();

    expect(readAllPages($this, 'limit=3'))->toBe($expectedNameItems);
});

it('walks every page once when some rows have no created_at', function (string $queryText, array $expectedNameItems) {
    ProbeListModel::query()->whereIn('probe_name', ['Item 2', 'Item 5', 'Item 8'])->update(['created_at' => null]);

    expect(readAllPages($this, $queryText))->toBe($expectedNameItems);
})->with([
    'descending, nulls last' => ['limit=2', ['Item 10', 'Item 9', 'Item 7 100%_off', 'Item 6', 'Item 4', 'Item 3', 'Item 1', 'Item 8', 'Item 5', 'Item 2']],
    'ascending, nulls first' => ['limit=2&sort=created_at', ['Item 2', 'Item 5', 'Item 8', 'Item 1', 'Item 3', 'Item 4', 'Item 6', 'Item 7 100%_off', 'Item 9', 'Item 10']],
    'one row per page' => ['limit=1', ['Item 10', 'Item 9', 'Item 7 100%_off', 'Item 6', 'Item 4', 'Item 3', 'Item 1', 'Item 8', 'Item 5', 'Item 2']],
]);

it('keeps text filter values apart that are equal as numbers', function () {
    foreach (['Item 1' => '007', 'Item 2' => '7', 'Item 3' => '1e3', 'Item 4' => '1000'] as $probeName => $probeCode) {
        ProbeListModel::query()->where('probe_name', $probeName)->update(['probe_code' => $probeCode]);
    }

    expect(readAllPages($this, 'sort=created_at&filter[code]=007,7,1e3,1000,7'))->toBe(['Item 1', 'Item 2', 'Item 3', 'Item 4']);
});

it('finds rows without a value with filter[field]=null', function () {
    $parentId = '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f';
    $otherId = '01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e60';
    ProbeListModel::query()->update(['parent_id' => $otherId]);
    ProbeListModel::query()->where('probe_name', 'Item 1')->update(['parent_id' => null]);
    ProbeListModel::query()->where('probe_name', 'Item 2')->update(['parent_id' => $parentId]);

    expect(readAllPages($this, 'filter[parent_id]=null'))->toBe(['Item 1'])
        ->and(readAllPages($this, "sort=created_at&filter[parent_id]=null,{$parentId}"))->toBe(['Item 1', 'Item 2'])
        ->and(readAllPages($this, "filter[parent_id]={$parentId}"))->toBe(['Item 2']);
});

it('filters by values and ranges', function (string $queryText, array $expectedNameItems) {
    expect(readAllPages($this, "limit=2&sort=created_at&{$queryText}"))->toBe($expectedNameItems);
})->with([
    'one value' => ['filter[status]=archived', ['Item 3', 'Item 6', 'Item 9']],
    'several values' => ['filter[status]=archived,active&filter[price][gte]=3000', ['Item 3', 'Item 7 100%_off']],
    'range' => ['filter[price][gte]=1000&filter[price][lte]=2000', ['Item 1', 'Item 2', 'Item 5', 'Item 6', 'Item 9', 'Item 10']],
    'timestamp with offset' => ['filter[created_at][lte]='.urlencode('2026-12-01T15:03:00+07:00'), ['Item 1', 'Item 2', 'Item 3']],
]);

it('searches with q and treats % and _ as plain text', function () {
    expect(readAllPages($this, 'sort=created_at&q=item+1'))->toBe(['Item 1', 'Item 10'])
        ->and(readAllPages($this, 'q=100%25_'))->toBe(['Item 7 100%_off'])
        ->and(readAllPages($this, 'q=_'))->toBe(['Item 7 100%_off']);
});

it('adds total_count when asked', function () {
    $this->getJson('/v1/probe-list?limit=2&include_total=true&filter[status]=active')
        ->assertOk()
        ->assertJsonPath('total_count', 7)
        ->assertJsonCount(2, 'items');
});

it('answers wrong parameters with 400 bad_request and one error each', function (string $queryText, array $expectedErrorItems) {
    $this->getJson("/v1/probe-list?{$queryText}")
        ->assertBadRequest()
        ->assertHeader('Content-Type', 'application/problem+json')
        ->assertJsonPath('code', 'bad_request')
        ->assertJsonPath('title', 'Invalid query parameter')
        ->assertJsonPath('errors', $expectedErrorItems);
})->with([
    'not sortable' => ['sort=stock_quantity', [['field' => 'sort', 'code' => 'not_sortable', 'message' => 'Cannot sort by stock_quantity']]],
    'two minus signs' => ['sort=--price', [['field' => 'sort', 'code' => 'not_sortable', 'message' => 'Cannot sort by -price']]],
    'sorted twice' => ['sort=price,-price', [['field' => 'sort', 'code' => 'invalid_value', 'message' => 'Sort by price only once.']]],
    'not filterable' => ['filter[secret]=1', [['field' => 'filter[secret]', 'code' => 'not_filterable', 'message' => 'Cannot filter by secret']]],
    'unknown enum value' => ['filter[status]=deleted', [['field' => 'filter[status]', 'code' => 'invalid_value', 'message' => 'The value of filter[status] is not valid.']]],
    'range on a text field' => ['filter[status][gte]=active', [['field' => 'filter[status]', 'code' => 'invalid_value', 'message' => 'The value of filter[status] is not valid.']]],
    'unknown operator' => ['filter[price][like]=1', [['field' => 'filter[price][like]', 'code' => 'invalid_value', 'message' => 'The value of filter[price][like] is not valid.']]],
    'not a number' => ['filter[price][gte]=cheap', [['field' => 'filter[price][gte]', 'code' => 'invalid_value', 'message' => 'The value of filter[price][gte] is not valid.']]],
    'not a timestamp' => ['filter[created_at][gte]=yesterday', [['field' => 'filter[created_at][gte]', 'code' => 'invalid_value', 'message' => 'The value of filter[created_at][gte] is not valid.']]],
    'a day that does not exist' => ['filter[created_at][gte]=2026-02-30T00:00:00Z', [['field' => 'filter[created_at][gte]', 'code' => 'invalid_value', 'message' => 'The value of filter[created_at][gte] is not valid.']]],
    'an hour that does not exist' => ['filter[created_at][gte]=2026-02-01T24:00:00Z', [['field' => 'filter[created_at][gte]', 'code' => 'invalid_value', 'message' => 'The value of filter[created_at][gte] is not valid.']]],
    'null on a field that always has a value' => ['filter[price]=null', [['field' => 'filter[price]', 'code' => 'invalid_value', 'message' => 'The value of filter[price] is not valid.']]],
    'empty limit' => ['limit=', [['field' => 'limit', 'code' => 'invalid_value', 'message' => 'The value of limit is not valid.']]],
    'empty cursor' => ['cursor=', [['field' => 'cursor', 'code' => 'invalid_value', 'message' => 'The value of cursor is not valid.']]],
    'empty q' => ['q=', [['field' => 'q', 'code' => 'invalid_value', 'message' => 'The value of q is not valid.']]],
    'empty include_total' => ['include_total=', [['field' => 'include_total', 'code' => 'invalid_value', 'message' => 'The value of include_total is not valid.']]],
    'empty sort' => ['sort=', [['field' => 'sort', 'code' => 'invalid_value', 'message' => 'The value of sort is not valid.']]],
    'empty filter' => ['filter=', [['field' => 'filter', 'code' => 'invalid_value', 'message' => 'The value of filter is not valid.']]],
    'sort that is not UTF-8' => ['sort=%FF', [['field' => 'sort', 'code' => 'invalid_value', 'message' => 'The value of sort is not valid.']]],
    'q that is not UTF-8' => ['q=%FF', [['field' => 'q', 'code' => 'invalid_value', 'message' => 'The value of q is not valid.']]],
    'filter value that is not UTF-8' => ['filter[code]=%FF', [['field' => 'filter', 'code' => 'invalid_value', 'message' => 'The value of filter is not valid.']]],
    'filter name that is not UTF-8' => ['filter[%FF]=1', [['field' => 'filter', 'code' => 'invalid_value', 'message' => 'The value of filter is not valid.']]],
    'parameter name that is not UTF-8' => ['%FF=1', [['field' => '?', 'code' => 'invalid_value', 'message' => 'The value of ? is not valid.']]],
    'limit 0' => ['limit=0', [['field' => 'limit', 'code' => 'invalid_value', 'message' => 'limit must be a whole number from 1 to 100.']]],
    'limit 101' => ['limit=101', [['field' => 'limit', 'code' => 'invalid_value', 'message' => 'limit must be a whole number from 1 to 100.']]],
    'limit not a number' => ['limit=ten', [['field' => 'limit', 'code' => 'invalid_value', 'message' => 'limit must be a whole number from 1 to 100.']]],
    'q too long' => ['q='.str_repeat('a', 101), [['field' => 'q', 'code' => 'invalid_value', 'message' => 'q must be from 1 to 100 characters.']]],
    'include_total not a boolean' => ['include_total=yes', [['field' => 'include_total', 'code' => 'invalid_value', 'message' => 'The value of include_total is not valid.']]],
    'include on a list without relations' => ['include=owner', [['field' => 'include', 'code' => 'invalid_value', 'message' => 'Unknown parameter include']]],
    'unknown parameter' => ['page=2', [['field' => 'page', 'code' => 'invalid_value', 'message' => 'Unknown parameter page']]],
    'several mistakes' => ['sort=nope&limit=0', [
        ['field' => 'limit', 'code' => 'invalid_value', 'message' => 'limit must be a whole number from 1 to 100.'],
        ['field' => 'sort', 'code' => 'not_sortable', 'message' => 'Cannot sort by nope'],
    ]],
]);

describe('invalid cursors', function () {
    beforeEach(function () {
        $this->nextCursor = $this->getJson('/v1/probe-list?limit=2&sort=price')->json('next_cursor');
    });

    it('accepts its own cursor with the same query', function () {
        $this->getJson('/v1/probe-list?limit=2&sort=price&cursor='.urlencode($this->nextCursor))->assertOk();
    });

    it('answers 400 invalid_cursor', function (Closure $makeQueryText) {
        $this->getJson('/v1/probe-list?'.$makeQueryText($this->nextCursor))
            ->assertBadRequest()
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('code', 'invalid_cursor')
            ->assertJsonPath('title', 'This page link is no longer valid')
            ->assertJsonPath('detail', 'Start again from the first page.');
    })->with([
        'another sort' => [fn (string $cursorToken) => 'sort=-price&cursor='.urlencode($cursorToken)],
        'another filter' => [fn (string $cursorToken) => 'sort=price&filter[status]=active&cursor='.urlencode($cursorToken)],
        'another search' => [fn (string $cursorToken) => 'sort=price&q=item&cursor='.urlencode($cursorToken)],
        'changed payload' => [fn (string $cursorToken) => 'sort=price&cursor='.urlencode('x'.$cursorToken)],
        'changed signature' => [fn (string $cursorToken) => 'sort=price&cursor='.urlencode($cursorToken.'x')],
        'not a cursor' => [fn () => 'sort=price&cursor=hello'],
    ]);

    it('expires after 24 hours', function () {
        Carbon::setTestNow(Carbon::now()->addHours(25));

        $this->getJson('/v1/probe-list?limit=2&sort=price&cursor='.urlencode($this->nextCursor))
            ->assertBadRequest()
            ->assertJsonPath('code', 'invalid_cursor');

        Carbon::setTestNow();
    });
});
