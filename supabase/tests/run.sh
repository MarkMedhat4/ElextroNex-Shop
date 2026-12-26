#!/usr/bin/env bash
# Runs migrations + seed + DB tests against a THROWAWAY local Postgres (never a real Supabase project).
# Usage: PGHOST=... PGPORT=... PGUSER=postgres bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/.."
psql -q -c "drop database if exists enx_test" -c "create database enx_test"
for f in tests/00_supabase_stub.sql migrations/0001_schema.sql migrations/0002_rls.sql migrations/0003_functions.sql migrations/0004_storage.sql migrations/0005_image_import.sql migrations/0005_image_import.sql seed.sql migrations/0006_v2_core.sql migrations/0007_coupons.sql migrations/0008_services.sql migrations/0009_analytics.sql migrations/0006_v2_core.sql migrations/0007_coupons.sql migrations/0008_services.sql migrations/0009_analytics.sql migrations/0010_hardening.sql migrations/0010_hardening.sql; do psql -q -v ON_ERROR_STOP=1 -d enx_test -f "$f" >/dev/null; done
psql -q -d enx_test -c "grant all on all tables in schema public to service_role; grant execute on all functions in schema public to service_role"
psql -q -t -A -v ON_ERROR_STOP=1 -d enx_test -f tests/01_orders_rls.sql | grep -E "PASSED|ERROR"
psql -q -t -A -v ON_ERROR_STOP=1 -d enx_test -f tests/02_image_import.sql | grep -E "PASSED|ERROR"
psql -q -t -A -v ON_ERROR_STOP=1 -d enx_test -f tests/03_v2.sql | grep -E "PASSED|ERROR"
