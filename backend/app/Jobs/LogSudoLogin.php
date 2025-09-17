<?php

namespace App\Jobs;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;

class LogSudoLogin implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels, InteractsWithSockets;

    public string $email;

    public function __construct(string $email)
    {
        $this->email = $email;
    }

    public function handle(): void
    {
        try {
            DB::table('sudo_login_logs')->insert(['email' => $this->email, 'created_at' => now()]);
            $ids = DB::table('sudo_login_logs')
                ->where('email', $this->email)
                ->orderByDesc('created_at')
                ->skip(3)
                ->take(PHP_INT_MAX)
                ->pluck('id');
            if ($ids->isNotEmpty()) {
                DB::table('sudo_login_logs')->whereIn('id', $ids)->delete();
            }
        } catch (\Throwable $e) {
            // best-effort logging; avoid breaking login
        }
    }
}


