#!/usr/bin/env bash
# scripts/reset-db.sh — Reset and reseed development database
set -e

if [ "$NODE_ENV" = "production" ]; then
  echo "❌ Cannot reset database in production!"
  exit 1
fi

echo "⚠️  WARNING: This will DELETE all data!"
read -p "Type 'yes' to confirm: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  echo "Aborted."
  exit 0
fi

echo "🗑️  Resetting database..."
npx prisma migrate reset --force

echo "🌱 Reseeding..."
npm run seed

echo "✅ Database reset complete!"
