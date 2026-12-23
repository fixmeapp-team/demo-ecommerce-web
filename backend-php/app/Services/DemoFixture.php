<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Database\Eloquent\Model;
use RuntimeException;

/**
 * The demo shop in contracts/fixtures/demo-shop.json, which the seeders of all
 * three backends load, so that they create the same rows.
 */
final class DemoFixture
{
    private const string FILE_PATH = '../contracts/fixtures/demo-shop.json';

    /** @var array<string, list<array<string, mixed>>>|null */
    private ?array $sectionMap = null;

    /**
     * @param  string  $sectionName  "accounts", "categories", "products" or "orders".
     * @return list<array<string, mixed>>
     */
    public function getRows(string $sectionName): array
    {
        $this->sectionMap ??= $this->readFile();

        return $this->sectionMap[$sectionName]
            ?? throw new RuntimeException("The demo fixture has no \"{$sectionName}\".");
    }

    /**
     * Creates the row with this id, or sets it back to these values. Rows keep
     * their id, so seeding twice changes nothing the second time.
     *
     * @template TModel of Model
     *
     * @param  class-string<TModel>  $modelClass
     * @param  array<string, mixed>  $attributeMap  With "id" and "created_minutes_ago".
     * @return TModel
     */
    public function saveModel(string $modelClass, array $attributeMap): Model
    {
        $createdAt = now()->subMinutes($attributeMap['created_minutes_ago']);
        unset($attributeMap['created_minutes_ago']);

        // Without scopes, a deleted demo product is found too.
        $savedModel = (new $modelClass)->newQueryWithoutScopes()->find($attributeMap['id']) ?? new $modelClass;
        $savedModel->timestamps = false;
        $savedModel->forceFill(['created_at' => $createdAt, 'updated_at' => $createdAt, ...$attributeMap])->save();

        return $savedModel;
    }

    /**
     * @return array<string, list<array<string, mixed>>>
     */
    private function readFile(): array
    {
        $fileText = file_get_contents(base_path(self::FILE_PATH));

        return json_decode((string) $fileText, true, flags: JSON_THROW_ON_ERROR);
    }
}
