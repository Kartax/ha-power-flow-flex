# Power Flow Flex

[Deutsch](README.de.md)

Power Flow Flex is a compact power-flow card for Home Assistant. It started with a simple problem: adding the readings from two solar installations or two batteries into a single dashboard value saves space, but hides what each device is doing.

The card shows individual solar output, battery charge or discharge power, and battery state of charge alongside household demand and grid import or export. Unconfigured devices and their connections are omitted; a configured sensor that is unavailable shows `N/A`, while a measured zero stays `0 W`. Add your own devices, such as an EV charger or heat pump, whether they draw power, feed it back, or do both.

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

## Install

1. In Home Assistant, open **Settings → Marketplace → Add from link**. Paste `https://github.com/Kartax/ha-power-flow-flex` and select **Dashboard** if asked for a type. Connect GitHub if prompted. On installations that use HACS, use **HACS → Custom repositories** with the same repository and category.
2. Open **Power Flow Flex**, install it, then reload the browser. If you manage dashboard resources in YAML, follow the module URL shown by the installer instead of adding it twice.
3. Edit your dashboard, add a **Manual** card, and paste the YAML below. Replace the example entity IDs with your own.

```yaml
type: custom:ha-power-flow-flex
home: sensor.home_power
grid: sensor.grid_power
solar:
  - name: East PV
    power: sensor.east_pv_power
  - name: West PV
    power: sensor.west_pv_power
batteries:
  - name: Battery 1
    power: sensor.battery_power
    soc: sensor.battery_soc
devices:
  - name: EV charger
    power: sensor.ev_power
    icon: mdi:car-electric
```

Remove any unused fields or lists. Use sensors that report **power** (W or kW), not energy (kWh). The expected signs are **positive for grid import, battery discharging, and device consumption**; negative means the opposite. Use `invert_grid: true` for a grid sensor with reversed signs, or `invert: true` on an individual list entry. The up arrow marks export or discharging, and the down arrow marks consumption or charging. `home` is your measured household demand; the card does not infer a total from the connected devices.

## Development

The card is an early release, installable by repository link rather than through the default catalog. Open [`prototype/layout-studie.html`](prototype/layout-studie.html) directly in a browser to try the original layout study. To run the browser checks and regenerate the English screenshots:

```sh
npm ci
npx playwright install chromium
npm test
node prototype/capture-readme.mjs
```
