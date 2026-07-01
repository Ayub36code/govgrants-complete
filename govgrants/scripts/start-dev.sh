#!/usr/bin/env bash
# scripts/start-dev.sh — Start development environment
set -e

echo "🏛️  GovGrants — Starting Development Environment"
echo "=================================================="

# Check .env exists
if [ ! -f .env ]; then
  echo "⚠️  .env not found. Copying from .env.example..."
  cp .env.example .env
  echo "✅ .env created — please fill in your secrets before continuing"
  exit 1
fi

# Start Docker services (DB + Redis only)
echo "🐳 Starting PostgreSQL and Redis..."
docker compose up -d postgres redis

# Wait for DB
echo "⏳ Waiting for database to be ready..."
until docker compose exec -T postgres pg_isready -U govgrants > /dev/null 2>&1; do
  sleep 1
done
echo "✅ Database ready"

# Generate Prisma client
echo "⚙️  Generating Prisma client..."
npm run prisma:generate

# Run migrations
echo "🗄️  Running migrations..."
npm run prisma:migrate

# Seed
echo "🌱 Seeding database..."
npm run seed

# Start app
echo ""
echo "🚀 Starting NestJS API..."
echo "   API:     http://localhost:3000/api"
echo "   Swagger: http://localhost:3000/api/docs"
echo ""
npm run start:dev
