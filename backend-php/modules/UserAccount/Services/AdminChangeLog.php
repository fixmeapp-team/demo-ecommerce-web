<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use App\Http\Middleware\AssignTraceId;
use App\Models\RecordedModel;
use BackedEnum;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\DB;
use LogicException;
use Modules\UserAccount\Models\AdminChange;
use Modules\UserAccount\Models\UserAccount;

/**
 * Writes down what admins do. Call it in the transaction of the change, so
 * that a change without a record cannot happen.
 */
final class AdminChangeLog
{
    /**
     * The recorded fields before a change. Read them from the locked row, before it is changed.
     *
     * @return array<string, mixed>
     */
    public function readValues(RecordedModel $targetModel): array
    {
        return array_map($this->simplifyValue(...), $targetModel->getRecordedValues());
    }

    /**
     * Records "<type>.created", or "<type>.updated" when a field has changed.
     *
     * @param  array<string, mixed>|null  $oldValueMap  From readValues(), or null for something new.
     */
    public function recordSave(Model&RecordedModel $targetModel, ?array $oldValueMap): void
    {
        $changedFieldMap = $this->compareValues($oldValueMap ?? [], $this->readValues($targetModel));

        if ($oldValueMap === null || $changedFieldMap !== []) {
            $this->recordChange($oldValueMap === null ? 'created' : 'updated', $targetModel, $changedFieldMap);
        }
    }

    /**
     * Records "<type>.<verb>" with what is different from before.
     *
     * @param  array<string, mixed>  $oldValueMap
     */
    public function recordStep(string $actionVerb, Model&RecordedModel $targetModel, array $oldValueMap): void
    {
        $this->recordChange($actionVerb, $targetModel, $this->compareValues($oldValueMap, $this->readValues($targetModel)));
    }

    public function recordDelete(Model&RecordedModel $targetModel): void
    {
        $this->recordChange('deleted', $targetModel, $this->compareValues($this->readValues($targetModel), []));
    }

    /**
     * Records "admin.<verb>": something about an admin's own sign-in.
     *
     * @param  bool  $isDoneByAdmin  False when it was done on the server.
     */
    public function recordSignIn(string $actionVerb, UserAccount $userAccount, bool $isDoneByAdmin = true): void
    {
        $this->saveRecord("admin.{$actionVerb}", $userAccount, [], $isDoneByAdmin ? $userAccount->id : null);
    }

    /**
     * @param  array<string, array{old: mixed, new: mixed}>  $changedFieldMap
     */
    private function recordChange(string $actionVerb, Model&RecordedModel $targetModel, array $changedFieldMap): void
    {
        if (DB::transactionLevel() === 0) {
            throw new LogicException('An admin change must be recorded in its own transaction.');
        }

        $adminId = Auth::id();
        $this->saveRecord("{$targetModel->getRecordedType()}.{$actionVerb}", $targetModel, $changedFieldMap, $adminId === null ? null : (string) $adminId);
    }

    /**
     * @param  array<string, array{old: mixed, new: mixed}>  $changedFieldMap
     */
    private function saveRecord(string $actionName, Model&RecordedModel $targetModel, array $changedFieldMap, ?string $adminId): void
    {
        AdminChange::query()->create([
            'admin_id' => $adminId,
            'action' => $actionName,
            'target_type' => $targetModel->getRecordedType(),
            'target_id' => (string) $targetModel->getKey(),
            'target_label' => $targetModel->getRecordedLabel(),
            'changed_fields' => $changedFieldMap,
            'ip_address' => $adminId === null ? null : request()->ip(),
            'trace_id' => Context::get(AssignTraceId::CONTEXT_KEY),
        ]);
    }

    /**
     * @param  array<string, mixed>  $oldValueMap
     * @param  array<string, mixed>  $newValueMap
     * @return array<string, array{old: mixed, new: mixed}>
     */
    private function compareValues(array $oldValueMap, array $newValueMap): array
    {
        $changedFieldMap = [];

        foreach (array_keys([...$oldValueMap, ...$newValueMap]) as $fieldName) {
            $oldValue = $oldValueMap[$fieldName] ?? null;
            $newValue = $newValueMap[$fieldName] ?? null;

            // MySQL sorts the keys of JSON objects, so their order means nothing.
            $isSame = is_array($oldValue) && is_array($newValue) ? $oldValue == $newValue : $oldValue === $newValue;

            if (! $isSame) {
                $changedFieldMap[$fieldName] = ['old' => $oldValue, 'new' => $newValue];
            }
        }

        return $changedFieldMap;
    }

    private function simplifyValue(mixed $fieldValue): mixed
    {
        return $fieldValue instanceof BackedEnum ? $fieldValue->value : $fieldValue;
    }
}
