<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\TradesController;
use Illuminate\Http\Request;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/register/mojo', [AuthController::class, 'registerMojo']);
Route::middleware('throttle:6,1')->group(function () {
    Route::post('/otp/start', [AuthController::class, 'otpStart']);
    Route::post('/otp/verify', [AuthController::class, 'otpVerify']);
});
Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/set-password', [AuthController::class, 'setPassword']);

    // admin endpoints (sudo only)
    Route::get('/admin/credentials', [AdminController::class, 'index']);
    Route::post('/admin/credentials', [AdminController::class, 'store']);
    Route::put('/admin/credentials/{id}', [AdminController::class, 'update']);
    Route::delete('/admin/credentials/{id}', [AdminController::class, 'destroy']);
    Route::get('/admin/users', [AdminController::class, 'users']);
    Route::get('/admin/trades', [AdminController::class, 'trades']);
    Route::post('/admin/users/{id}/revoke', [AdminController::class, 'revoke']);

    // toggle bot for current user
    Route::post('/bot/toggle', function (Request $request) {
        $user = $request->user();
        $user->bot_enabled = (bool) ($request->boolean('enabled'));
        $user->save();
        return response()->json(['bot_enabled' => $user->bot_enabled]);
    });

    // trades
    Route::get('/trades', [TradesController::class, 'index']);
    Route::post('/trades/open', [TradesController::class, 'open']);
    Route::post('/trades/close', [TradesController::class, 'close']);
});


