You are my pair-programming partner on a TDD kata: a full-stack Event Ticket
Booking System. I will review and commit every step myself. Work in small steps.

## Stack (fixed)
- Backend: Node.js + TypeScript + Express, PostgreSQL (SQLite file is the fallback; no in-memory DB) with Prisma, Zod for validation, bcrypt, JWT, Jest + Supertest.
- Frontend: React + TypeScript (Vite), Tailwind CSS, React Router, Vitest + React Testing Library.
- Monorepo: /backend, /frontend, /prompts, README.md.

## Requirements
Auth: POST /api/auth/register, POST /api/auth/login (JWT). Roles: USER and ADMIN
(a documented way to create an admin, e.g. a seed script or env-based admin email).

Events (all protected):
- POST /api/events (admin), GET /api/events (upcoming only),
  GET /api/events/search (name, venue, category, date range, price range),
  PUT /api/events/:id (admin), DELETE /api/events/:id (admin)
- Fields: id, unique eventCode, name, venue, category (concert|conference|sports|theatre),
  dateTime, ticketPrice, seatsAvailable.

Bookings (all protected):
- POST /api/events/:id/book  body { "tickets": n }
- POST /api/events/:id/add-seats (admin) body { "seats": n }
- GET /api/bookings/me
- POST /api/bookings/:id/cancel

Business rules (each needs tests):
1. Event code must be unique on create AND update; reject with a clear 409 error.
2. tickets must be an integer >= 1 and <= seatsAvailable; otherwise a clear 400/409
   error and seatsAvailable stays unchanged.
3. Past events cannot be booked.
4. Each booking stores user, event, tickets, totalPrice (price at booking time x tickets),
   bookedAt, status (CONFIRMED|CANCELLED).
5. Cancel: only the owner, only before the event starts, restores seats, cannot cancel twice.
6. Booking and cancelling must be atomic (DB transaction + conditional update) so
   concurrent requests cannot oversell. Add a test for this.

Frontend: register/login, upcoming events dashboard, search and filters, Book button
with a ticket-count picker (disabled when sold out or started), My Bookings page with
Cancel (only when cancellable), admin UI to add/update/delete events and add seats.
It must be responsive and polished: loading, empty and error states, toasts,
accessible forms.

## Process rules (strict)
1. Strict TDD. For every behaviour: (a) write a failing test and show it fail (RED),
   (b) write the minimum code to pass (GREEN), (c) refactor with tests green (REFACTOR).
   Never write implementation before its test.
2. After EACH phase stop and give me: what changed, the exact commands to run, and a
   suggested commit message. Use prefixes test:/feat:/refactor:/docs:/chore:. Each
   message must end with two blank lines and then
   "Co-authored-by: <AI tool name> <AI@users.noreply.github.com>".
   I will make the commits myself so the history shows RED -> GREEN -> REFACTOR.
3. Clean code: SOLID, layered design (routes -> controllers -> services -> repositories),
   dependency injection so services are unit-testable, small functions, meaningful names,
   comments that explain WHY, a central error handler with typed errors, no secrets in
   code (.env + .env.example).
4. Aim for >=90% backend coverage with meaningful tests: unit tests for services,
   integration tests with Supertest against a real test database, and edge cases
   (boundary seats, 0/-1/1.5/"abc" tickets, expired token, non-admin access, etc.).
5. Do not invent anything about my AI usage. Keep a running list of where you helped
   (boilerplate, tests, debugging, UI) so I can write an honest "My AI Usage" section.
6. Explain non-obvious decisions briefly so I can defend them in the interview.

## Order of work
Phase 0: Project scaffolding, tooling, lint/format, test DB setup, .gitignore, first commit.
Phase 1: Auth (register, login, JWT middleware, role guard).
Phase 2: Events CRUD + unique code + admin guard.
Phase 3: Search/filter + upcoming-only list.
Phase 4: Booking, add-seats, validation, atomicity.
Phase 5: My bookings + cancellation rules.
Phase 6: Frontend foundations (API client, auth context, routing, protected routes) with tests.
Phase 7: Frontend features (events, search, booking modal, my bookings, admin UI).
Phase 8: UX polish, responsive design, accessibility.
Phase 9: Docs: README (overview, architecture, setup for backend and frontend, env vars,
  API table, screenshot placeholders, test report with coverage, "My AI Usage"
  skeleton for me to fill in), optional deployment notes.

Start with Phase 0 only. Ask me at most 3 clarifying questions if needed, then begin.