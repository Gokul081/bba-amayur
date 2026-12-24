# BBA AMAYUR architecture

## Foundation

The repository has a React/Vite client in `frontend/` and a Django REST Framework API in `backend/`. Django settings are split into shared `base.py`, local `development.py`, and deployment `production.py`. Environment variables configure secrets, hosts, CORS/CSRF origins, database, and the client API URL. Static and media paths are configurable Django settings; uploaded media is excluded from Git because a production deployment should use persistent or object storage.

The existing logo is used without editing its artwork. Site text uses the official name **BBA AMAYUR**. The PNG itself contains the lettering “BATWIN BADMINTON ACADEMY”; it should remain unchanged.

## Planned domain models

These records were implemented in Phase 3. Phase 4 exposes them through filtered, permission-aware REST endpoints; custom React management screens remain future work.

- **PlayerCategory** (`players` app): named, ordered grouping for players. Category name and slug are unique. `Player.category` uses `PROTECT` so a category cannot be deleted while players refer to it.
- **Player** (`players` app): public profile fields and publication state. Avoid private contact details, exact birth date, or address. Player deletion is protected while achievements refer to the player.
- **Achievement** (`achievements` app): achievement details, optional `event_name` text, optional date/image, and publication state. Has exactly one model relationship: required `ForeignKey` to `Player` with `PROTECT`. **Achievement has no Tournament relationship of any kind.**
- **Tournament** (`tournaments` app): independent record for upcoming or completed events, with name, dates, venue, description, and publication state. Database checks and model validation ensure end date is not before start and registration deadline is not after start. Event status is derived from dates and cancellation state.
- **AcademySettings** (`academy` app): singleton-style public academy information such as official name, description, contact channels, and location. A primary-key check constraint and canonical ID in save behaviour enforce one row; Django Admin redirects to that row and does not offer deletion.
- **ContactSubmission** (`contact` app): private inbound message with status and timestamps. Admin-only; no public listing endpoint. Retention/deletion policy can be decided later.

`PlayerCategory` has many `Player` rows. A player has many achievements. `Tournament` is independent. No `PlayerTournament` model is in scope, and there is no Achievement-to-Tournament foreign key or many-to-many relation. Slugs use unique database constraints. Public visibility flags are present for players, achievements, and tournaments; any future public API must filter by them.

## Backend applications

The `health` app provides the API health endpoint. Domain apps `players` (including categories), `achievements`, `tournaments`, `academy`, and `contact` hold the Phase 3 models and Django Admin interfaces. The `api` package owns serializers, viewsets, permissions, pagination, session endpoints, and API tests. Public read querysets filter publication/active state; staff reads can see drafts, while writes require staff status and the matching Django model permission. Session login is CSRF protected and CORS allows credentials only from configured origins. Contact creation is throttled and its records have no public list/retrieve route.

## Frontend

React Router hosts the public layout and page routes. Shared navigation/footer and design tokens are in `src/components`, `src/layouts`, and `src/styles`. `src/api/client.js` centralizes Axios configuration and is environment-driven. The current landing page is a visual shell; it does not invent player, achievement, or tournament records. It uses an abstract court/shuttle graphic so no unlicensed sports photography is implied.

## Image validation

Player, achievement, and tournament images are validated as real JPEG, PNG, or WebP files with a maximum upload size of 5 MiB. Development uses Django's `MEDIA_ROOT` and `MEDIA_URL`; production should configure persistent object storage through Django's storage interface. The academy logo remains a frontend asset and is not uploaded through admin. API image fields accept multipart form data and return absolute URLs when request context is available. Storage backend, media root, and media URL are environment-configurable.

## Deployment portability

`DATABASE_URL` selects PostgreSQL through `dj-database-url`; when omitted, development falls back to SQLite for quick startup. Production settings require an explicit secret key and enable secure cookie/HTTPS protections. Keep credentials out of source control. The media root is suitable for local development only; use a storage backend with persistent media for deployment. Choose a deployment provider only after checking its current database lifetime, persistent-storage, sleep, and bandwidth limits.
