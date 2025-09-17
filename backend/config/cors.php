<?php

return [

	'paths' => ['api/*', 'sanctum/csrf-cookie'],

	'allowed_methods' => ['*'],

	'allowed_origins' => [env('FRONTEND_URL', 'http://localhost:5173'), env('APP_URL', 'http://localhost:8080')],

	'allowed_origins_patterns' => [],

	'allowed_headers' => ['Content-Type', 'X-Requested-With', 'Accept', 'Origin', 'Authorization'],

	'exposed_headers' => [],

	'max_age' => 0,

	'supports_credentials' => false,

];
