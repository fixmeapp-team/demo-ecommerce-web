<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Modules\UserAccount\Http\Controllers\AdminSessionController;
use Modules\UserAccount\Http\Controllers\AuthSessionController;
use Modules\UserAccount\Http\Controllers\ProfileController;

Route::post('auth/register', [AuthSessionController::class, 'register'])->middleware('throttle:register')->name('auth.register');
Route::post('auth/login', [AuthSessionController::class, 'login'])->middleware('throttle:login')->name('auth.login');

Route::middleware('auth:sanctum')->group(function (): void {
    Route::post('auth/logout', [AuthSessionController::class, 'logout'])->name('auth.logout');
    Route::get('me', [ProfileController::class, 'showProfile'])->name('me.show');
    Route::patch('me', [ProfileController::class, 'updateProfile'])->name('me.update');
});

Route::prefix('admin/session')->name('admin.session.')->group(function (): void {
    Route::post('/', [AdminSessionController::class, 'startSession'])->middleware(['admin-origin', 'throttle:admin-login'])->name('start');
    Route::get('/', [AdminSessionController::class, 'showSession'])->middleware('admin')->name('show');
    Route::delete('/', [AdminSessionController::class, 'endSession'])->middleware('admin')->name('end');
});
