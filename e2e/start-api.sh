#!/usr/bin/env bash
# Starts vodor-backend for the Playwright run on a fresh LOCAL database
# (vodor_e2e on the local Postgres) and seeds one owner. It never reaches
# Supabase: every DB setting is exported here, and the binaries run from this
# folder, so vodor-backend/.env is not loaded.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
backend="$here/../../vodor-backend"
db=vodor_e2e

export ENV=development
export ADDR=127.0.0.1:8080
export DATABASE_URL="postgres://localhost:5432/$db?sslmode=disable"
export MIGRATE_DATABASE_URL="$DATABASE_URL"
export DB_POOLER_MODE=false
export JWT_SECRET="e2e-only-not-a-real-secret-0123456789abcdef"
export ADMIN_ORIGINS=http://localhost:3001
export CORS_ALLOWED_ORIGINS=http://localhost:3001
export TRUSTED_PROXIES=""
# Image uploads go to e2e/fake-storage.mjs, never to the real bucket.
export SUPABASE_URL=http://127.0.0.1:8091
export SUPABASE_SECRET_KEY=e2e-fake-secret

dropdb --if-exists "$db"
createdb "$db"

(cd "$backend" && go build -o "$here/.bin/" ./cmd/api ./cmd/migrate ./cmd/createowner)
cd "$here"
.bin/migrate
# Must match the owners in auth.spec.ts and staff.spec.ts. Two, because
# auth.spec's logout revokes every session of its owner.
printf 'E2E Owner\nowner@e2e.test\ne2e-password-123\n' | .bin/createowner
printf 'E2E Staff Owner\nstaff-owner@e2e.test\ne2e-password-123\n' | .bin/createowner
exec .bin/api
