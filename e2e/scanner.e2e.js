import { test, expect, logIn } from './fixtures.js';

test('decodes a synthetic EAN-13 on mobile and releases the camera', async ({ page, accounts }) => {
  await page.addInitScript(() => {
    const codes = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
    const alternate = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
    const digits = '9780140328721';
    const parity = 'LGGLGL';
    const left = Array.from(digits.slice(1, 7), (digit, index) => (
      (parity[index] === 'L' ? codes : alternate)[digit]
    )).join('');
    const right = Array.from(digits.slice(7), digit => codes[digit].replace(/[01]/g, bit => bit === '0' ? '1' : '0')).join('');
    const barcode = '101' + left + '01010' + right + '101';
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 300;
      const context = canvas.getContext('2d');
      const stream = canvas.captureStream(12);
      window.e2eCameraTracks = stream.getVideoTracks();
      const draw = () => {
        context.fillStyle = 'white';
        context.fillRect(0, 0, 640, 300);
        context.fillStyle = 'black';
        Array.from(barcode).forEach((bit, i) => {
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
  });

  await logIn(page, await accounts.create());
  await page.getByRole('button', { name: '掃描條碼' }).click();
  await expect(page.getByRole('textbox', { name: 'ISBN', exact: true })).toHaveValue('9780140328721');
  await expect(page.getByRole('region', { name: 'ISBN 查詢結果' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (
    window.e2eCameraTracks?.length === 1 && window.e2eCameraTracks[0].readyState === 'ended'
  ))).toBe(true);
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
