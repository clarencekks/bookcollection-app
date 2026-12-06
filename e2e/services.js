import { copyFileSync, lstatSync, mkdirSync, readdirSync, realpathSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { configPath, projectId, runSupabase, workdir } from './environment.js';

function prepare() {
  const target = join(workdir, 'supabase');
  const config = join(target, 'config.toml');
  const migrations = join(target, 'migrations');
  mkdirSync(migrations, { recursive: true });
  if (realpathSync(migrations) !== migrations || lstatSync(config, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new Error('The generated E2E configuration must remain inside .e2e-local.');
  }
  copyFileSync(configPath, config);

  const source = 'supabase/migrations';
  const currentNames = new Set(readdirSync(source, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.sql'))
    .map(entry => entry.name));
  for (const entry of readdirSync(migrations, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error('Unexpected symlink in generated E2E migrations.');
    if (entry.isFile() && entry.name.endsWith('.sql') && !currentNames.has(entry.name)) {
      unlinkSync(join(migrations, entry.name));
    }
  }
  for (const name of currentNames) copyFileSync(join(source, name), join(migrations, name));
}

const action = process.argv[2];
switch (action) {
  case 'start':
    prepare();
    try {
      runSupabase(['start'], ['ignore', 'pipe', 'pipe']);
    } catch {
      console.error('Could not start the E2E Supabase stack. Check Docker and ports 55320–55324.');
      process.exitCode = 1;
      break;
    }
    try {
      runSupabase(['migration', 'up', '--local'], ['ignore', 'pipe', 'pipe']);
      console.log('E2E Supabase and Mailpit are ready.');
    } catch (error) {
      const details = error.stderr?.trim().split(/\r?\n/).filter(line => !line.includes('://')).slice(-8).join('\n');
      console.error('Could not apply the current migrations to the E2E database.');
      if (details) console.error(details);
      process.exitCode = 1;
    }
    break;
  case 'stop':
    runSupabase(['stop', '--project-id', projectId], 'inherit');
    break;
  default:
    console.error('Usage: npm run e2e:services -- start|stop');
    process.exitCode = 1;
}
