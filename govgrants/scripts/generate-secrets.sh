#!/usr/bin/env bash
# scripts/generate-secrets.sh — Generate secure random secrets for .env
set -e

echo "🔐 GovGrants — Secret Generator"
echo "================================"
echo ""
echo "Copy these into your .env file:"
echo ""
echo "JWT_SECRET=$(openssl rand -base64 48)"
echo "JWT_REFRESH_SECRET=$(openssl rand -base64 48)"
echo "ENCRYPTION_KEY=$(openssl rand -base64 32 | head -c 32)"
echo ""
echo "Done! Keep these values SECRET and NEVER commit them to git."
