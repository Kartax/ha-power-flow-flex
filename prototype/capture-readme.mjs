import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Surface palettes sampled from the Home Assistant frontend and the community Nord theme.
// https://github.com/home-assistant/frontend/blob/dev/src/resources/theme/color/color.globals.ts
// https://github.com/home-assistant-community-themes/nord/blob/master/themes/nord.yaml
const themes = [
  { name: 'ha-light', state: 'day', page: '#fafafa', card: '#ffffff', ink: '#212121', muted: '#575757', solar: '#a66300', bat: '#26733c', grid: '#176c9d', car: '#296d9e', pool: '#007788', heat: '#784699' },
  { name: 'ha-dark', state: 'mixed', page: '#111111', card: '#1c1c1c', ink: '#e1e1e1', muted: '#aaa', solar: '#ffa64b', bat: '#70c89a', grid: '#76b4e2', car: '#75a9ff', pool: '#63c9d5', heat: '#c19ae7' },
  { name: 'ha-nord', state: 'unconfigured', page: '#2e3440', card: '#4c566a', ink: '#eceff4', muted: '#d8dee9', solar: '#ebcb8b', bat: '#a3be8c', grid: '#bf616a', car: '#81a1c1', pool: '#88c0d0', heat: '#b48ead' },
];
const labels = {
  'PV Kostal': 'East PV', 'PV Victron': 'West PV', 'Speicher I': 'Battery 1',
  'Speicher II': 'Battery 2', Haus: 'Home', Netzbezug: 'Grid Import',
  Einspeisung: 'Grid Export', 'Kein Fluss': 'No Grid Flow', Auto: 'EV',
  Wärmepumpe: 'Heat Pump', Aus: 'Off', 'n.V.': 'N/A',
};
const dir = new URL('../docs/images/', import.meta.url);
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 800 }, deviceScaleFactor: 2 });
  const errors = [], remote = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
  for (const { name, state, ...colors } of themes) {
    await page.goto(new URL('./layout-studie.html', import.meta.url).href);
    await page.locator(`[data-state="${state}"]`).click();
    const card = page.locator('.tiles');
    await card.evaluate((el, { labels, colors }) => {
      // Translate visible text only; the rendered card and its wiring stay intact.
      document.documentElement.lang = 'en';
      for (const [key, value] of Object.entries(colors)) el.style.setProperty(`--${key}`, value);
      el.style.color = 'var(--ink)';
      for (const node of el.querySelectorAll('.label, .sub, .val')) {
        const text = node.textContent.trim();
        node.textContent = labels[text] ?? text.replace(/(\d),(\d)/g, '$1.$2');
      }
      // Add themed padding around the card without changing its measured width.
      el.style.width = '367px';
      el.style.boxShadow = `0 0 0 1px color-mix(in srgb, ${colors.ink} 16%, transparent)`;
      el.parentElement.id = 'readme-capture';
      el.parentElement.style.cssText = `width:399px;padding:16px;background:${colors.page}`;
      el.parentElement.querySelectorAll('h2,.caption').forEach((node) => { node.hidden = true; });
    }, { labels, colors });
    const text = await card.innerText();
    assert.match(text, /East PV[\s\S]*Home/);
    assert.match(text, state === 'mixed' ? /Grid Export/ : /Grid Import/);
    assert.doesNotMatch(text, /Speicher|Wärmepumpe|Netzbezug|,\d/);
    if (state === 'unconfigured') assert.doesNotMatch(text, /Battery|West PV|Pool/);
    else assert.match(text, /West PV[\s\S]*Battery 1[\s\S]*Battery 2/);
    assert.ok(await card.locator('.label,.val,.sub').evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth + 1)));
    await page.locator('#readme-capture').screenshot({ path: fileURLToPath(new URL(`${name}.png`, dir)), animations: 'disabled' });
    console.log(`Captured ${name}.png (${state})`);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
} finally { await browser.close(); }
