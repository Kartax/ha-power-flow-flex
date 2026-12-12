# Power Flow Flex

Power Flow Flex is a compact Home Assistant dashboard card for live power readings. It shows each solar array and battery separately instead of combining them into totals, so you can see what each device is doing at a glance.

- See solar output, battery charge and discharge power, and each battery's state of charge alongside household demand and grid import or export.
- Add your own devices, such as an EV charger or heat pump, whether they consume power, feed it back, or do both.
- Show only what you configure. Unavailable sensors display `N/A`; a measured zero still shows `0 W`.

Inspired by [Power Flow Card Plus](https://github.com/flixlix/power-flow-card-plus) by flixlix.

## Install

1. In Home Assistant, open **Settings → Marketplace → Add from link**. Paste `https://github.com/Kartax/ha-power-flow-flex` and select **Dashboard** if asked for a type. Connect GitHub if prompted. On installations that use HACS, use **HACS → Custom repositories** with the same repository and category.
2. Open **Power Flow Flex**, install it, then reload the browser. If you manage dashboard resources in YAML, follow the module URL shown by the installer instead of adding it twice.
3. Edit your dashboard, add a **Manual** card, and paste one of the examples below. Replace the example entity IDs with your own.

## Configuration examples

Both screenshots show the card with sample data in Home Assistant Light.

### Minimal configuration

Show household demand and one solar array. No grid, batteries, or additional devices are required.

```yaml
type: custom:ha-power-flow-flex
home: sensor.home_power
solar:
  - name: East PV
    power: sensor.east_pv_power
```

<img src="docs/images/ha-light-minimal.png" width="399" alt="Light theme: a single solar array centered above household demand">

### Full configuration

Show household demand, grid exchange, two solar arrays, two batteries, and additional devices.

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
  - name: Battery 2
    power: sensor.second_battery_power
    soc: sensor.second_battery_soc
devices:
  - name: EV charger
    power: sensor.ev_power
    icon: mdi:car-electric
  - name: Heat pump
    power: sensor.heat_pump_power
    icon: mdi:heat-pump
  - name: Pool
    power: sensor.pool_power
    icon: mdi:pool
```

<img src="docs/images/ha-light-full.png" width="399" alt="Light theme: two solar arrays, grid import, two batteries and three additional devices around the home">

Remove any unused fields or lists. Use sensors that report **power** (W or kW), not energy (kWh). The expected signs are **positive for grid import, battery discharging, and device consumption**; negative means the opposite. Use `invert_grid: true` for a grid sensor with reversed signs, or `invert: true` on an individual list entry. The up arrow marks export or discharging, and the down arrow marks consumption or charging. `home` is your measured household demand; the card does not infer a total from the connected devices.

## Development

To run the browser tests:

```sh
npm ci
npx playwright install chromium
npm test
```
