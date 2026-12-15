const fs = require('node:fs');
const path = require('node:path');

const packagePath = path.join(process.cwd(), 'package.json');
if (!fs.existsSync(packagePath)) {
  console.error('[PPG] package.json was not found. Run this command from the extracted ppg-ui-repair project root.');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
const problems = [];
if (pkg.name !== 'ppg-frontend') problems.push(`Expected package name "ppg-frontend"; found "${pkg.name || '(missing)'}".`);
if (!pkg.scripts || typeof pkg.scripts['db:seed'] !== 'string') problems.push('The db:seed script is missing from this package.json.');
if (!pkg.workspaces?.some((workspace) => workspace === 'packages/cms-kit-*')) problems.push('The CMS workspace definition is missing.');

if (problems.length) {
  console.error('[PPG] This is not the People Pulse Global project root:');
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error('\nOpen the extracted ppg-ui-repair directory and run `npm run ppg:verify-root` there.');
  process.exit(1);
}

console.log(`[PPG] Project root verified: ${pkg.name}@${pkg.version}`);
console.log(`[PPG] Working directory: ${process.cwd()}`);
console.log('[PPG] MySQL CMS seed command is available: npm run db:seed');
