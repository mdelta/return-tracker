// Runs `ng build`, optionally passing SENTRY_DSN from the environment (ADR-0011).
// Invokes the Angular CLI via Node without a shell so define quotes survive on Windows too.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ng = createRequire(import.meta.url).resolve('@angular/cli/bin/ng.js');
const args = [ng, 'build', ...process.argv.slice(2)];
if (process.env.SENTRY_DSN) {
  args.push('--define', `SENTRY_DSN=${JSON.stringify(process.env.SENTRY_DSN)}`);
}
const { status } = spawnSync(process.execPath, args, { stdio: 'inherit' });
process.exit(status ?? 1);
