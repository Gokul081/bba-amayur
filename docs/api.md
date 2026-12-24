# BBA AMAYUR API

Base URL: `http://127.0.0.1:8000/api/v1/` in local development. The API uses JSON for normal requests and accepts `multipart/form-data` for image uploads. Collection endpoints use page-number pagination (`page`, `page_size`, default 12, maximum 100).

Player portraits, achievement images and tournament posters accept validated JPEG, PNG or WebP uploads up to 5 MiB. Other formats and invalid image contents are rejected. Development serves uploaded files under `/media/`; production must configure persistent media storage that serves the generated media URLs.

## Visibility and permissions

- Anonymous users can read only active categories, published players in active categories, published achievements belonging to published players, and published tournaments.
- Staff users with the model's Django `view` or `change` permission can read published and unpublished domain records. Writes require staff status and the matching model permission (`add`, `change`, or `delete`). Superusers have all permissions.
- Normal authenticated users do not receive admin API access.
- Academy settings are publicly readable. Only authorized staff can create or update them. The singleton settings record cannot be deleted through the API.
- Contact submissions can only be created publicly. Staff-only enquiry list/detail/status endpoints are under `/admin/enquiries/` and require Django model permissions.
- The API has no `PlayerTournament` or Achievement-to-Tournament relationship.

## Common responses

Paginated collections return:

```json
{"count":0,"next":null,"previous":null,"results":[]}
```

Serializer validation errors use a field-to-array shape, for example:

```json
{"email":["Enter a valid email address."]}
```

Permission and other general errors use a `detail` field, for example:

```json
{"detail":"You do not have permission to perform this action."}
```

## Health

### `GET /health/`

No authentication required. Returns `{"status":"ok","service":"bba-amayur-api"}`.

## Categories

### `GET /categories/`

Publicly returns active categories; staff can also see inactive categories. Category representation includes ID, name, slug, description, activity, sort order, timestamps, and the count of published players.

Query parameters: `search` (name/description), `is_active` (`true` or `false`, staff with category view/change permission), `ordering` (`name`, `sort_order`, `created_at`, optionally prefixed with `-`), `page`, `page_size`.

### `GET /categories/<slug>/`

Returns one active category to the public; staff can retrieve inactive categories.

Category representation:

```json
{"id":1,"name":"<category name>","slug":"<category-slug>","description":"<public description>","is_active":true,"sort_order":0,"public_player_count":0,"created_at":"2026-01-01T10:00:00Z","updated_at":"2026-01-01T10:00:00Z"}
```

### Admin writes

`POST /categories/`, `PUT /categories/<slug>/`, `PATCH /categories/<slug>/`, `DELETE /categories/<slug>/` require the matching Django model permission. Category deletion returns HTTP 409 if players still refer to it.

Example create body:

```json
{"name":"<category name>","description":"<public description>","is_active":true,"sort_order":0}
```

## Players

### `GET /players/`

Only published players in active categories are public. Responses include category information and an absolute `profile_image` URL when an image exists.

Query parameters: `search` (player name), `category` (category slug), `playing_discipline` (`singles`, `doubles`, or `both`), `is_published` (`true` or `false`, staff with player view/change permission), `ordering` (`full_name`, `sort_order`, or `created_at`; prefix with `-` for descending), `page`, `page_size`.

### `GET /players/<slug>/`

Returns one published player, category information, and a nested `achievements` array. The nested array includes only published achievements. Unpublished players return 404 to the public.

Player detail response shape:

```json
{"id":1,"full_name":"<player name>","slug":"<player-slug>","category":{"id":1,"name":"<category name>","slug":"<category-slug>","description":"","is_active":true,"sort_order":0,"created_at":"2026-01-01T10:00:00Z","updated_at":"2026-01-01T10:00:00Z"},"profile_image":null,"biography":"<public biography>","playing_discipline":"singles","is_published":true,"sort_order":0,"created_at":"2026-01-01T10:00:00Z","updated_at":"2026-01-01T10:00:00Z","achievements":[]}
```

### Admin writes

`POST /players/`, `PUT /players/<slug>/`, `PATCH /players/<slug>/`, and `DELETE /players/<slug>/` require matching Django model permissions. A player cannot be deleted while achievements refer to them; that returns HTTP 409.

Example JSON create body (send `multipart/form-data` instead when including `profile_image`):

```json
{"full_name":"<player name>","category_id":1,"biography":"<public biography>","playing_discipline":"singles","is_published":false,"sort_order":0}
```

## Achievements

### `GET /achievements/`

Returns only published achievements belonging to published players in active categories. Responses include a concise player object and absolute image URL when present.

Achievement response shape:

```json
{"id":1,"player":{"id":1,"full_name":"<player name>","slug":"<player-slug>","profile_image":null},"title":"<achievement title>","event_name":"<optional event text>","position":"<position>","achievement_date":"2026-01-15","description":"<description>","image":null,"is_published":true,"sort_order":0,"created_at":"2026-01-01T10:00:00Z","updated_at":"2026-01-01T10:00:00Z"}
```

Query parameters: `player` (player slug), `year` (four digit achievement year), `position` (case-insensitive substring), `is_published` (`true` or `false`, staff with achievement view/change permission), `search` (title or `event_name`), `ordering` (`achievement_date`, `title`, `sort_order`, `created_at`; prefix with `-` for descending), `page`, `page_size`.

`GET /achievements/<id>/` returns a single visible achievement; unpublished or otherwise hidden records return 404 to the public.

### Admin writes

`POST /achievements/`, `PUT /achievements/<id>/`, `PATCH /achievements/<id>/`, and `DELETE /achievements/<id>/` require matching Django model permissions. Supply `player_id` when writing. Image writes accept multipart form data.

