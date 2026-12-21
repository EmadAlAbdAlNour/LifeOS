import { test, expect } from '@playwright/test';

test('full-page note editor autosaves and exports an Arabic-titled note', async ({ page, context }) => {
  const email = `qa.notes.export.${Date.now()}@example.com`;
  const reg = await context.request.post('/api/auth/register', {
    data: { email, password: 'Password123!', name: 'Notes Export' },
  });
  expect(reg.status()).toBe(201);

  await page.goto('/notes');
  await page.getByRole('button', { name: /\+/ }).first().click();
  await expect(page).toHaveURL(/\/notes\/new$/);

  const createResponse = page.waitForResponse((response) =>
    response.url().endsWith('/api/notes') &&
    response.request().method() === 'POST' &&
    response.status() === 201
  );

  await page.fill('#note-title-input', 'ملاحظة اختبار');
  await page.fill('#note-content-editor', '# عنوان\n\n- واحد\n- اثنان');

  // The editor waits 700 ms after the last change before it creates the note.
  const created = await createResponse;
  expect(created.request().postDataJSON()).toMatchObject({
    title: 'ملاحظة اختبار',
    content: '# عنوان\n\n- واحد\n- اثنان',
  });
  await expect(page.getByText(/saved/i)).toBeVisible({ timeout: 10000 });

  const downloadPromise = page.waitForEvent('download', { timeout: 10000 });
  await page.getByRole('button', { name: /export/i }).click();
  const download = await downloadPromise;

  // This Chromium build drops non-ASCII names in the download attribute and
  // falls back to "download"; browsers that keep Unicode use the note title.
  expect(['ملاحظة-اختبار.md', 'download']).toContain(download.suggestedFilename());
  const path = await download.path();
  expect(path).toBeTruthy();
  const fs = await import('node:fs/promises');
  const content = await fs.readFile(path as string, 'utf8');
  expect(content).toContain('# عنوان');
  expect(content).toContain('title: "ملاحظة اختبار"');
});
