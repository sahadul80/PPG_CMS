# PPG admin login schema validation fix

This patch fixes the MySQL/MariaDB `INFORMATION_SCHEMA.COLUMNS` result handling in the CMS schema validator.

Your `admin_login_attempts` table already contains the five required columns, so this patch does **not** change the database, run DDL, alter users, or require another migration.

## Apply on macOS

From the People Pulse Global project root:

```bash
unzip -o ~/Downloads/PPG-Admin-Login-Schema-Check-Fix.zip -d .
npm run cms:build
npm run dev
```

Then retry `http://localhost:8000/admin/login`.

If the same error persists, confirm the running app reads the same `.env.local` database URL as the MySQL CLI. Do not drop or recreate the table.
