// Draws the app icons from static/icon.svg. Run after a change: node scripts/icons.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const dir = path.join(__dirname, '..', 'static');
  const svg = fs.readFileSync(path.join(dir, 'icon.svg'), 'utf8');
  const browser = await chromium.launch();
  for (const n of [180, 192, 512]) {
    const page = await browser.newPage({ viewport: { width: n, height: n } });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`);
    await page.screenshot({ path: path.join(dir, `icon-${n}.png`) });
  }
  await browser.close();
})();
