#!/usr/bin/env bash
# Starts vodor-backend for the Playwright run on a fresh LOCAL database
# (vodor_shop_e2e on the local Postgres) with one owner, whom e2e/seed.setup.ts
# uses to add the catalog. It never reaches Supabase: every DB setting is
# exported here, and the binaries run from this folder, so vodor-backend/.env
# is not loaded.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
backend="$here/../../vodor-backend"
db=vodor_shop_e2e

export ENV=development
export ADDR=127.0.0.1:8080
export DATABASE_URL="postgres://localhost:5432/$db?sslmode=disable"
export MIGRATE_DATABASE_URL="$DATABASE_URL"
export DB_POOLER_MODE=false
export JWT_SECRET="e2e-only-not-a-real-secret-0123456789abcdef"
# The seed acts as the admin app; the shop (pnpm preview) calls the public API.
export ADMIN_ORIGINS=http://localhost:3001
export CORS_ALLOWED_ORIGINS=http://localhost:4173
export TRUSTED_PROXIES=""

dropdb --if-exists "$db"
createdb "$db"

(cd "$backend" && go build -o "$here/.bin/" ./cmd/api ./cmd/migrate ./cmd/createowner)
cd "$here"
.bin/migrate
# Must match the owner in seed.setup.ts.
printf 'E2E Owner\nowner@e2e.test\ne2e-password-123\n' | .bin/createowner
exec .bin/api
