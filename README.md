# Eventide — Event Ticket Booking

A full-stack event ticket booking application built as a test-driven development kata. Users can discover upcoming events, filter by event details, reserve tickets, and manage their bookings. Admins can manage event inventory.

## Features

- Email/password registration and login with signed JWTs.
- `USER` and `ADMIN` roles, with an environment-configured admin seed.
- Admin event CRUD, unique event codes, upcoming-event search and filters.
- Ticket booking with price snapshots, seat inventory, and atomic oversell protection.
- Owner-only booking cancellation before an event starts; seats are restored atomically.
- Responsive React interface for event discovery, booking, account bookings, and admin management.

## Technology

| Area           | Technologies                                                                        |
| -------------- | ----------------------------------------------------------------------------------- |
| Backend        | Node.js, TypeScript, Express, Prisma, Zod, bcrypt, JWT                              |
| Database       | SQLite file for local development and tests (PostgreSQL can be used for deployment) |
| Backend tests  | Jest, Supertest, Prisma SQLite test database                                        |
| Frontend       | React, TypeScript, Vite, Tailwind CSS, React Router                                 |
| Frontend tests | Vitest, jsdom, React Testing Library                                                |
| Quality        | Oxlint, Prettier                                                                    |

## Architecture

The backend is organized by feature and follows a layered flow:

```text
Express route -> controller -> service -> repository -> Prisma/database
```

Routes handle authentication and role guards. Controllers translate HTTP requests and responses. Services validate input and enforce business rules. Repositories own database queries and transactions. A central error handler converts validation and application errors into consistent JSON responses.

The frontend keeps API transport in a shared client, authentication/session state in an auth context, route access in protected-route components, and page-specific behavior in event, booking, and admin screens.

### Booking consistency

Booking decrements inventory with a conditional database update inside a Prisma transaction. A booking is recorded only when the event is still upcoming and enough seats remain. Cancellation conditionally changes a confirmed booking and restores its seats in the same transaction. Integration tests race concurrent bookings and cancellations to check inventory cannot be oversold or restored twice.

## Requirements

- Node.js 24 or a compatible current LTS release.
- npm 10.9.4 (recorded in the root `package.json`; use the command below if your global npm version differs).
- No database server is needed for the SQLite local/test setup.

## Setup

Run these commands from the repository root in PowerShell:

```powershell
npx npm@10.9.4 install --no-audit --no-fund
Copy-Item backend\.env.example backend\.env
npm run db:generate --workspace backend
npm run db:push --workspace backend
npm run db:test:push --workspace backend
```

Edit `backend\.env` before starting the API:

```dotenv
DATABASE_URL="file:./dev.db"
JWT_SECRET="replace-with-a-long-random-secret"
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="replace-with-a-long-password"
```

Keep `.env` files and secrets out of source control. `.env.example` contains placeholders only. The test runner loads `backend\.env.test`; its database is a separate SQLite file.

### Create an administrator

After setting `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend\.env`, run:

```powershell
npm run db:seed --workspace backend
```

The seed command creates the account or promotes the matching email to `ADMIN`. Registration always assigns the `USER` role.

### Run the application

Use separate terminals from the repository root:

```powershell
npm run dev:backend
```

```powershell
npm run dev:frontend
```

The API listens on port `3000`; Vite serves the frontend on port `5173` and proxies `/api` requests to the API. Set `VITE_API_PROXY_TARGET` if the backend uses another local address. The frontend client defaults to `/api`; set `VITE_API_URL` at build time if the deployed API uses a different base URL.

## API

Except for registration and login, all endpoints require `Authorization: Bearer <JWT>`. Event writes and the add-seats endpoint require an admin token.

| Method   | Path                        | Access        | Description                                               |
| -------- | --------------------------- | ------------- | --------------------------------------------------------- |
| `POST`   | `/api/auth/register`        | Public        | Register with `{ name, email, password }`                 |
| `POST`   | `/api/auth/login`           | Public        | Log in with `{ email, password }`; returns token and user |
| `GET`    | `/api/events`               | Authenticated | List upcoming events, ordered by start time               |
| `GET`    | `/api/events/search`        | Authenticated | Search upcoming events with optional filters              |
| `POST`   | `/api/events`               | Admin         | Create an event                                           |
| `PUT`    | `/api/events/:id`           | Admin         | Update event fields                                       |
| `DELETE` | `/api/events/:id`           | Admin         | Delete an event                                           |
| `POST`   | `/api/events/:id/book`      | Authenticated | Book `{ tickets }`                                        |
| `POST`   | `/api/events/:id/add-seats` | Admin         | Add `{ seats }` to inventory                              |
| `GET`    | `/api/bookings/me`          | Authenticated | List the signed-in user's bookings                        |
| `POST`   | `/api/bookings/:id/cancel`  | Authenticated | Cancel an owned booking before its event starts           |

Event fields are `id`, unique `eventCode`, `name`, `venue`, `category` (`concert`, `conference`, `sports`, or `theatre`), `dateTime`, `ticketPrice`, and `seatsAvailable`.

Search accepts optional `name` and `venue` partial matches, `category`, ISO date-time bounds `dateFrom` and `dateTo`, and numeric `minPrice` and `maxPrice`. Date and price bounds are inclusive. An invalid category, date, or inverted range returns `400 VALIDATION_ERROR`.

Booking counts and added-seat counts must be integers of at least one. Requests exceeding remaining capacity return `409 INSUFFICIENT_SEATS`; invalid counts return `400 VALIDATION_ERROR`. Duplicate event codes return `409 EVENT_CODE_IN_USE`. Other errors use a JSON `{ "code": "...", "message": "..." }` shape.

## Tests and coverage

```powershell
npm test
npm run test:coverage --workspace backend
npm run typecheck --workspace backend
npm run build
npm run lint
npm run format:check
```

Last recorded backend coverage run: **29 tests passed**; **92.9% line coverage**, **90.65% statement coverage**, **97.61% function coverage**, and **71.15% branch coverage**. Coverage was measured with Jest on the SQLite test database. Re-run the command above after changes; coverage is written under `backend\coverage`.

Frontend tests use Vitest and React Testing Library. They cover authentication state and route guards, API error handling, event search and booking flows, cancellation visibility, admin event management, and keyboard-accessible booking dialogs.

## Screenshots

Add reviewed application screenshots in `docs/screenshots/` and update these placeholders:

![Upcoming events dashboard](docs/screenshots/events-dashboard.png)

![My bookings](docs/screenshots/my-bookings.png)

![Admin event management](docs/screenshots/admin-events.png)

## Database and deployment notes

SQLite is configured for the local/test workflow so contributors can run the project without a database service. To deploy with PostgreSQL, change the Prisma datasource provider to `postgresql`, configure a PostgreSQL `DATABASE_URL`, regenerate the Prisma client, and apply a reviewed Prisma migration against the target database. Never point the test suite at a production database.

Use HTTPS and a strong, independently generated `JWT_SECRET` in deployment. Configure the frontend API base URL or the hosting reverse proxy so `/api` reaches the backend. Do not expose admin credentials in client-side environment variables.

## My AI Usage

Fill this section in from your own review of the work and tools used. Edit or remove any item that does not match your experience.

- Tools/models used: [fill in]
- Work where AI assisted: [fill in]
- Tests, code, and design decisions reviewed or changed by me: [fill in]
- Additional notes: [fill in]
