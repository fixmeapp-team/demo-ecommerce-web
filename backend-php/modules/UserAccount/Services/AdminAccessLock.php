<?php

declare(strict_types=1);

namespace Modules\UserAccount\Services;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Modules\UserAccount\Enums\RoleCode;
use Modules\UserAccount\Models\AccountRole;
use Modules\UserAccount\Models\UserAccount;

/**
 * Lets one admin at a time change who gets in. Two admins could otherwise
 * remove each other at the same moment, and nobody would be left.
 *
 * As nobody can block themselves or remove their own admin role, the admin who
 * makes the change always stays: there is always at least one.
 */
final class AdminAccessLock
{
    /**
     * Call it first in the transaction, so that everything read later is current.
     */
    public function acquire(UserAccount $actingAdmin): void
    {
        AccountRole::query()->where('code', RoleCode::Admin->value)->lockForUpdate()->sole();
        $currentAdmin = $actingAdmin->fresh() ?? throw new AuthenticationException;

        // Another admin was faster.
        if ($currentAdmin->isBlocked()) {
            throw new AuthenticationException;
        }

        if (! $currentAdmin->hasRole(RoleCode::Admin)) {
            throw new AuthorizationException;
        }
    }
}
