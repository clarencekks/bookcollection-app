import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { apiUrl, appUrl, localKeys, mailUrl, projectId } from './environment.js';

function client(key) {
  return createClient(apiUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const test = base.extend({
  accounts: async ({}, use) => {
    const keys = localKeys();
    const admin = client(keys.admin);
    const createdIds = new Set();
    const fresh = () => ({ email: 'e2e-' + randomUUID() + '@example.com', password: randomUUID() });

    async function create() {
      const account = fresh();
      const { data, error } = await admin.auth.admin.createUser({ ...account, email_confirm: true });
      if (error) throw new Error('Could not create a local test account: ' + error.message);
      account.id = data.user.id;
      createdIds.add(account.id);
      return account;
    }

    try {
      await use({
        fresh, create,
        track: id => createdIds.add(id),
        publicClient: () => client(keys.publishable),
      });
    } finally {
      const errors = [];
      for (const id of createdIds) {
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) errors.push(error.message);
      }
      if (errors.length) throw new Error('Could not clean up local test accounts: ' + errors.join(', '));
    }
  },
});

export { expect };

export async function logIn(page, account) {
  await page.goto('/');
  await page.getByLabel('電子郵件').fill(account.email);
  await page.getByLabel('密碼', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: '登入書庫' }).click();
  await expect(page.getByRole('heading', { name: '我的藏書' })).toBeVisible();
}

export async function signInClient(accounts, account) {
  const client = accounts.publicClient();
  const { error } = await client.auth.signInWithPassword(account);
  expect(error).toBeNull();
  return client;
}

export async function mailLink(request, email, type) {
  let matched;
  await expect.poll(async () => {
    const search = await request.get(mailUrl + '/api/v1/search', { params: { query: 'to:' + email } });
    if (!search.ok()) return false;
    const { messages } = await search.json();
    for (const item of messages ?? []) {
      const response = await request.get(mailUrl + '/api/v1/message/' + encodeURIComponent(item.ID));
      if (!response.ok()) continue;
      const { HTML } = await response.json();
      for (const [, href] of (HTML ?? '').matchAll(/href="([^"]*\/verify[^"]*)"/g)) {
        const url = new URL(href.replaceAll('&amp;', '&'));
        if (url.origin === apiUrl && url.searchParams.get('type') === type &&
            new URL(url.searchParams.get('redirect_to')).origin === appUrl) {
          matched = { url: url.href, messageId: item.ID };
          return true;
        }
      }
    }
    return false;
  }, { timeout: 15_000, message: 'Expected a local ' + type + ' email' }).toBe(true);
  const deleted = await request.delete(mailUrl + '/api/v1/messages', { data: { IDs: [matched.messageId] } });
  expect(deleted.ok(), 'remove the test email after reading it').toBe(true);
  return matched.url;
}

export function expireRecoveryLink(userId) {
  if (!/^[a-f0-9-]{36}$/i.test(userId)) throw new Error('Expected a local test user UUID.');
  const result = execFileSync('docker', [
    'exec', 'supabase_db_' + projectId, 'psql', '-U', 'postgres', '-d', 'postgres',
    '-v', 'ON_ERROR_STOP=1', '-c',
    "update auth.users set recovery_sent_at = now() - interval '2 days' where id = '" + userId + "'",
  ], { encoding: 'utf8', timeout: 10_000 });
  expect(result.trim()).toBe('UPDATE 1');
}
