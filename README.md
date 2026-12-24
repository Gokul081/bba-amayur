# BBA AMAYUR

The BBA AMAYUR badminton academy website. The frontend is React + Vite + Tailwind CSS; the backend is Django + Django REST Framework with PostgreSQL support. It includes the public website, domain models, Django Admin, public REST endpoints, protected admin API operations, and a custom staff dashboard with session authentication.

## Prerequisites

- Node.js 20.19+ or 22.12+ (Vite 7 requirement)
- Python 3.10+ supported by the selected Django release
- PostgreSQL for the intended database setup (SQLite is available as a development fallback)

## Environment setup

From the repository root, copy `.env.example` to `.env` and set a unique `DJANGO_SECRET_KEY`. The example contains local development values only. `.env` is gitignored. Set `DATABASE_URL` to a PostgreSQL URL, for example:

```text
postgresql://<role>:<password>@localhost:5432/<database>
```

If `DATABASE_URL` is blank, local Django uses SQLite. Set `DJANGO_SETTINGS_MODULE=config.settings.production`, a strong secret, allowed hosts, origins, and database credentials in the deployment environment; do not deploy the development settings.

## Backend installation and run

PowerShell, from the repository root:

```powershell
py -3 -m venv backend/.venv
backend/.venv/Scripts/Activate.ps1
python -m pip install -r backend/requirements/development.txt
python backend/manage.py migrate
python backend/manage.py runserver 127.0.0.1:8000
```

Check `http://127.0.0.1:8000/api/v1/health/`. Django Admin is at `/admin/` after creating a superuser with `python backend/manage.py createsuperuser`.
In development, valid uploaded media files are served from `backend/media/` under `/media/`.

## Frontend installation and run

In a second terminal, from the repository root:

```powershell
cd frontend
npm install
npm run dev
```

Vite serves the site at `http://localhost:5173`. `VITE_API_BASE_URL` controls the Axios API base URL and defaults to `http://localhost:8000/api/v1` so session cookies use the same local hostname as the frontend. Restart Vite after changing environment variables.

## Staff dashboard

Open `http://localhost:5173/admin/login` and sign in with an active Django staff account. A superuser can access every dashboard module. For limited staff accounts, assign the relevant Django model permissions in Django Admin: view/add/change/delete permissions for players, player categories, achievements, and tournaments; view/change permissions for enquiries; and add/change permissions for academy settings. The dashboard uses the same server-side session and CSRF protection as the API. Django Admin remains available at `http://localhost:8000/admin/`.

The staff overview shows an em dash where the account has no permission to see a model's aggregate. Restricted modules display a permission message. Enquiry messages are only available from the staff-only inbox endpoints and never from the public contact API.

## Production notes

Production settings fail fast unless they receive a unique 50+ character `DJANGO_SECRET_KEY`, an explicit non-wildcard `DJANGO_ALLOWED_HOSTS`, a PostgreSQL `DATABASE_URL`, and HTTPS-only `DJANGO_CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS`. Session and CSRF cookies are Secure and `SameSite=None` for the separately hosted React client. Do not disable HTTPS redirect or deploy without TLS termination forwarding `X-Forwarded-Proto: https`.

On a Linux deployment host, install `backend/requirements/production.txt`, configure those environment variables plus `DJANGO_SETTINGS_MODULE=config.settings.production`, then run:

```sh
cd backend
python manage.py check --deploy
python manage.py migrate
python manage.py collectstatic --noinput
gunicorn config.wsgi:application --bind 0.0.0.0:8000
```

`collectstatic` writes assets to `backend/staticfiles/`; WhiteNoise serves them. Configure the frontend build with `VITE_API_BASE_URL=https://<api-host>/api/v1` and configure the static host to rewrite React page routes such as `/players/<slug>` and `/admin/*` to `index.html`. The repository-root `.env` is the Vite env directory, and only `VITE_*` values are exposed to browser code.

Media must use persistent storage that can serve the generated media URLs. The default local `FileSystemStorage` is suitable for development and is not a safe assumption on ephemeral hosting. Set `DJANGO_MEDIA_STORAGE_BACKEND` and any backend-specific credentials/root/URL variables for the chosen persistent storage adapter. HSTS applies for one year; subdomain inclusion and preload are opt-in because every covered subdomain must support HTTPS.

For PostgreSQL QA, provide a real `DATABASE_URL` for a newly created disposable database, confirm that both it and Django’s derived `test_<database-name>` database do not already exist, then run `python manage.py migrate` and `python manage.py test`. The test runner creates and removes its test database. Do not point this procedure at a production or other existing database.

See [architecture](docs/architecture.md) and [API notes](docs/api.md) for models and endpoints. Create an administrator with `python backend/manage.py createsuperuser`, then sign in at `http://127.0.0.1:8000/admin/`. Contact submissions are private to authorized admins. No sample academy data is added.
