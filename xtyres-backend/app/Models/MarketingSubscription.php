<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class MarketingSubscription extends Model
{
    protected $guarded = [];

    protected $hidden = ['phone', 'contact_hash', 'token_hash', 'management_token'];

    protected $casts = [
        'phone' => 'encrypted',
        'management_token' => 'encrypted',
        'granted_at' => 'datetime',
        'expires_at' => 'datetime',
        'withdrawn_at' => 'datetime',
    ];

    public function scopeEligible(Builder $query, string $channel): Builder
    {
        return $query->where('channel', $channel)->whereNull('withdrawn_at')
            ->whereNotNull('phone')->where('expires_at', '>', now());
    }
}
