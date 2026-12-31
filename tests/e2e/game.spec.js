import { expect, test } from '@playwright/test';

const open = async (page, query = '') => { page.on('pageerror', (e) => { throw e; }); await page.goto(`/?quality=low&seed=5${query.includes('flight') ? '' : '&flight=0'}${query}`); await page.waitForSelector('html[data-ready]'); };
const manual = (page) => page.evaluate(() => __game.manual(true));

// menu -> tour -> gear -> match. An arena is chosen on the map first, the card below opens it
const enter = async (page, arena) => { await page.locator(`[data-act=spot][data-v=${arena}]`).tap(); await page.locator(`[data-act=arena][data-v=${arena}]`).tap(); };
const closed = async (page, arena) => { await page.locator(`[data-act=spot][data-v=${arena}]`).tap(); await expect(page.locator(`[data-act=arena][data-v=${arena}]`)).toBeDisabled(); };
const solo = async (page, arena = 'dach') => { await page.locator('[data-act=solo]').tap(); await enter(page, arena); await page.locator('[data-act=fight]').tap(); };
const win = (page) => page.evaluate(() => { __game.state.score[0] = 9; __game.state.score[1] = 0; for (let i = 0; i < 90 && __game.mode === 'match'; i++) __game.run(1); });

test('menu, language, help and a match against the computer', async ({ page }) => {
  await open(page); await manual(page);
  await expect(page.locator('h1.logo')).toContainText('Rabatz');
  await page.locator('[data-act=language][data-v=en]').tap(); await expect(page.locator('[data-act=solo]')).toContainText('Alone');
  await page.locator('[data-act=how]').tap(); await expect(page.locator('[data-screen=how]')).toBeVisible(); await page.locator('[data-screen=how] [data-act=home]').tap();
  await solo(page);
  await page.evaluate(() => __game.run(3));
  expect(await page.evaluate(() => [__game.mode, __game.kind, __game.state.phase])).toEqual(['match', 'solo', 'play']);
  await page.locator('[data-act=pause]').tap(); const clock = await page.evaluate(() => { __game.run(2); return __game.state.clock; });
  await page.locator('[data-act=resume]').tap(); expect(await page.evaluate(() => { __game.run(1); return __game.state.clock; })).toBeLessThan(clock);
});

test('two thumbs: the stick runs while the button is pressed', async ({ page }) => {
  await open(page); await manual(page); await solo(page); await page.evaluate(() => __game.run(1.3));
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
  await open(page, '&seconds=4'); await manual(page); await solo(page);
  await page.keyboard.down('KeyW'); await page.evaluate(() => __game.run(1.6));
  expect(await page.evaluate(() => __game.state.players[__game.state.controlled[0]].want.x)).toBe(1); await page.keyboard.up('KeyW');
  await page.evaluate(() => { for (let i = 0; i < 90 && __game.mode === 'match'; i++) __game.run(1); });
  await expect(page.locator('[data-screen=end]')).toBeVisible(); await page.locator('[data-screen=end] [data-act=again]').tap(); expect(await page.evaluate(() => __game.mode)).toBe('match');
});

test('tour: a win opens the next arena and gives gear, both are still there after a reload', async ({ page }) => {
  await open(page, '&seconds=2'); await manual(page); await page.locator('[data-act=solo]').tap();
  await closed(page, 'kuehl'); await page.locator('[data-screen=tour] [data-act=level][data-v="2"]').tap();
  await enter(page, 'dach'); await page.locator('[data-act=fight]').tap(); await win(page);
  await expect(page.locator('[data-screen=end]')).toBeVisible(); await expect(page.locator('[data-screen=end]')).toContainText('Kralle'); await expect(page.locator('[data-screen=end]')).toContainText('Schweißer');
  await page.locator('[data-act=next]').tap(); await page.locator('[data-act=wear][data-v=kralle]').tap(); expect(await page.evaluate(() => __game.tour.gear.boots)).toBe('kralle');
  await page.locator('[data-act=fight]').tap(); expect(await page.evaluate(() => { __game.run(2); return [__game.state.danger.kind, __game.mode]; })).toEqual(['ice', 'match']);
  await page.reload(); await page.waitForSelector('html[data-ready]'); await manual(page); await page.locator('[data-act=solo]').tap();
  await expect(page.locator('[data-act=arena][data-v=kuehl]')).toBeEnabled(); await closed(page, 'linie');
  expect(await page.evaluate(() => [__game.tour.best, __game.tour.gear.boots])).toEqual([[3, 0, 0, 0, 0], 'kralle']);
});

