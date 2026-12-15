# People Pulse Global Ltd — Deployment guide

This project is a **Next.js 16 server application** with the modular CMS Kit installed as npm workspaces. It is not a static HTML export and must run as a Node.js application.

## Runtime requirements

- Node.js 22 (see `.nvmrc`)
- npm 10 or later
- MySQL 8.0.13+ or MariaDB 10.6+
- A host that supports persistent Node.js server processes and Next.js server routes

The CMS uses `mysql2` with the Drizzle MySQL dialect and accepts `mysql://` or `mariadb://` URLs. Hostinger MySQL/MariaDB can be used directly.

## 1. Prepare the project

1. Extract the project or connect its repository to your host.
2. Set the project root to the folder containing `package.json`.
3. Keep all secrets out of Git and public assets.
4. Use Node.js 22.

## 2. Configure the environment

Copy `.env.example` to `.env.local` for local development, or enter the values in your hosting provider's environment-variable settings.

Required values:

```env
NODE_ENV=production
NEXT_PUBLIC_SITE_URL=https://www.peoplepulseglobal.com
CMS_SITE_KEY=people-pulse-global
CMS_SITE_NAME=People Pulse Global Ltd
CMS_SITE_DOMAIN=www.peoplepulseglobal.com
CMS_SITE_URL=https://www.peoplepulseglobal.com
DATABASE_URL=mysql://DB_USER:URL_ENCODED_PASSWORD@DB_HOST:3306/DB_NAME
CMS_ADMIN_EMAIL=admin@peoplepulseglobal.net
CMS_ADMIN_PASSWORD=REPLACE_WITH_A_UNIQUE_PASSWORD_AT_LEAST_12_CHARACTERS
CMS_SESSION_SECRET=REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS
CMS_COMPANY_NAME=People Pulse Global Ltd
JOB_REFERENCE_PREFIX=PPG
```

Generate the session secret locally:

```bash
openssl rand -base64 48
```

The administrator is configured from environment variables. There is no public self-registration route. Choose a unique password of at least 12 characters and protect the environment settings.

## 3. Install and initialize the new CMS

Run these commands from the project root:

```bash
npm install
npm run cms:migrate
npm run build
npm run start
```

`npm run cms:migrate` builds the CMS packages, creates the CMS Kit tables and the PPG enquiries table, then performs an idempotent first-install seed. The seed stores People Pulse Global's company profile, services and community content, site identity, primary navigation, footer, theme typography, website essentials, recruitment form/process settings, content-type/field definitions and CMS data-pipeline registry in MySQL. It preserves existing editor changes when rerun. Run it against the Hostinger database before the first production build/start.

For local development, use:

```bash
npm run dev
```

The development script uses `next dev --webpack` because this project encountered a recurring corrupted Turbopack filesystem cache. To reset an existing cache, first stop the dev server, then run `rm -rf .next` before starting it again. Do not remove `.next` while a Next.js process is running.

## 4. Hosting configuration

For a Node.js hosting service, set:

- Install command: `npm install`
- Build command: `npm run build`
- Start command: `npm run start`
- Node version: `22`

The start script respects the `PORT` value supplied by the hosting platform.

For a Hostinger deployment, use its Node.js Web App feature when available for your hosting plan. Do not upload this project as a PHP/static website. Configure a MySQL provider and use the server-side MySQL connection details shown by hPanel as `DATABASE_URL`.

## 5. Optional recruitment email and file storage

Recruitment notifications can use a Gmail app password:

```env
GMAIL_USER=
GMAIL_APP_PASSWORD=
JOB_MAIL_FROM=
JOB_MAIL_REPLY_TO=
```

CMS media is stored directly in the configured MySQL database. No AWS account, S3 bucket, access key, secret key or external object-storage service is required.

- New image uploads and explicitly public PDF documents are stored as `LONGBLOB` rows in `media_blobs`, linked to `media_items`.
- Applicant resumes are stored in the same table as private media and are only exposed through the authenticated recruitment workflow.
- Public images are delivered through `/api/media/{id}`.
- The current CMS upload limit is 4 MB per file. Ensure MySQL `max_allowed_packet` is comfortably above that limit and include `media_blobs` in database backups.
- Older media records that point to a private external bucket must be re-uploaded through CMS Media to move their bytes into MySQL. Already-public HTTPS media links can continue to display while they remain available.

## 6. Verify the deployment

1. Open the public site and check the PPG logo, fonts, colours, page backgrounds, navigation, services and visa-processing pages.
2. Open `/admin/login` and sign in with `CMS_ADMIN_EMAIL` and `CMS_ADMIN_PASSWORD`.
3. Confirm the Company Portfolio, Navigation, Page Builder, Site Content, Settings, Recruitment and Enquiries areas load.
4. Submit a test enquiry and confirm it appears under **Communication → Enquiries**.
5. Create a draft vacancy, then verify that it is not publicly visible until published.

## Database and content notes

- The new CMS is intentionally initialized without importing data from the previous CMS because the website has not yet gone live.
- The first-install seed creates the initial PPG portfolio and site configuration in MySQL. Company Portfolio, Site Navigation, Footer, Theme, Website Essentials and Recruitment settings can be edited from the CMS. Public page layouts remain Next.js routes; their portfolio/service data is read from the MySQL global site document.
- The CMS is configured to use English only. The admin interface does not allow adding a second language.


## MySQL database setup

In Hostinger hPanel, open **Databases → Management**, create a MySQL database and a database user, then grant that user all privileges on the new database. Copy the database host, database name, username and password shown by hPanel.

Configure the website environment variable using this format (replace the placeholders with the exact values from hPanel):

```env
DATABASE_URL=mysql://DB_USER:URL_ENCODED_PASSWORD@DB_HOST:3306/DB_NAME
CMS_DB_POOL_MAX=5
```

URL-encode special characters in the database username or password (for example `@` becomes `%40`, `#` becomes `%23`, `/` becomes `%2F`, and `:` becomes `%3A`). The application decodes these values before opening the connection. Do not commit real credentials. The CMS uses `mysql2` and accepts `mysql://` or `mariadb://` URLs. The selected Hostinger database must support InnoDB, JSON functions and foreign keys.

Use Node.js 22 or later. From the project directory run `npm install`, then run `npm run cms:migrate` against the production database. This command also seeds editable PPG records and may be rerun safely; it does not replace existing site settings, portfolio content or menu records. Build with `npm run build` and start with `npm run start`. If a public API reports that a CMS record is missing, rerun the migration command and check its output before opening the website.
