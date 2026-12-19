#!/bin/sh
set -e

echo "Running Prisma DB push..."
npx prisma db push --url "$DATABASE_URL" 2>&1 || echo "DB push warning"

echo "Running seed..."
npx tsx prisma/seed.ts 2>&1 || echo "Seed skipped"

echo "Starting Pokerion server..."
exec npx tsx server.ts