test('map: the markers stand on the free part of the map, also on a small phone', async ({ page }) => {
  for (const size of [{ width: 390, height: 844 }, { width: 360, height: 600 }]) {
    await page.setViewportSize(size); await open(page); await manual(page); await page.locator('[data-act=solo]').tap(); await page.evaluate(() => __game.run(0.1));
    const card = await page.locator('.site').boundingBox(), at = [];
    for (const id of ['dach', 'kuehl', 'linie', 'schmelze', 'kanal']) at.push(await page.locator(`[data-act=spot][data-v=${id}]`).boundingBox());
    for (const b of at) { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(size.width); expect(b.y).toBeGreaterThan(50); expect(b.y + b.height).toBeLessThanOrEqual(card.y + 2); }
    for (let i = 1; i < 5; i++) expect(at[i].y).toBeLessThan(at[i - 1].y); // from the bottom to the top
  }
});

test('flight: the helicopter shows the arena, a tap or its end starts the match', async ({ page }) => {
  await open(page, '&flight=1'); await manual(page); await solo(page);
  const fly = (n) => page.evaluate((k) => { for (let i = 0; i < k; i++) __game.view.render(__game.state, 0.1); __game.run(0); return [__game.mode, __game.state.phase]; }, n);
  await fly(5); await expect(page.locator('[data-card=place]')).toContainText('Dach 44'); expect((await fly(1))[0]).toBe('flight');
  await fly(70); await expect(page.locator('[data-card=crews]')).toBeVisible(); await page.locator('[data-act=land]').tap(); expect(await page.evaluate(() => __game.mode)).toBe('match');
  expect(await page.evaluate(() => { __game.run(3); return __game.state.phase; })).toBe('play');
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await page.waitForSelector('html[data-ready]'); await manual(page); await solo(page);
  expect((await fly(25))[0]).toBe('flight'); expect((await fly(8))[0]).toBe('match'); // a still picture for three seconds
});

test('a pause while charging does not throw the ball afterwards', async ({ page }) => {
  await open(page, '&arena=dach'); await manual(page); await page.evaluate(() => __game.run(1.5));
  await page.evaluate(() => { const s = __game.state, p = s.players[1]; Object.assign(p, { x: -2, z: 0, down: 0, act: null }); s.controlled[0] = 1; Object.assign(s.ball, { owner: 1, mode: 'held', team: 0 }); p.hold = 0; });
  await page.keyboard.down('KeyG'); await page.evaluate(() => __game.run(0.2)); expect(await page.evaluate(() => __game.state.charge[0])).toBeGreaterThan(0.1);
  await page.locator('[data-act=pause]').tap(); await page.keyboard.up('KeyG'); await page.locator('[data-act=resume]').tap();
  expect(await page.evaluate(() => { __game.run(0.1); return [__game.state.charge[0], __game.state.players[1].act]; })).toEqual([0, null]);
});

test('champion: winning Kanal X shows the scene, all stars unlock black chrome', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('rabatz-tour')) localStorage.setItem('rabatz-tour', JSON.stringify({ best: [3, 3, 3, 3, 0] })); });
  await open(page, '&seconds=2'); await manual(page); await page.locator('[data-act=solo]').tap(); await page.locator('[data-screen=tour] [data-act=level][data-v="2"]').tap();
  await enter(page, 'kanal'); await page.locator('[data-act=fight]').tap(); await win(page);
  await expect(page.locator('[data-screen=champion]')).toBeVisible(); await page.evaluate(() => __game.run(1)); await page.locator('[data-act=crowned]').tap(); await expect(page.locator('[data-screen=end]')).toBeVisible();
  await page.locator('[data-screen=end] [data-act=tour]').tap(); await enter(page, 'dach'); await page.locator('[data-act=look]').tap(); expect(await page.evaluate(() => __game.tour.look)).toBe(true);
});

test('broken progress gives a fresh start and keeps the language', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('rabatz-tour', '{"best":['); localStorage.setItem('rabatz-2', '{"language":"en"}'); });
  await open(page); await expect(page.locator('[data-act=solo]')).toContainText('Alone'); expect(await page.evaluate(() => __game.tour.best)).toEqual([0, 0, 0, 0, 0]);
});

