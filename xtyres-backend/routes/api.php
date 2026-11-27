<?php

use App\Http\Controllers\Api\PrivacyController;
use App\Http\Controllers\Api\StorefrontController;
use Illuminate\Support\Facades\Route;

Route::prefix('storefront')->group(function () {
    Route::get('bootstrap', [StorefrontController::class, 'bootstrap']);
    Route::get('home', [StorefrontController::class, 'home']);
    Route::get('catalog', [StorefrontController::class, 'catalog']);
    Route::get('products/{productKey}', [StorefrontController::class, 'product']);
    Route::get('search', [StorefrontController::class, 'search']);
    Route::get('settings', [StorefrontController::class, 'settings']);
    Route::post('orders', [StorefrontController::class, 'storeOrder'])->middleware('throttle:10,1');
    Route::post('privacy/choices', [PrivacyController::class, 'choices'])->middleware('throttle:30,1');
    Route::post('marketing/lookup', [PrivacyController::class, 'lookup'])->middleware('throttle:30,1');
    Route::post('marketing/withdraw', [PrivacyController::class, 'withdraw'])->middleware('throttle:30,1');
});
