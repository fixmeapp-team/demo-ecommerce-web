<?php

declare(strict_types=1);

namespace Modules\SharedKernel\Services;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\SharedKernel\Http\Resources\BaseResource;

/**
 * One page of a list, in the contract's shape:
 * {"items": [...], "next_cursor": "..."|null, "has_more": bool, "total_count"?: int}.
 *
 * @template TModel of Model
 */
final readonly class CursorPage
{
    /**
     * @param  Collection<int, TModel>  $modelItems
     * @param  int|null  $totalCount  Only set when the request had include_total=true.
     */
    public function __construct(
        public Collection $modelItems,
        public ?string $nextCursor,
        public bool $hasMore,
        public ?int $totalCount = null,
    ) {}

    /**
     * @param  class-string<BaseResource>  $resourceClass  Shapes each item.
     * @return array{items: array<int, mixed>, next_cursor: string|null, has_more: bool, total_count?: int}
     */
    public function toWireArray(string $resourceClass, Request $request): array
    {
        $wireArray = [
            'items' => $resourceClass::collection($this->modelItems)->resolve($request),
            'next_cursor' => $this->nextCursor,
            'has_more' => $this->hasMore,
        ];

        if ($this->totalCount !== null) {
            $wireArray['total_count'] = $this->totalCount;
        }

        return $wireArray;
    }

    /**
     * @param  class-string<BaseResource>  $resourceClass
     */
    public function makeJsonResponse(string $resourceClass, Request $request): JsonResponse
    {
        return new JsonResponse($this->toWireArray($resourceClass, $request));
    }
}
