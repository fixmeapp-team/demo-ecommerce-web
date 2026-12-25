<?php

declare(strict_types=1);

namespace App\Models;

/**
 * Something whose admin changes are recorded ("admin_changes" in
 * contracts/database.md). The model names the fields that may be recorded:
 * a new field is left out until it is added here, so no secret gets in by accident.
 */
interface RecordedModel
{
    /** "target_type" in the contract, such as "product". */
    public function getRecordedType(): string;

    /** What people know it by, such as an SKU. It is kept with the record. */
    public function getRecordedLabel(): string;

    /**
     * @return array<string, mixed> Field name in the API => its value now.
     */
    public function getRecordedValues(): array;
}
