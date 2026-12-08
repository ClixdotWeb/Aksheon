#!/bin/sh
# Starts the house on a server: brings the database up to date, fills it the first time, then serves.
set -e

mkdir -p /app/data

# The database's shape, as the code expects it (safe to run on every start)
npx prisma migrate deploy

# The first start only: the catalogue, settings and the owner account (its password is printed below,
# unless ADMIN_EMAIL and ADMIN_PASSWORD are set)
if [ ! -f /app/data/.seeded ]; then
  npx tsx prisma/seed.ts
  touch /app/data/.seeded
fi

# When ADMIN_EMAIL and ADMIN_PASSWORD are set (Coolify → Environment Variables), the Owner signs in with them
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  npx tsx scripts/set-owner-password.ts "$ADMIN_EMAIL" "$ADMIN_PASSWORD" || echo "Owner sign-in not changed (see above)"
fi

exec npm run start