test('no new shaders in the middle of a match: not for the first train and not when the quality goes down', async ({ page }) => {
  page.on('pageerror', (e) => { throw e; }); await page.setViewportSize({ width: 200, height: 430 }); await page.goto('/?seed=5&flight=0&arena=linie'); await page.waitForSelector('html[data-ready]'); await manual(page);
  const [start, ...later] = await page.evaluate(() => {
    const { view } = __game, list = []; __game.run(1.5); list.push(view.shaders);
    Object.assign(__game.state.danger, { kind: 'train', phase: 'warn', t: 0.3, dir: 1, pos: -24, mask: 0 }); __game.run(0.2); list.push(view.shaders); __game.run(0.4); list.push(view.shaders);
    view.event({ type: 'ko', player: 7, x: 2, z: 2, by: 'train' }); __game.state.wreck = 3; __game.state.item = { kind: 'stim', x: 1, z: 1, t: 1 }; __game.run(0.05); list.push(view.shaders);
    view.lower(); __game.run(0.05); list.push(view.shaders); return list;
  });
  expect(later).toEqual(later.map(() => start));
});

test('changing the arena 20 times does not use more and more graphics memory', async ({ page }) => {
  await open(page); await manual(page);
  const at = await page.evaluate(async () => {
    const ids = ['dach', 'kuehl', 'linie', 'schmelze', 'kanal'], list = [], crew = (c) => ({ id: 'x', color: c, keeper: '#ffffff', suit: '#333333', plate: '#888888', players: Array.from({ length: 6 }, (_, i) => ({ name: 'x', nr: i, skin: '#aa8866', crest: 'fin' })) });
    for (let i = 0; i < 20; i++) { __game.view.setArena({ arena: ids[i % 5], teams: [crew('#c6ff2e'), crew('#ff2e7e')], gear: [i % 2 ? { armour: 'klotz', arm: 'beben', boots: 'bulle' } : null, null] }); __game.run(0.05); if (i % 5 === 4) list.push(__game.view.memory); await new Promise((d) => setTimeout(d)); }
    return list;
  });
  expect(at[3].geometries).toBeLessThanOrEqual(at[1].geometries + 2); expect(at[3].textures).toBeLessThanOrEqual(at[1].textures + 2);
});

test('two phones connect directly, choose, play, pause, play again and part', async ({ page, browser }) => {
  await page.addInitScript(() => localStorage.setItem('rabatz-tour', JSON.stringify({ best: [1] })));
  const other = await (await browser.newContext()).newPage();
  await open(page, '&seconds=6'); await open(other);
  await page.locator('[data-act=link]').tap(); await other.locator('[data-act=link]').tap();
  await page.locator('[data-act=host]').tap(); await other.locator('[data-act=join]').tap();
  await expect(page.locator('[data-r=qr] svg')).toBeVisible(); await expect(other.locator('video')).toBeVisible();
  await other.locator('[data-r=paste]').fill('R1O~wrong'); await expect(other.locator('[data-r=warn]')).not.toBeEmpty();
  await other.locator('[data-r=paste]').fill(await page.evaluate(() => __game.code)); await expect(other.locator('[data-r=qr] svg')).toBeVisible();
  await page.waitForTimeout(12_000); // people need a moment until the second scan
  await page.locator('[data-act=answer]').tap(); await page.locator('[data-r=paste]').fill(await other.evaluate(() => __game.code));
  // the host has won the first arena, so both may use what it has unlocked
  await expect(page.locator('[data-act=ready]')).toBeVisible(); await expect(other.locator('[data-act=ready]')).toBeVisible();
  await page.locator('[data-act=place][data-v=kuehl]').tap(); await expect.poll(() => other.evaluate(() => __game.lobby.arena)).toBe('kuehl');
  await other.locator('[data-act=wear][data-v=kralle]').click(); await expect.poll(() => page.evaluate(() => __game.lobby.other.gear.boots)).toBe('kralle');
  await page.locator('[data-act=ready]').tap(); await other.locator('[data-act=ready]').click();
  await expect.poll(() => page.evaluate(() => `${__game.kind} ${__game.mode}`)).toBe('host match');
  await expect.poll(() => other.evaluate(() => `${__game.kind} ${__game.mode} ${__game.state.phase}`)).toBe('guest match play');
  expect(await other.evaluate(() => __game.state.danger.kind)).toBe('ice'); expect(await page.evaluate(() => __game.tour.best)).toEqual([1, 0, 0, 0, 0]);
  // the guest pushes upwards on the own screen: on the field this is -x
  await other.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => __game.state.players[__game.state.controlled[1]].want.x)).toBe(-1);
  await other.keyboard.up('KeyW');
  await other.locator('[data-act=pause]').tap(); await expect(page.locator('[data-screen=pause]')).toBeVisible();
  await page.locator('[data-act=resume]').tap(); await expect(other.locator('[data-screen=pause]')).toBeHidden();
  await page.evaluate(() => { __game.state.score[0] = 3; __game.state.score[1] = 1; });
  await expect(other.locator('[data-screen=end]')).toBeVisible({ timeout: 60_000 }); await expect(other.locator('[data-r=score]')).toContainText(':');
  expect(await page.evaluate(() => __game.tour.best)).toEqual([1, 0, 0, 0, 0]);
  await other.locator('[data-screen=end] [data-act=again]').tap();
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

