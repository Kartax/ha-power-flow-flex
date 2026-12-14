# Power Flow Flex

Power Flow Flex is a compact Home Assistant dashboard card for live power readings. It shows each solar array and battery separately instead of combining them into totals, so you can see what each device is doing at a glance.

Animated dots follow rounded connections. You can set a custom color for each entity and optionally dim its tile and connection at low power.

The home border shows each source's share of measured incoming power, using the source's color without taking up extra space.

Each battery icon reflects its own state of charge alongside the exact percentage.

Inspired by the super [Power Flow Card Plus](https://github.com/flixlix/power-flow-card-plus) by flixlix.

## Install

1. In Home Assistant, open **Settings → Marketplace → Add from link**. Paste `https://github.com/Kartax/ha-power-flow-flex` and select **Dashboard** if asked for a type. Connect GitHub if prompted. On installations that use HACS, use **HACS → Custom repositories** with the same repository and category.
2. Edit your dashboard, add a **Manual** card, and paste one of the examples below. Replace the example entity IDs with your own.

## Configuration examples

Both animations use sample data in Home Assistant Light.

### Minimal

Show household demand and one solar array. No grid, batteries, or additional devices are required.

```yaml
type: custom:ha-power-flow-flex
home: sensor.home_power
solar:
  - name: East PV
    power: sensor.east_pv_power
```

<img src="docs/images/ha-light-minimal.gif" width="399" alt="Light theme: a single solar array feeding the home">

### Full

Show household demand, grid exchange, two solar arrays, two batteries, and additional devices. Selected entities use power-based coloring, and West PV uses a custom color.

```yaml
type: custom:ha-power-flow-flex
home: sensor.home_power
home_name: Home
grid: sensor.grid_power
grid_name: Grid
grid_color_by_power: true
solar:
  - name: East PV
    power: sensor.east_pv_power
    color_by_power: true
  - name: West PV
    power: sensor.west_pv_power
    color: '#b15a30'
    color_by_power: true
batteries:
  - name: Battery 1
    power: sensor.battery_power
    soc: sensor.battery_soc
    color_by_power: true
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
    color_by_power: true
```

<img src="docs/images/ha-light-full.gif" width="399" alt="Light theme: animated flows for two solar arrays, grid import, two batteries, and additional devices">

## YAML configuration reference

### Card options

| Parameter | Accepted value | Required | Behavior if omitted |
| --- | --- | --- | --- |
| `type` | `custom:ha-power-flow-flex` | Yes | Home Assistant needs this to load the custom card. |
| `title` | Non-empty string, e.g. `Power flow` | No | No title is displayed. |
| `home` | Power entity ID, e.g. `sensor.home_power` | No | The home node is displayed without a reading. The card does not calculate household demand from other sensors. |
| `home_name` | String, e.g. `Building`, or `null` | No | No label. An empty string or a key with no value also hides the label. |
| `grid` | Signed power entity ID, e.g. `sensor.grid_power` | No | No grid node or connection. |
| `grid_name` | String, e.g. `Meter`, or `null` | No | No label. An empty string or a key with no value also hides the label. A configured name stays the same for import and export. |
| `invert_grid` | YAML boolean: `true` or `false` | No | Defaults to `false`. Set `true` to reverse the sign of `grid`. |
| `home_color_by_power` | YAML boolean: `true` or `false` | No | Defaults to `false`. Set `true` to tint the home tile according to its `home` power reading. |
| `grid_color_by_power` | YAML boolean: `true` or `false` | No | Defaults to `false`. Set `true` to tint the grid tile and line according to its `grid` power reading. |
| `home_color` | CSS color string, e.g. `'#8b4290'` | No | Uses a muted shade based on the theme's text and card background colors. Does not recolor the other entities' lines. |
| `home_supply_border` | YAML boolean: `true` or `false` | No | Defaults to `true`. Set `false` to always use the normal home border. If there is no measured incoming power, the normal border is shown even when this option is enabled. |
| `grid_color` | CSS color string, e.g. `'#ca655f'` | No | Uses the existing theme color for the grid tile, line, and dot. |
| `solar` | List of PV entries | No | No PV nodes or connections. |
| `batteries` | List of battery entries | No | No battery nodes or connections. |
| `devices` | List of additional device entries | No | No additional device nodes or connections. |
| `animate` | YAML boolean: `true` or `false` | No | Defaults to `true`. Set `false` for static connection lines. |

### List entries

Each list entry can be an entity ID (`- sensor.east_pv_power`, shorthand for `- power: sensor.east_pv_power`) or an object with the fields below. Empty lists are allowed.

Solar arrays and batteries are each displayed in rows of up to four. Additional entries wrap to a new row.

| Parameter | Accepted value | Applies to | Required |
| --- | --- | --- | --- |
| `power` | Power entity ID, e.g. `sensor.battery_power` | All lists | Yes for `solar` and `devices`. A battery may omit it if `soc` is set. |
| `soc` | Entity ID for a numeric state of charge on a 0–100 percent scale, e.g. `sensor.battery_soc` | `batteries` only | No if `power` is set. A battery needs at least one of the two. |
| `name` | Non-empty string, e.g. `Garage battery` | All lists | No. If omitted or blank, the tile has no label and can take up less vertical space. |
| `icon` | Home Assistant icon ID, e.g. `mdi:car-electric` | All lists | No. PV uses a solar icon, batteries use their state-of-charge icon, and additional devices have no icon by default. An explicit `icon` overrides the default. |
| `invert` | YAML boolean: `true` or `false` | All lists | No. Defaults to `false`. Reverses the sign of `power`, not `soc`. PV is displayed as a magnitude, so the setting has no visible effect there. |
| `color_by_power` | YAML boolean: `true` or `false` | All lists | No. Defaults to `false`. Set `true` to tint this tile's background, border, and line according to its `power` reading. |
| `color` | CSS color string, e.g. `'#b15a30'`, `tomato`, or `'rgb(177, 90, 48)'` | All lists | No. Sets the base color of this tile's border, line, and dot, and the tint used when `color_by_power` is enabled. If omitted or invalid, the usual color is used. Quote hex values in YAML. |

### Sensor values and signs

- Use Home Assistant entity IDs in `domain.object_id` format. Power readings must be numeric, with unit `mW`, `W`, `kW`, or `MW` (case-sensitive). A missing or empty unit is treated as `W`. Energy readings in `Wh` or `kWh` are not supported.
- **Grid:** positive = import; negative = export. **Battery:** positive = discharging (↑); negative = charging (↓). **Additional devices:** positive = consumption (↓); negative = feed-in (↑). House demand and PV output are shown without a sign.
- The battery icon is an outline below 10%, fills in 10% steps, and is full at 100%. Without a configured `soc` sensor, the standard battery icon is shown without a percentage. Unavailable or out-of-range charge readings show a question-mark battery and `N/A` (`n.V.` in German). The charge/discharge arrows are unchanged.
- The home border divides its perimeter in proportion to measured incoming power: grid import, PV output, battery discharge, and additional devices feeding in. Export, charging, consumption, and unavailable readings do not count. The denominator is the sum of those inputs, not the house demand sensor. One source fills the entire border. Each segment uses its source's base color, including any custom color.
- An unconfigured value is omitted; an entry without any configured readings has no node or connection. A configured reading that is unavailable, non-numeric, or uses an unsupported power unit is shown as `N/A` (`n.V.` in German). A valid zero is shown as `0 W` for power or `0 %` for state of charge.
- Connections have rounded bends, even when animation is off. Animated dots follow the same routes. Higher power moves the dots faster, up to a speed limit. Zero or unavailable power has no dot. Reduced-motion preferences hide the dots without hiding the lines.
- When power-based coloring is enabled, the tile and its line use absolute power in watts: `-10 W` and `10 W` are equally faint, and the color reaches full strength at `±1,000 W`. Where lines overlap, the branch with the strongest displayed color is drawn on top. Text and icons keep their usual colors, and animated dots keep their base color for visibility. A missing or unavailable power reading (including a battery with only `soc`) is not dimmed.

