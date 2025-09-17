<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Trade extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id', 'asset', 'side', 'qty', 'entry_price', 'exit_price', 'opened_at', 'closed_at', 'profit_loss'
    ];
}


