# Power Flow Flex

[Deutsch](README.de.md)

Power Flow Flex is a compact power-flow card prototype for Home Assistant. It started with a simple problem: adding the readings from two solar installations or two batteries into a single dashboard value saves space, but hides what each device is doing.

The card shows individual solar output, battery charge or discharge power, and battery state of charge alongside household demand and grid import or export. Unconfigured devices and their connections are omitted; a configured sensor that is unavailable shows `N/A`, while a measured zero stays `0 W`. The planned configuration will also let you add devices such as an EV charger or heat pump, whether they draw power, feed it back, or do both.

## Preview

<table>
  <tr>
    <th>Home Assistant Light</th>
    <th>Home Assistant Dark</th>
    <th>Home Assistant Nord</th>
  </tr>
  <tr>
    <td><img src="docs/images/ha-light.png" width="267" alt="Light preview with two PV arrays, two discharging batteries and grid import"></td>
    <td><img src="docs/images/ha-dark.png" width="267" alt="Dark preview showing one battery charging, the other discharging and grid export"></td>
    <td><img src="docs/images/ha-nord.png" width="267" alt="Nord preview with one centered solar array at zero watts, no batteries and no pool"></td>
  </tr>
  <tr>
    <td>Two PV arrays and two batteries.</td>
    <td>One battery charges while the other discharges.</td>
    <td>One PV array; no batteries configured.</td>
  </tr>
</table>

Battery arrows indicate discharge (↑) and charge (↓). These screenshots show the local prototype with sample data, styled after the [Home Assistant default palettes](https://github.com/home-assistant/frontend/blob/dev/src/resources/theme/color/color.globals.ts) and the [community Nord theme](https://github.com/home-assistant-community-themes/nord). They are not captures from a running Home Assistant dashboard.

## Project status

This is a prototype, not yet an installable card. Open [`prototype/layout-studie.html`](prototype/layout-studie.html) directly in a browser to try the demo. To run the browser checks and regenerate the English screenshots:

```sh
npm ci
npx playwright install chromium
npm test
node prototype/capture-readme.mjs
```
