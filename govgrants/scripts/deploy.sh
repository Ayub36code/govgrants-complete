#!/usr/bin/env bash
# scripts/deploy.sh — Production deployment
set -e

echo "🚀 GovGrants — Production Deployment"
echo "======================================"

# Ensure we're on main branch
BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$BRANCH" != "main" ]; then
  echo "❌ Must deploy from main branch (currently on: $BRANCH)"
  exit 1
fi

# Check .env exists
if [ ! -f .env ]; then
  echo "❌ .env not found!"
  exit 1
fi

echo "📦 Building Docker image..."
docker compose build --no-cache api

echo "🔄 Running database migrations..."
docker compose run --rm api npx prisma migrate deploy

echo "🔁 Restarting API service..."
docker compose up -d api

echo "⏳ Waiting for health check..."
sleep 5
until curl -sf http://localhost:3000/health > /dev/null; do
  echo "  Still waiting..."
  sleep 3
done

echo ""
echo "✅ Deployment complete!"
echo "   API: http://localhost:3000/api"
echo "   Docs: http://localhost:3000/api/docs"
echo ""
