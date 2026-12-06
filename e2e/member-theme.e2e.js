import { test, expect, logIn, signInClient } from './fixtures.js';

const settingsRequest = url => url.pathname === '/rest/v1/member_settings';

async function openSettings(page) {
  await page.getByText('會員設定', { exact: true }).click();
  const select = page.getByLabel('顯示主題');
  await expect(select).toBeEnabled();
  return select;
}

test('persists a successful change, preserves theme on failure and resets it after sign-out', async ({ browser, page, accounts }) => {
  const owner = await accounts.create();
  const other = await accounts.create();
  await logIn(page, owner);
  const root = page.locator('html');
  const theme = await openSettings(page);
  await expect(theme).toHaveValue('light');

  await theme.focus();
  await theme.press('ArrowDown');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await page.getByRole('button', { name: '新增藏書' }).click();
  await expect(page.getByRole('dialog')).toHaveCSS('background-color', 'rgb(34, 44, 37)');
  await page.getByRole('button', { name: '取消' }).click();
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');

  const second = await browser.newPage();
  try {
    await logIn(second, owner);
    const saved = await openSettings(second);
    await expect(saved).toHaveValue('dark');
    let releaseSave;
    const failingSave = new Promise(resolve => { releaseSave = resolve; });
    await second.route(settingsRequest, async route => {
      if (route.request().method() !== 'POST') return route.continue();
      await failingSave;
      return route.fulfill({ status: 400, json: { message: 'Test request rejected' } });
    });
    try {
      await saved.selectOption('light');
      await expect(second.getByRole('status').filter({ hasText: '正在儲存主題' })).toBeVisible();
      await second.getByText('會員設定', { exact: true }).click();
    } finally {
      releaseSave();
    }
    await expect(second.getByRole('alert')).toContainText('無法儲存主題');
    await second.getByText('會員設定', { exact: true }).click();
    await expect(saved).toHaveValue('dark');
    await expect(second.locator('html')).toHaveAttribute('data-theme', 'dark');

    await second.unroute(settingsRequest);
    await saved.selectOption('light');
    await expect(second.locator('html')).toHaveAttribute('data-theme', 'light');
    await saved.selectOption('dark');
    await expect(second.locator('html')).toHaveAttribute('data-theme', 'dark');
  } finally {
    await second.close();
  }

  await page.getByRole('button', { name: '登出' }).click();
  await expect(page.getByRole('heading', { name: '登入書庫' })).toBeVisible();
  await expect(root).toHaveCSS('color-scheme', 'light');
  await logIn(page, other);
  await expect(await openSettings(page)).toHaveValue('light');
});

test('does not apply pending preferences after sign-out and can retry a failed settings load', async ({ page, accounts }) => {
  const owner = await accounts.create();
  const other = await accounts.create();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const ownerRequest = url => settingsRequest(url) && url.searchParams.get('user_id') === 'eq.' + owner.id;
  await page.route(ownerRequest, async route => {
    await gate;
    await route.fulfill({ json: [{ theme: 'dark' }] }).catch(() => {});
  }, { times: 1 });

  try {
    const request = page.waitForRequest(req => ownerRequest(new URL(req.url())));
    await logIn(page, owner);
    await request;
    await page.getByRole('button', { name: '登出' }).click();
    await expect(page.getByRole('heading', { name: '登入書庫' })).toBeVisible();
  } finally {
    release();
  }
  await page.route(settingsRequest, route => route.fulfill({ status: 400, json: { message: 'Test request rejected' } }), { times: 1 });
  await logIn(page, other);
  await page.getByText('會員設定', { exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('無法載入主題設定');
  await page.getByRole('button', { name: '重試' }).click();
  await expect(page.getByLabel('顯示主題')).toBeEnabled();
  await expect(page.getByLabel('顯示主題')).toHaveValue('light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('only the owner can read or write a valid saved theme', async ({ accounts }) => {
  const owner = await accounts.create();
  const other = await accounts.create();
  const own = await signInClient(accounts, owner);
  const outsider = await signInClient(accounts, other);
  const row = { user_id: owner.id, theme: 'dark' };
  expect((await own.from('member_settings').insert(row)).error).toBeNull();
  expect((await outsider.from('member_settings').select('theme').eq('user_id', owner.id)).data).toEqual([]);
  expect((await outsider.from('member_settings').upsert({ ...row, theme: 'light' })).error?.code).toBe('42501');
  const update = await outsider.from('member_settings').update({ theme: 'light' }).eq('user_id', owner.id).select();
  expect(update.error).toBeNull();
  expect(update.data).toEqual([]);
  expect((await own.from('member_settings').update({ theme: 'sepia' }).eq('user_id', owner.id)).error?.code).toBe('23514');
  const anonymous = accounts.publicClient();
  expect((await anonymous.from('member_settings').select('theme')).error?.code).toBe('42501');
  expect((await anonymous.from('member_settings').insert(row)).error?.code).toBe('42501');
  expect((await own.from('member_settings').select('theme').eq('user_id', owner.id).single()).data).toEqual({ theme: 'dark' });
});
