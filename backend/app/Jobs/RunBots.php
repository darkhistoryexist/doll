<?php

namespace App\Jobs;

use App\Models\User;
use App\Models\Trade;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;

class RunBots implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function handle(): void
    {
        $users = User::where('bot_enabled', true)->get();
        if ($users->isEmpty()) return;

        // fetch BTC price series once (for hybrid signal)
        $series = $this->fetchBtcSeries();
        if (empty($series)) return;
        $last = (float) end($series);

        foreach ($users as $user) {
            $this->runUserBot($user, $series, $last);
        }
    }

    private function fetchBtcPrice(): ?float
    {
        try {
            $resp = Http::timeout(10)->get('https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT');
            if (!$resp->ok()) return null;
            return (float) ($resp->json()['price'] ?? null);
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function fetchBtcSeries(): array
    {
        try {
            $resp = Http::timeout(10)->get('https://api.binance.com/api/v3/klines', [
                'symbol' => 'BTCUSDT',
                'interval' => '1m',
                'limit' => 60,
            ]);
            if (!$resp->ok()) return [];
            $data = $resp->json();
            $closes = [];
            foreach ($data as $k) {
                // kline array: [openTime, open, high, low, close, ...]
                $closes[] = (float) ($k[4] ?? null);
            }
            return array_values(array_filter($closes, fn($v) => $v > 0));
        } catch (\Throwable $e) {
            // fallback to single price
            $p = $this->fetchBtcPrice();
            return $p ? array_fill(0, 60, (float)$p) : [];
        }
    }

    private function runUserBot(User $user, array $series, float $lastPrice): void
    {
        // Hybrid signal based on EMA crossover, RSI, Fractal breakout, Parabolic SAR
        $signal = $this->hybridSignal($series);

        // Ensure up to 4 concurrent positions. Open batch to reach 4 when signal present.
        $openCount = Trade::where('user_id', $user->id)->whereNull('closed_at')->count();
        $target = 4;
        if ($signal !== 0 && $openCount < $target) {
            $toOpen = min($target - $openCount, 4);
            $side = $signal > 0 ? 'BUY' : 'SELL';
            for ($i = 0; $i < $toOpen; $i++) {
                $this->openTrade($user, $side, 1, $lastPrice);
            }
        }

        // Close positions on TP/SL (TP 20% of notional, SL 40%)
        $open = Trade::where('user_id', $user->id)->whereNull('closed_at')->get();
        foreach ($open as $t) {
            $notional = (float)$t->qty * (float)$t->entry_price;
            $pnl = ($lastPrice - (float)$t->entry_price) * (float)$t->qty;
            if ($t->side === 'SELL') $pnl = -$pnl;
            if ($pnl >= 0.20 * $notional || -$pnl >= 0.40 * $notional) {
                $this->closeTrade($t, $lastPrice);
            }
        }
    }

    private function openTrade(User $user, string $side, float $qty, float $price): void
    {
        Trade::create([
            'user_id' => $user->id,
            'asset' => 'sBTC',
            'side' => $side,
            'qty' => $qty,
            'entry_price' => $price,
            'opened_at' => now(),
        ]);
    }

    private function closeTrade(Trade $trade, float $price): void
    {
        $pnl = ($price - (float)$trade->entry_price) * (float)$trade->qty;
        if ($trade->side === 'SELL') $pnl = -$pnl;
        $trade->exit_price = $price;
        $trade->profit_loss = $pnl;
        $trade->closed_at = now();
        $trade->save();
    }

    // --- Indicator helpers (simple) ---
    private function sma(array $values, int $period): ?float
    {
        $n = count($values);
        if ($n < $period) return null;
        $slice = array_slice($values, -$period);
        return array_sum($slice) / $period;
    }

    private function ema(array $values, int $period): ?float
    {
        $n = count($values);
        if ($n < $period) return null;
        $k = 2 / ($period + 1);
        $ema = $this->sma(array_slice($values, 0, $period), $period);
        if ($ema === null) return null;
        for ($i = $period; $i < $n; $i++) {
            $ema = $values[$i] * $k + $ema * (1 - $k);
        }
        return $ema;
    }

    private function rsi(array $values, int $period = 14): ?float
    {
        $n = count($values);
        if ($n <= $period) return null;
        $gains = 0.0; $losses = 0.0;
        for ($i = $n - $period; $i < $n; $i++) {
            $diff = $values[$i] - $values[$i - 1];
            if ($diff > 0) $gains += $diff; else $losses += abs($diff);
        }
        $avgGain = $gains / $period;
        $avgLoss = $losses / $period;
        if ($avgLoss == 0) return 100.0;
        $rs = $avgGain / $avgLoss;
        return 100 - 100 / (1 + $rs);
    }

    private function emaCrossoverSignal(array $prices, int $fast = 9, int $slow = 20, float $thr = 0.002): int
    {
        $f = $this->ema($prices, $fast);
        $s = $this->ema($prices, $slow);
        if ($f === null || $s === null) return 0;
        if ($f > $s * (1 + $thr)) return 1;
        if ($f < $s * (1 - $thr)) return -1;
        return 0;
    }

    private function rsiSignal(array $prices, int $period = 14, float $oversold = 30, float $overbought = 70): int
    {
        $v = $this->rsi($prices, $period);
        if ($v === null) return 0;
        if ($v <= $oversold) return 1;
        if ($v >= $overbought) return -1;
        return 0;
    }

    private function fractalBreakoutSignal(array $prices, int $window = 5): int
    {
        $n = count($prices);
        if ($n < $window + 2) return 0;
        $slice = array_slice($prices, -$window);
        $last = $prices[$n - 1];
        $hi = max($slice); $lo = min($slice);
        if ($last > $hi) return 1;
        if ($last < $lo) return -1;
        return 0;
    }

    private function parabolicSarSignal(array $prices, float $step = 0.02, float $max = 0.2): int
    {
        $len = count($prices);
        if ($len < 5) return 0;
        $isLong = $prices[$len - 1] >= $prices[$len - 2];
        $ep = $isLong ? max(array_slice($prices, -5)) : min(array_slice($prices, -5));
        $af = $step;
        $sar = $prices[$len - 2];
        for ($i = $len - 4; $i < $len; $i++) {
            $sar = $sar + $af * ($ep - $sar);
            $p = $prices[$i];
            if ($isLong) {
                if ($p > $ep) { $ep = $p; $af = min($max, $af + $step); }
                if ($p < $sar) { $isLong = false; $ep = min(array_slice($prices, max(0,$i-4), 5)); $af = $step; $sar = $ep; }
            } else {
                if ($p < $ep) { $ep = $p; $af = min($max, $af + $step); }
                if ($p > $sar) { $isLong = true; $ep = max(array_slice($prices, max(0,$i-4), 5)); $af = $step; $sar = $ep; }
            }
        }
        return $isLong ? 1 : -1;
    }

    private function sentriSignal(array $prices): int
    {
        // Simplified SENTRI signal for trading integration
        // Returns -1 (sell), 0 (hold), 1 (buy) based on spoofing detection
        
        if (count($prices) < 20) return 0;
        
        // Simple spoofing detection based on price volatility and patterns
        $recentPrices = array_slice($prices, -20);
        $volatility = $this->calculateVolatility($recentPrices);
        $priceChange = $recentPrices[count($recentPrices) - 1] - $recentPrices[count($recentPrices) - 2];
        
        $avgChange = 0;
        $recent10 = array_slice($recentPrices, -10);
        for ($i = 1; $i < count($recent10); $i++) {
            $avgChange += $recent10[$i] - $recent10[$i - 1];
        }
        $avgChange /= 9;
        
        // Detect potential spoofing: sudden large price movements with high volatility
        $spoofingThreshold = $volatility * 2;
        $isPotentialSpoof = abs($priceChange) > $spoofingThreshold && 
                           abs($priceChange) > abs($avgChange) * 3;
        
        if ($isPotentialSpoof) {
            // If spoofing detected, return opposite signal to protect against manipulation
            return $priceChange > 0 ? -1 : 1; // Counter-trend signal when spoofing detected
        }
        
        return 0; // No spoofing detected, neutral signal
    }

    private function calculateVolatility(array $prices): float
    {
        if (count($prices) < 2) return 0;
        $changes = [];
        for ($i = 1; $i < count($prices); $i++) {
            $changes[] = ($prices[$i] - $prices[$i-1]) / $prices[$i-1];
        }
        $mean = array_sum($changes) / count($changes);
        $variance = 0;
        foreach ($changes as $change) {
            $variance += pow($change - $mean, 2);
        }
        $variance /= count($changes);
        return sqrt($variance);
    }

    private function hybridSignal(array $prices): int
    {
        $s1 = $this->emaCrossoverSignal($prices, 9, 20, 0.002);
        $s2 = $this->rsiSignal($prices, 14, 30, 70);
        $s3 = $this->fractalBreakoutSignal($prices, 5);
        $s4 = $this->parabolicSarSignal($prices, 0.02, 0.2);
        $s5 = $this->sentriSignal($prices);
        $votes = [$s1, $s2, $s3, $s4, $s5];
        $sum = 0;
        foreach ($votes as $v) { $sum += ($v > 0 ? 1 : ($v < 0 ? -1 : 0)); }
        if ($sum > 2) return 1; // at least 3 buys (increased threshold for 5 signals)
        if ($sum < -2) return -1; // at least 3 sells (increased threshold for 5 signals)
        return 0;
    }
}


