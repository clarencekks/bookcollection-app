import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const appUrl = 'http://127.0.0.1:5174';
export const apiUrl = 'http://127.0.0.1:55321';
export const mailUrl = 'http://127.0.0.1:55324';
export const workdir = resolve('.e2e-local');
export const configPath = 'e2e/supabase.toml';
export const projectId = readFileSync(configPath, 'utf8').match(/^project_id = "([a-z0-9-]+)"$/m)?.[1];

if (!projectId) throw new Error('The E2E Supabase project ID is missing.');

const supabaseCli = resolve('node_modules/supabase/dist/supabase.js');

export function runSupabase(args, stdio) {
  if (!existsSync(supabaseCli)) throw new Error('The local Supabase CLI is missing. Run npm ci.');
  return execFileSync(process.execPath, [supabaseCli, ...args, '--workdir', workdir], {
    encoding: 'utf8',
    stdio,
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: '1' },
  });
}

export function localKeys() {
  if (!existsSync(supabaseCli)) throw new Error('The local Supabase CLI is missing. Run npm ci.');
  let output;
  try {
    output = runSupabase(['status', '-o', 'json'], ['ignore', 'pipe', 'pipe']);
  } catch {
    throw new Error('The dedicated E2E Supabase stack is unavailable. Start Docker and run npm run e2e:services -- start.');
  }

  let status;
  try {
    status = JSON.parse(output);
  } catch {
    throw new Error('The E2E Supabase CLI did not return valid status JSON.');
  }
  if (URL.parse(status.API_URL)?.origin !== apiUrl) {
    throw new Error('The E2E Supabase API must use ' + apiUrl + '. Check the test stack configuration.');
  }
  if (URL.parse(status.MAILPIT_URL ?? status.INBUCKET_URL)?.origin !== mailUrl) {
    throw new Error('The E2E Mailpit must use ' + mailUrl + '. Check the test stack configuration.');
  }

  const publishable = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
  const admin = status.SECRET_KEY ?? status.SERVICE_ROLE_KEY;
  if (!publishable || !admin) throw new Error('The local E2E Supabase stack did not supply test keys.');
  return { publishable, admin };
}
