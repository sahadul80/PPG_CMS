# PPG startup directory check

The `npm run db:seed` error is produced when npm reads a `package.json` without a `db:seed` entry. The package shipped in this PPG project contains that entry and identifies itself as `ppg-frontend`.

From the extracted archive, run these commands from the **ppg-ui-repair** directory:

```bash
cd /Users/sahadul/Desktop/People-Pulse-Global/ppg-ui-repair
pwd
node -p "require('./package.json').name"
npm run ppg:verify-root
npm run db:seed
npm run dev
```

Expected root check:

```text
[PPG] Project root verified: ppg-frontend@0.1.0
[PPG] MySQL CMS seed command is available: npm run db:seed
```

The terminal output supplied for `business-operations-platform@5.3.42`, Next.js `16.4.6`, and port `3000` does not match this PPG package. The PPG archive identifies as `ppg-frontend@0.1.0`; its lockfile resolves Next.js `16.5.0`, and its development script uses port `8000`. Run the commands only after changing into the extracted PPG project root. Do not rename another application's package or copy its dependency lockfile over this one.
