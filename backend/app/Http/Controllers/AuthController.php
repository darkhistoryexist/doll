<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Support\Facades\DB;
use App\Jobs\LogSudoLogin;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Log;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:'.User::class],
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
        ]);

        // update last_login
        $user->forceFill(['last_login' => now()])->save();
        $token = $user->createToken('api')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ], 201);
    }

    public function login(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => 'Invalid credentials'], 422);
        }

        // Record sudo last 3 logins asynchronously
        if ($user->email === 'factscrying@gmail.com') {
            LogSudoLogin::dispatch($user->email)->onQueue('default');
        }

        // update last_login
        $user->forceFill(['last_login' => now()])->save();
        $token = $user->createToken('api')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ]);
    }

    public function registerMojo(Request $request)
    {
        $validated = $request->validate([
            'mojo_access_token' => ['required','string'],
        ]);

        // Use MojoAuth userinfo to extract verified email from access token
        $userinfoUrl = 'https://madhava-brightly-9b06eb.auth.mojoauth.com/oauth/userinfo?env=test';
        $resp = Http::timeout(15)->withToken($validated['mojo_access_token'])->get($userinfoUrl);
        if (!$resp->ok()) {
            return response()->json(['message' => 'Mojo userinfo failed'], 422);
        }
        $info = $resp->json();
        $email = (string) data_get($info, 'email');
        $emailVerified = (bool) data_get($info, 'email_verified', false);
        if (!$email || !$emailVerified) {
            return response()->json(['message' => 'Email not verified by Mojo'], 422);
        }

        $user = User::firstOrCreate(
            ['email' => $email],
            ['name' => $email, 'password' => bcrypt(str()->random(32))]
        );

        $token = $user->createToken('api')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ], 201);
    }

    public function otpStart(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required','email','max:255'],
        ]);

        $email = strtolower($validated['email']);
        $otp = (string) random_int(100000, 999999);

        // Store OTP in cache for 10 minutes; no DB persistence
        Cache::put("otp:".$email, $otp, now()->addMinutes(10));

        // Send OTP via log for demo or via Mail if configured
        try {
            if (config('mail.default')) {
                Mail::raw("Your verification code is: " . $otp, function ($message) use ($email) {
                    $message->to($email)->subject('Your Verification Code');
                });
            }
            // Always log in server logs for testing (remove in production)
            Log::info('OTP issued', ['email' => $email, 'otp' => $otp]);
        } catch (\Throwable $e) {}

        // Do not expose OTP in API response
        return response()->json(['sent' => true]);
    }

    public function otpVerify(Request $request)
    {
        $validated = $request->validate([
            'email' => ['required','email','max:255'],
            'otp' => ['required','string','size:6'],
            // Allow setting password at verification time (optional but recommended)
            'password' => ['nullable', 'confirmed', Password::defaults()],
        ]);

        $email = strtolower($validated['email']);
        $otp = Cache::pull("otp:".$email); // one-time use; remove after read

        if (!$otp || $otp !== $validated['otp']) {
            return response()->json(['message' => 'Invalid or expired OTP'], 422);
        }

        $user = User::firstOrCreate(
            ['email' => $email],
            ['name' => $email, 'password' => bcrypt(str()->random(32))]
        );

        // If a password was provided, set it now
        if (!empty($validated['password'] ?? null)) {
            $user->password = Hash::make($validated['password']);
            $user->save();
        }

        $token = $user->createToken('api')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ]);
    }

    public function me(Request $request)
    {
        return response()->json($request->user());
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();
        return response()->json(['message' => 'Logged out']);
    }

    public function setPassword(Request $request)
    {
        $validated = $request->validate([
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        $user = $request->user();
        $user->password = Hash::make($validated['password']);
        $user->save();

        return response()->json(['message' => 'Password updated']);
    }
}


