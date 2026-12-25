<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\UserAccount\Http\Controllers\AdminChangeController;
use Modules\UserAccount\Http\Controllers\AdminSessionController;
use Modules\UserAccount\Http\Controllers\AdminUserController;
use Modules\UserAccount\Http\Controllers\AuthSessionController;
use Modules\UserAccount\Http\Controllers\ProfileController;
use Modules\UserAccount\Http\Controllers\TwoFactorController;

Route::post('auth/register', [AuthSessionController::class, 'register'])->middleware('throttle:register')->name('auth.register');
Route::post('auth/login', [AuthSessionController::class, 'login'])->middleware('throttle:login')->name('auth.login');

Route::middleware('auth:sanctum')->group(function (): void {
    Route::post('auth/logout', [AuthSessionController::class, 'logout'])->name('auth.logout');
    Route::get('me', [ProfileController::class, 'showProfile'])->name('me.show');
    Route::patch('me', [ProfileController::class, 'updateProfile'])->name('me.update');
});

Route::middleware('admin')->get('admin/changes', [AdminChangeController::class, 'listChanges'])->name('admin.changes.list');

Route::middleware('admin')->prefix('admin/users')->name('admin.users.')->group(function (): void {
    Route::get('/', [AdminUserController::class, 'listUsers'])->name('list');
    Route::get('{user_id}', [AdminUserController::class, 'showUser'])->whereUuid('user_id')->name('show');

    Route::middleware('recent-password')->group(function (): void {
        Route::post('{user_id}/block', [AdminUserController::class, 'blockUser'])->whereUuid('user_id')->name('block');
        Route::post('{user_id}/unblock', [AdminUserController::class, 'unblockUser'])->whereUuid('user_id')->name('unblock');
        Route::put('{user_id}/roles', [AdminUserController::class, 'changeRoles'])->whereUuid('user_id')->name('roles');
        Route::post('{user_id}/setup-code', [AdminUserController::class, 'createSetupCode'])->whereUuid('user_id')->name('setup-code');
    });
});

Route::prefix('admin/session')->name('admin.session.')->group(function (): void {
    Route::post('/', [AdminSessionController::class, 'startSession'])->middleware(['admin-origin', 'throttle:admin-login'])->name('start');
    Route::get('/', [AdminSessionController::class, 'showSession'])->middleware('admin:unfinished')->name('show');
    Route::delete('/', [AdminSessionController::class, 'endSession'])->middleware('admin:unfinished')->name('end');
    Route::post('confirm-password', [AdminSessionController::class, 'confirmPassword'])->middleware('admin')->name('confirm-password');

    Route::middleware('admin:unfinished')->group(function (): void {
        Route::post('two-factor-setup', [TwoFactorController::class, 'startSetup'])->name('two-factor.setup');
        Route::post('two-factor-setup/confirm', [TwoFactorController::class, 'confirmSetup'])->name('two-factor.confirm');
        Route::post('two-factor-code', [TwoFactorController::class, 'verifyCode'])->name('two-factor.verify');
        Route::post('recovery-code', [TwoFactorController::class, 'useRecoveryCode'])->name('recovery-code');
    });
});
