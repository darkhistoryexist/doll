#!/bin/sh
set -e

API="http://localhost/api"

echo REGISTER_CODE
curl -s -o /dev/null -w "%{http_code}\n" \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"name":"Demo","email":"demo@example.com","password":"password","password_confirmation":"password"}' \
  "$API/register"

echo LOGIN_JSON
curl -s \
  -H "Accept: application/json" \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@example.com","password":"password"}' \
  "$API/login"
echo