test('last shift: a thumb pushes the crew, pause, the end shows the gates, and the tour still works afterwards', async ({ page }) => {
  await open(page, '&seconds=2'); await manual(page); await page.locator('[data-screen=menu] [data-act=shift]').tap();
  await page.locator('[data-act=card][data-v=bank]').tap(); await expect(page.locator('[data-act=card][data-v=bank]')).toHaveAttribute('aria-checked', 'true');
  await page.locator('[data-screen=shift] [data-act=shiftgo]').tap(); await page.evaluate(() => __game.run(0.5));
  const cdp = await page.context().newCDPSession(page), touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 600, id: 1 }] });
  await touch('touchStart', 200); await touch('touchMove', 120); await page.evaluate(() => __game.run(0.5)); await touch('touchEnd');
  expect(await page.evaluate(() => [__game.shift.x < -1.5, __game.shift.card, __game.shift.balls.length > 0])).toEqual([true, 'bank', true]);
  await page.locator('[data-act=shiftpause]').tap(); await expect(page.locator('[data-screen=pause]')).toBeVisible();
  const t = await page.evaluate(() => { __game.run(1); return __game.shift.t; }); await page.locator('[data-act=resume]').tap(); expect(await page.evaluate(() => { __game.run(1); return __game.shift.t; })).toBeGreaterThan(t);
  await page.evaluate(() => { __game.shift.n = 300; for (let i = 0; i < 40 && __game.shift.log.length < 1; i++) __game.run(1); __game.shift.n = 1; for (let i = 0; i < 100 && __game.shift.phase === 'play'; i++) __game.run(1); __game.run(2); });
  await expect(page.locator('[data-screen=shiftend]')).toBeVisible(); await expect(page.locator('.path li.weak')).toHaveCount(1);
  await page.locator('[data-screen=shiftend] [data-act=shiftgo]').tap(); expect(await page.evaluate(() => __game.shift.t)).toBeLessThan(1);
  await page.locator('[data-act=shiftpause]').tap(); await page.locator('[data-screen=pause] [data-act=home]').tap();
  await solo(page); await page.evaluate(() => __game.run(2)); expect(await page.evaluate(() => [__game.mode, __game.kind])).toEqual(['match', 'solo']);
});

test('last shift: every level can be chosen and drawn, a win is kept and leads to the next one', async ({ page }) => {
  await open(page); await manual(page); await page.locator('[data-screen=menu] [data-act=shift]').tap();
  for (const v of [2, 1, 0]) {
    await page.locator(`[data-act=street][data-v="${v}"]`).tap(); await expect(page.locator(`[data-act=street][data-v="${v}"]`)).toHaveAttribute('aria-checked', 'true');
    await page.locator('[data-screen=shift] [data-act=shiftgo]').tap(); await page.evaluate(() => { for (let i = 0; i < 95 && !__game.shift.boss; i++) { __game.shift.n = __game.shift.t < 60 ? 900 : 150; if (__game.shift.t > 66) __game.shift.tempo = 0; __game.run(1); } }); expect(await page.evaluate(() => __game.shift.boss.kind)).toBe(['plain', 'guard', 'thrower'][v]);
    if (v) { await page.locator('[data-act=shiftpause]').tap(); await page.locator('[data-screen=pause] [data-act=home]').tap(); await page.locator('[data-screen=menu] [data-act=shift]').tap(); }
  }
  await page.evaluate(() => { __game.shift.boss.hp = 1; __game.shift.n = 900; for (let i = 0; i < 20 && __game.shift.phase === 'play'; i++) __game.run(1); __game.run(3); });
  await page.locator('[data-act=shiftnext]').tap(); await expect(page.locator('[data-act=street][data-v="1"]')).toHaveAttribute('aria-checked', 'true'); await expect(page.locator('[data-act=street][data-v="0"]')).toHaveClass(/done/);
});
