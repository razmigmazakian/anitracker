# AniTracker API

The Express API stores accounts and watchlists in PostgreSQL through Prisma 6. Keep the full repository together because the API imports the [shared catalogue](../src/data/catalogue.ts) and the integration tests use the [app API client](../src/lib/api.ts). Run these commands from `backend/` with Node.js 24, npm and a development database.

## Start the API

Run `npm ci`. Copy `.env.example` to `.env` if you have no local configuration yet.

Set the following values in `backend/.env`. Never commit credentials.

| Variable | Local setup |
| --- | --- |
| DATABASE_URL | PostgreSQL connection URL for the application, such as `postgresql://USER:PASSWORD@localhost:5432/anitracker` |
| DIRECT_URL | Direct connection for migrations. For local PostgreSQL use the same URL. With a pooler, use the database's direct connection here. |
| JWT_SECRET | Private random signing key of at least 32 bytes. Generate one with `openssl rand -hex 32`. |
| PORT | 3000 |

Apply migrations and start the server.

```sh
npx prisma migrate dev
npx prisma generate
npm run dev
```

Use a development role with permission to create Prisma's shadow database. Run `curl http://localhost:3000/health` in another terminal. A healthy server returns `{"status":"ok"}`. This checks HTTP availability independently of database access.

## Endpoints

Send JSON bodies with `Content-Type: application/json`. For protected requests use `Authorization: Bearer <token>` with the token from login. Tokens expire after seven days.

| Method | Path | Login required | Purpose |
| --- | --- | --- | --- |
| GET | /health | No | Check the server |
| POST | /auth/register | No | Create an account with username, email and password |
| POST | /auth/login | No | Exchange email and password for a user and token |
| GET | /auth/me | Yes | Restore the current user |
| GET | /entries | Yes | List your entries, optionally filtering by status and title, e.g. `?status=watching&q=one` |
| GET | /entries/:id | Yes | Read a single entry |
| POST | /entries | Yes | Add a catalogue title to your list |
| PATCH | /entries/:id | Yes | Update progress, status, score or notes |
| DELETE | /entries/:id | Yes | Remove an entry |

Use the watchlist entry ID from the API for `:id`. The `animeId` identifies a title in the catalogue. The server identifies the owner from the verified token. A missing entry and another user's entry both return 404 to avoid disclosing whether the record exists. Invalid input returns 400, failed authentication returns 401 and duplicates return 409.

## Run the tests

Create a separate PostgreSQL database for testing. In a new shell in `backend/`, set `TEST_DATABASE_URL` to its direct connection URL. The database tests are skipped when this variable is missing.

```sh
export TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/anitracker_test'
DATABASE_URL="$TEST_DATABASE_URL" DIRECT_URL="$TEST_DATABASE_URL" npx prisma migrate deploy
npm test
```

## Test account isolation

Import [the Postman collection](postman/AniTracker.postman_collection.json), set `baseUrl` to the development API address without a trailing slash and run the collection in order. It creates two disposable accounts, checks that the second cannot change the first user's entry and deletes the test entry. Use a test database because the accounts remain.
