import { expect, test } from '@playwright/test';

const open = async (page, query = '') => { page.on('pageerror', (e) => { throw e; }); await page.goto(`/?quality=low&seed=5${query}`); await page.waitForSelector('html[data-ready]'); };
const manual = (page) => page.evaluate(() => __game.manual(true));

test('menu, language, help and a match against the computer', async ({ page }) => {
  await open(page); await manual(page);
  await expect(page.locator('.logo')).toContainText('Rabatz');
  await page.locator('[data-act=language][data-v=en]').tap(); await expect(page.locator('[data-act=solo]')).toContainText('Alone');
  await page.locator('[data-act=how]').tap(); await expect(page.locator('[data-screen=how]')).toBeVisible(); await page.locator('[data-screen=how] [data-act=home]').tap();
  await page.locator('[data-act=solo]').tap();
  await page.evaluate(() => __game.run(3));
  expect(await page.evaluate(() => [__game.mode, __game.kind, __game.state.phase])).toEqual(['match', 'solo', 'play']);
  await page.locator('[data-act=pause]').tap(); const clock = await page.evaluate(() => { __game.run(2); return __game.state.clock; });
  await page.locator('[data-act=resume]').tap(); expect(await page.evaluate(() => { __game.run(1); return __game.state.clock; })).toBeLessThan(clock);
});

test('two thumbs: the stick runs while the button is pressed', async ({ page }) => {
  await open(page); await manual(page); await page.locator('[data-act=solo]').tap(); await page.evaluate(() => __game.run(1.3));
  const cdp = await page.context().newCDPSession(page), box = await page.locator('.act.b').boundingBox();
  const stick = (x, y) => ({ x, y, id: 1 }), button = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 };
  const x0 = await page.evaluate(() => __game.state.players[__game.state.controlled[0]].x);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick(110, 640)] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [stick(110, 700)] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick(110, 700), button] });
  const x1 = await page.evaluate(() => { const id = __game.state.controlled[0]; __game.run(0.25); return __game.state.players[id].x; });
  expect(x1).toBeLessThan(x0 - 0.5);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});

test('a match runs up to the final whistle, then a rematch', async ({ page }) => {
  await open(page, '&seconds=4'); await manual(page); await page.locator('[data-act=solo]').tap();
  await page.keyboard.down('KeyW'); await page.evaluate(() => __game.run(1.6));
  expect(await page.evaluate(() => __game.state.players[__game.state.controlled[0]].want.x)).toBe(1); await page.keyboard.up('KeyW');
  await page.evaluate(() => { for (let i = 0; i < 90 && __game.mode === 'match'; i++) __game.run(1); });
  await expect(page.locator('[data-screen=end]')).toBeVisible(); await page.locator('[data-act=again]').tap(); expect(await page.evaluate(() => __game.mode)).toBe('match');
});

test('two phones connect directly, play, pause, play again and part', async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  await open(page, '&seconds=6'); await open(other);
  await page.locator('[data-act=link]').tap(); await other.locator('[data-act=link]').tap();
  await page.locator('[data-act=host]').tap(); await other.locator('[data-act=join]').tap();
  await expect(page.locator('[data-r=qr] svg')).toBeVisible(); await expect(other.locator('video')).toBeVisible();
  await other.locator('[data-r=paste]').fill('R1O~wrong'); await expect(other.locator('[data-r=warn]')).not.toBeEmpty();
  await other.locator('[data-r=paste]').fill(await page.evaluate(() => __game.code)); await expect(other.locator('[data-r=qr] svg')).toBeVisible();
  await page.waitForTimeout(12_000); // people need a moment until the second scan
  await page.locator('[data-act=answer]').tap(); await page.locator('[data-r=paste]').fill(await other.evaluate(() => __game.code));
  await expect.poll(() => page.evaluate(() => `${__game.kind} ${__game.mode}`)).toBe('host match');
  await expect.poll(() => other.evaluate(() => `${__game.kind} ${__game.mode} ${__game.state.phase}`)).toBe('guest match play');
  // the guest pushes upwards on the own screen: on the field this is -x
  await other.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => __game.state.players[__game.state.controlled[1]].want.x)).toBe(-1);
  await other.keyboard.up('KeyW');
  await other.locator('[data-act=pause]').tap(); await expect(page.locator('[data-screen=pause]')).toBeVisible();
  await page.locator('[data-act=resume]').tap(); await expect(other.locator('[data-screen=pause]')).toBeHidden();
  await page.evaluate(() => { __game.state.score[0] = 3; __game.state.score[1] = 1; });
  await expect(other.locator('[data-screen=end]')).toBeVisible({ timeout: 60_000 }); await expect(other.locator('[data-r=score]')).toContainText(':');
  await other.locator('[data-act=again]').tap();
  await expect.poll(() => other.evaluate(() => `${__game.mode} ${__game.state.phase}`)).toMatch(/match (kickoff|play)/); expect(await page.evaluate(() => __game.mode)).toBe('match');
  await page.locator('[data-act=pause]').tap(); await page.locator('[data-screen=pause] [data-act=home]').tap();
  await expect(other.locator('[data-screen=link]')).toBeVisible(); await expect(other.locator('[data-r=warn]')).not.toBeEmpty();
});

test('a drawn QR code can be read again', async ({ page }) => {
  await open(page); await page.locator('[data-act=link]').tap(); await page.locator('[data-act=host]').tap(); await expect(page.locator('[data-r=qr] svg')).toBeVisible();
  const jsQR = (await import('jsqr')).default;
  const { data, w, h } = await page.evaluate(async () => {
    const svg = document.querySelector('[data-r=qr] svg').outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"'), img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return { data: [...g.getImageData(0, 0, 400, 400).data], w: 400, h: 400 };
  });
  expect((jsQR.default || jsQR)(Uint8ClampedArray.from(data), w, h).data).toBe(await page.evaluate(() => __game.code));
});

test('inside a frame the game says why two phones do not work there', async ({ page }) => {
  await page.goto('/'); await page.setContent('<iframe src="/single.html?quality=low" style="width:380px;height:800px"></iframe>');
  const inside = page.frameLocator('iframe'); await inside.locator('[data-act=link]').tap();
  await expect(inside.locator('[data-screen=link]')).toContainText('Vorschau');
});
