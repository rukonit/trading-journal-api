# Trading Journal API

## Run with Docker Compose

Docker Compose starts a local PostgreSQL database, applies Prisma migrations, and then starts the API:

```bash
docker compose up --build
```

Open the GraphQL endpoint at <http://localhost:4000/graphql>.

The database is stored in the `postgres_data` volume and survives container restarts. The default database credentials in `compose.yaml` are for local development only. Set `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` in your environment to override them.

Stop the services with `docker compose down`. To also remove the local database volume, run `docker compose down -v`.

## Build and run the image separately

```bash
docker build -t trading-journal-api .
docker run --rm -p 4000:4000 \
  -e DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public' \
  trading-journal-api
```

The standalone image expects a reachable PostgreSQL database. Apply migrations before starting the API:

```bash
docker run --rm \
  -e DATABASE_URL='postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public' \
  trading-journal-api npm run migrate:deploy
```

When connecting to a database on the host from Docker Desktop, use `host.docker.internal` for `HOST`, not `localhost`.

The API also requires `JWT_SECRET`. Set it in `.env` using a random value of at least 32 bytes; generate one with `openssl rand -base64 32`.

## Run tests

The integration tests require a separate PostgreSQL test database. Set `TEST_DATABASE_URL` and apply the Prisma migrations to that database before running them:

```bash
TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/TradingJournal_test?schema=public' \
DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/TradingJournal_test?schema=public' \
npx prisma migrate deploy

TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/TradingJournal_test?schema=public' npm test
```

The tests create uniquely named records and remove them when finished. Do not point `TEST_DATABASE_URL` at a production database.

## Seed sample data

After applying migrations, populate an empty database with 10 sample users and 100 trades:

```bash
npm run db:seed
```

The seed runs only when both the `User` and `Trade` tables are empty. If either table already contains rows, it skips without inserting data. Each sample user also gets a generated fictional address.

All seeded users use the development-only password `123456`. Passwords are stored as bcrypt hashes. Change or remove these sample accounts before using a non-development database.

## User login

The `login(email, password)` mutation returns a one-hour JWT. Set a random secret of at least 32 bytes in `.env`:

```env
JWT_SECRET="replace-with-a-random-secret-of-at-least-32-bytes"
```

Generate one with `openssl rand -base64 32`. Login returns `token`, `userId`, and `email`. The token includes the user ID in `sub` and is signed with HS256. Send it on protected GraphQL requests as `Authorization: Bearer <token>`. Trade queries, trade creation, and the `users` query require a valid token; trade ownership is derived from the verified token rather than a client-provided email.
