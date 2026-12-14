import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { parse } from 'yaml';
import { mdiHome, mdiTransmissionTower, mdiSolarPower, mdiBattery, mdiBattery70, mdiBattery40, mdiCarElectric, mdiHeatPump, mdiPool } from '@mdi/js';

const repo = new URL('../', import.meta.url);
const dir = new URL('docs/images/', repo);
const read = path => readFile(new URL(path, repo), 'utf8');
const [readme, cardModule] = await Promise.all([read('README.md'), read('ha-power-flow-flex.js')]);
const examples = [...readme.matchAll(/^### (Minimal|Full)(?: configuration)?\r?\n[\s\S]*?^```yaml\r?\n([\s\S]*?)^```/gm)];
assert.deepEqual(examples.map(([, name]) => name), ['Minimal', 'Full']);
const values = {
  home_power: [3200, 'W'], grid_power: [420, 'W'], east_pv_power: [1.7, 'kW'], west_pv_power: [930, 'W'],
  battery_power: [-550, 'W'], battery_soc: [75, '%'], second_battery_power: [700, 'W'], second_battery_soc: [42, '%'],
  ev_power: [1100, 'W'], heat_pump_power: [980, 'W'], pool_power: [0, 'W'],
};
const states = Object.fromEntries(Object.entries(values).map(([id, [state, unit]]) => [`sensor.${id}`, { state: String(state), attributes: { unit_of_measurement: unit } }]));
const icons = { 'mdi:home': mdiHome, 'mdi:transmission-tower': mdiTransmissionTower, 'mdi:solar-power': mdiSolarPower, 'mdi:battery': mdiBattery, 'mdi:battery-70': mdiBattery70, 'mdi:battery-40': mdiBattery40, 'mdi:car-electric': mdiCarElectric, 'mdi:heat-pump': mdiHeatPump, 'mdi:pool': mdiPool };
const fps = 20;
const framesPerLoop = 4 * fps;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); }
catch (error) { throw new Error('Install FFmpeg to regenerate the README animations.', { cause: error }); }
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 580, height: 600 }, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'no-preference' });
  const errors = [], remote = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) remote.push(request.url()); });
  await page.setContent(`<!doctype html><html lang="en"><style>
    body { margin: 0; font: 14px Arial, sans-serif; }
    #capture { box-sizing: content-box; width: 367px; padding: 16px; background: #fafafa;
      --primary-text-color: #212121; --secondary-text-color: #727272;
      --primary-color: #03a9f4; --ha-card-background: #fff; }
    ha-power-flow-flex { display: block; }
  </style><div id="capture"></div></html>`);
  await page.evaluate(iconPaths => {
    // Minimal frontend elements for local rendering of the actual card module.
    customElements.define('ha-card', class extends HTMLElement {
      connectedCallback() {
        Object.assign(this.style, { border: '1px solid #e0e0e0', borderRadius: '12px', boxSizing: 'border-box' });
      }
    });
    customElements.define('ha-icon', class extends HTMLElement {
      connectedCallback() {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.style.cssText = 'display:block;width:100%;height:100%;fill:currentColor';
        const path = document.createElementNS(ns, 'path');
        const data = iconPaths[this.getAttribute('icon')];
        if (!data) throw new Error(`Missing example icon: ${this.getAttribute('icon')}`);
        path.setAttribute('d', data);
        svg.append(path);
        this.replaceChildren(svg);
      }
    });
  }, icons);
  await page.addScriptTag({ type: 'module', content: cardModule });
  for (const [, name, yaml] of examples) {
    const config = parse(yaml);
    assert.equal(config.type, 'custom:ha-power-flow-flex');
    await page.evaluate(({ config, states }) => {
      const card = document.createElement('ha-power-flow-flex');
      card.setConfig(config);
      card.hass = { language: 'en', states };
      document.querySelector('#capture').replaceChildren(card);
    }, { config, states });
    const card = page.locator('ha-power-flow-flex');
    const labels = await card.locator('.node .label').allTextContents();
    assert.deepEqual(labels, name === 'Minimal' ? ['East PV'] : ['Home', 'Grid', 'East PV', 'West PV', 'Battery 1', 'Battery 2', 'EV charger', 'Heat pump', 'Pool']);
    assert.doesNotMatch(await card.innerText(), /N\/A/);
    assert.equal(await card.locator('path[data-flow]').count(), name === 'Minimal' ? 1 : 8);
    const image = `ha-light-${name.toLowerCase()}.gif`;
    assert.ok(readme.includes(`docs/images/${image}`));
    const capture = page.locator('#capture');
    const clock = await card.locator('svg.wires').evaluate(svg => {
      svg.pauseAnimations();
      // Start after every dot has begun, independently of the browser's capture speed.
      return Math.max(...[...svg.querySelectorAll('animateMotion')].map(motion => motion.getStartTime())) + 0.1;
    });
    assert.ok(Number.isFinite(clock), 'The configured example must have an active flow');
    const frames = [];
    for (let frame = 0; frame < framesPerLoop; frame++) {
      await card.locator('svg.wires').evaluate((svg, time) => svg.setCurrentTime(time), clock + frame / fps);
      frames.push(await capture.screenshot());
    }
    assert.ok(frames.some(frame => !frame.equals(frames[0])), 'The rendered animation must change across frames');
    execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0',
      '-filter_complex', '[0:v]split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
      '-loop', '0', fileURLToPath(new URL(image, dir)),
    ], { input: Buffer.concat(frames) });
    console.log(`Captured ${image} from README YAML`);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
} finally { await browser.close(); }
