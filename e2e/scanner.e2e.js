import { test, expect, logIn } from './fixtures.js';

// Replaces the camera with a canvas stream that draws the EAN-13 at window.e2eBarcodeIndex (default 0).
function syntheticCamera(page, eans) {
  return page.addInitScript(eans => {
    const codes = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
    const alternate = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
    const parities = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
    const barcodes = eans.map(digits => {
      const parity = parities[digits[0]];
      const left = Array.from(digits.slice(1, 7), (digit, index) => (
        (parity[index] === 'L' ? codes : alternate)[digit]
      )).join('');
      const right = Array.from(digits.slice(7), digit => codes[digit].replace(/[01]/g, bit => bit === '0' ? '1' : '0')).join('');
      return '101' + left + '01010' + right + '101';
    });
    window.e2eBarcodeIndex = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 300;
      const context = canvas.getContext('2d');
      const stream = canvas.captureStream(12);
      window.e2eCameraTracks = stream.getVideoTracks();
      window.e2eFrames = 0;
      const draw = () => {
        window.e2eFrames += 1;
        context.fillStyle = 'white';
        context.fillRect(0, 0, 640, 300);
        context.fillStyle = 'black';
        Array.from(barcodes[window.e2eBarcodeIndex]).forEach((bit, i) => {
          if (bit === '1') context.fillRect(82 + i * 5, 40, 5, 220);
        });
      };
      draw();
      const timer = setInterval(() => {
        if (window.e2eCameraTracks.every(track => track.readyState === 'ended')) clearInterval(timer);
        else draw();
      }, 80);
      return stream;
    };
  }, eans);
}

test('decodes a synthetic EAN-13 on mobile and releases the camera', async ({ page, accounts }) => {
  await syntheticCamera(page, ['9780140328721']);
  await logIn(page, await accounts.create());
  await page.getByRole('button', { name: '掃描條碼' }).click();
  await expect(page.getByRole('textbox', { name: 'ISBN', exact: true })).toHaveValue('9780140328721');
  await expect(page.getByRole('region', { name: 'ISBN 查詢結果' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (
    window.e2eCameraTracks?.length === 1 && window.e2eCameraTracks[0].readyState === 'ended'
  ))).toBe(true);
});

test('a non-ISBN barcode keeps the scanner open until an ISBN is shown', async ({ page, accounts }) => {
  await syntheticCamera(page, ['4006381333931', '9780140328721']);
  await logIn(page, await accounts.create());
  await page.getByRole('button', { name: '掃描條碼' }).click();
  const scanner = page.getByRole('region', { name: 'ISBN 條碼掃描' });
  await expect(scanner.getByRole('status')).toContainText('請對準書本封底的 ISBN 條碼');
  const framesBefore = await page.evaluate(() => window.e2eFrames);
  await expect.poll(() => page.evaluate(() => window.e2eFrames)).toBeGreaterThan(framesBefore + 15);
  await expect(scanner).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'ISBN', exact: true })).toHaveValue('');
  expect(await page.evaluate(() => window.e2eCameraTracks[0].readyState)).toBe('live');

  await page.evaluate(() => { window.e2eBarcodeIndex = 1; });
  await expect(page.getByRole('textbox', { name: 'ISBN', exact: true })).toHaveValue('9780140328721');
  await expect(scanner).toHaveCount(0);
});

test('camera denial preserves manual ISBN input', async ({ page, accounts }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
  });
  await logIn(page, await accounts.create());
  await page.getByRole('button', { name: '掃描條碼' }).click();
  const scanner = page.getByRole('region', { name: 'ISBN 條碼掃描' });
  await expect(scanner.getByRole('status')).toContainText('相機無法使用');
  await scanner.getByRole('button', { name: '關閉相機' }).click();
  await page.getByRole('textbox', { name: 'ISBN', exact: true }).fill('0140328726');
  await page.getByRole('button', { name: '查詢', exact: true }).click();
  await expect(page.getByRole('region', { name: 'ISBN 查詢結果' })).toBeVisible();
});
