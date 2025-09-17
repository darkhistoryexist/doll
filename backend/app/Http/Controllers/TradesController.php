<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Models\Trade;

class TradesController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $hours = (int) $request->query('hours', 24);
        $query = Trade::where('user_id', $user->id)->orderByDesc('opened_at');
        if ($hours > 0) {
            $query->where('opened_at', '>=', now()->subHours($hours));
        }
        return response()->json($query->limit(1000)->get());
    }

    public function open(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'asset' => 'required|string|max:32',
            'side' => 'required|in:BUY,SELL',
            'qty' => 'required|numeric|min:0.00000001',
            'entry_price' => 'required|numeric|min:0',
            'opened_at' => 'nullable|date',
        ]);
        $trade = Trade::create([
            'user_id' => $user->id,
            'asset' => $data['asset'],
            'side' => $data['side'],
            'qty' => $data['qty'],
            'entry_price' => $data['entry_price'],
            'opened_at' => $data['opened_at'] ?? now(),
        ]);
        return response()->json(['id' => $trade->id]);
    }

    public function close(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'trade_id' => 'required|integer',
            'exit_price' => 'required|numeric|min:0',
        ]);
        $trade = Trade::where('id', $data['trade_id'])->where('user_id', $user->id)->firstOrFail();
        if ($trade->closed_at) return response()->json(['ok' => true, 'already_closed' => true]);
        $pnl = ($data['exit_price'] - (float)$trade->entry_price) * (float)$trade->qty;
        if ($trade->side === 'SELL') $pnl = -$pnl;
        $trade->exit_price = $data['exit_price'];
        $trade->profit_loss = $pnl;
        $trade->closed_at = now();
        $trade->save();
        return response()->json(['ok' => true]);
    }
}