```json
{"player_id":1,"title":"<achievement title>","event_name":"<optional event text>","position":"<position>","achievement_date":"2026-01-15","description":"<description>","is_published":false,"sort_order":0}
```

Achievement has a foreign key only to Player. `event_name` is descriptive text; no endpoint or model relation connects achievements to tournaments.

## Tournaments

### `GET /tournaments/`

Returns published tournaments; staff can also see unpublished tournaments. `event_status` is calculated from dates and cancellation state. No stored status field is used.

Tournament response shape:

```json
{"id":1,"name":"<tournament name>","slug":"<tournament-slug>","description":"<description>","venue":"<venue>","location":"<location>","start_date":"<future date>","end_date":"<future date>","registration_deadline":null,"registration_url":"","poster":null,"is_cancelled":false,"is_published":true,"event_status":"upcoming","created_at":"<ISO timestamp>","updated_at":"<ISO timestamp>"}
```

Query parameters: `status` (`upcoming`, `ongoing`, `completed`, `cancelled`), `is_published` (`true` or `false`, staff with tournament view/change permission), `search` (name), `ordering` (`start_date`, `end_date`, `name`; prefix with `-` for descending), `page`, `page_size`.

### `GET /tournaments/<slug>/`

Returns one published tournament to the public. Tournaments remain independent of players and achievements.

### Admin writes

`POST /tournaments/`, `PUT /tournaments/<slug>/`, `PATCH /tournaments/<slug>/`, and `DELETE /tournaments/<slug>/` require matching Django model permissions. Poster uploads accept multipart form data.

```json
{"name":"<tournament name>","description":"<description>","venue":"<venue>","location":"<location>","start_date":"2026-12-01","end_date":"2026-12-02","registration_deadline":"2026-11-20","registration_url":"https://example.invalid/register","is_cancelled":false,"is_published":false}
```

## Academy settings

### `GET /academy/`

Public. If not configured, returns:

```json
{"configured":false,"academy":null}
```

When configured, returns `{"configured":true,"academy":{...}}` with the configured public academy name, tagline, description, contact details, address, and social/location URLs.

### Admin writes

`POST /academy/` creates the singleton when it does not exist (201). If it already exists, POST returns 409; use `PUT /academy/` or `PATCH /academy/` to update it. These writes require matching AcademySettings model permissions. DELETE is not available.

## Contact submissions

### `POST /contact/`

Public create only, throttled to **5 requests per hour per client**. Required fields: `name`, `email`, `subject`, and `message`.

Request:

```json
{"name":"<sender name>","email":"<sender email>","subject":"<subject>","message":"<message>"}
```

Success (201): `{"detail":"Your message has been received."}`. The response does not echo submitted content. GET on `/contact/` returns 405; no public list or retrieve route exists.

### Staff dashboard summary

`GET /admin/dashboard/` requires an active staff session. It returns database-derived totals and recent activity. A statistic is `null` and its corresponding recent list is empty when the signed-in staff user does not have the model's `view` or `change` permission. The endpoint never returns private contact messages in the overview.

### Staff enquiry inbox

- `GET /admin/enquiries/` lists submissions and requires `contact.view_contactsubmission` (or superuser access).
- `GET /admin/enquiries/<id>/` retrieves one submission under the same permission.
- `PATCH /admin/enquiries/<id>/` updates the `status` field and requires `contact.change_contactsubmission`.

The only accepted status values are `new`, `in_progress`, and `resolved`. Listing supports `search` across name, email, subject, and message; `status` filtering; `ordering`; and standard pagination. These endpoints require an authenticated staff user in addition to the model permission. The public `/contact/` endpoint remains POST-only and never exposes submitted messages.

## Admin session authentication

All browser session requests must use credentials. `django-cors-headers` allows credentials for configured origins. A browser client should send `credentials: "include"` (or Axios `withCredentials: true`). Keep the frontend and API hostname aligned locally (`localhost` with `localhost`, or `127.0.0.1` with `127.0.0.1`) so browser cookie and CSRF behavior is consistent. Configure both CORS and CSRF trusted origins for deployed frontend origins.

### `GET /auth/csrf/`

Sets the `csrftoken` cookie and returns a masked token: `{"csrf_token":"<masked token>"}`.

### `POST /auth/login/`

Anonymous request with `username` and `password`; only active staff accounts can sign in. Send the token from `/auth/csrf/` in the `X-CSRFToken` header. Success (200) returns:

```json
{"user":{"id":1,"username":"<admin username>","email":"<email>","first_name":"","last_name":""}}
```

Invalid credentials or a non-staff account returns 400 with `{"detail":"Invalid username or password."}`.

### `GET /auth/me/`

Requires an authenticated staff session. Returns the current user object shown above. Unauthenticated users receive 403.

### `POST /auth/logout/`

Requires an authenticated staff session and a valid `X-CSRFToken` header. Returns 200 with `{"detail":"Logged out."}`.

## Request examples

```powershell
curl.exe "http://127.0.0.1:8000/api/v1/players/?search=<name>&category=<category-slug>&page=1"
curl.exe "http://127.0.0.1:8000/api/v1/achievements/?player=<player-slug>&year=2026&ordering=-achievement_date"
curl.exe "http://127.0.0.1:8000/api/v1/tournaments/?status=upcoming"
curl.exe -X POST "http://127.0.0.1:8000/api/v1/contact/" -H "Content-Type: application/json" -d "{\"name\":\"<sender>\",\"email\":\"<email>\",\"subject\":\"<subject>\",\"message\":\"<message>\"}"
```
