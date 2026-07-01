# Prisma Migrations

This folder is managed by Prisma Migrate.

## Create a new migration

```bash
npm run prisma:migrate
# or
npx prisma migrate dev --name <migration_name>
```

## Deploy to production

```bash
npx prisma migrate deploy
```

## Reset (development only)

```bash
npm run prisma:migrate reset
# or use scripts/reset-db.sh
```

## View database in browser

```bash
npx prisma studio
```

Migrations are auto-generated from `prisma/schema.prisma`. Never edit migration SQL files manually.
