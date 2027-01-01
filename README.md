# ha-surf-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-surf-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-surf-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-surf-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-surf-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-surf-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-surf-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-surf-card)](https://github.com/juju35/ha-surf-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-surf-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/images/icon.svg" alt="Surf Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-surf-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://github.com/LuckyTriple7/ha-beach-weather"><img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/images/beach_weather.png" alt="Beach Weather" height="48"></a>
</p>

**When to go in the water.** The swell, the wind and the tide hour by hour at your spots, with a mark for each hour and the best slot of the day, under a wave as big as the swell.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-surf-card&category=plugin)

| Card | Type | What it shows |
|---|---|---|
| [Surf](#screenshots) | `custom:surf-card` | The days with their mark, the chart of the day (swell, wind, tide) with the best slot, a word of advice, the figures, and your spots ranked. |
| [Surf mini](#surf-mini) | `custom:surf-mini-card` | The mark of up to three spots with the hour to go, or the days of the only one. |

| A good day | Your spots |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-good.png" alt="A good day" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-spots.png" alt="Your spots" width="400"> |

## Features

- **Best slot**: the hours that go well together, highlighted on the chart and said in words — *Go at 13:00*, *Go now, until 15:00* —, and the next good day when today is not
- **A mark out of ten** for each hour of daylight, from the swell's size and period, the wind and the direction of the beach
- **Hour by hour**: the swell's bars in the colour of their mark, the wind's arrows (green offshore, amber cross-shore, red onshore) in knots, and the tide's curve with its turns
- **Too big, or flat**: over `max_height` the card tells you to stay on the beach; under 30 cm it says so too
- **Several spots**, foldable, ranked by their mark; a tap shows one
- **Water temperature**, with the wetsuit that goes with it
- **Illustrated header**: the wave is as big as the swell, the surfer rides it or waits on the board; the headland and its lighthouse; night with a dark theme
- **Auto-discovery** of the beaches of the integration below; or every reading by hand
- Metres or feet, 12 or 24 h, following Home Assistant
- **Mini card**: the marks of your spots and the best slot; its zoom button opens the full card in place
- **Tap** a tile or a figure to open its entity's details
- Visual editor for both cards, light and dark themes, 22 languages, no external dependency

## Supported integrations

The card needs the swell in the hours to come. This integration gives everything, and is found by itself:

| | Integration | What the cards show |
|:---:|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/images/beach_weather.png" alt="Beach Weather" width="16"> | [Beach Weather](https://github.com/LuckyTriple7/ha-beach-weather) | The swell, its period and direction for the next 48 hours, the wind, the water; one device per beach |
| | [Any sensor](https://www.home-assistant.io/integrations/template/) (by hand) | The present readings; the hours to come when the sensor has a `forecast` attribute (see [Your own sensors](#your-own-sensors)) |
| | [Any weather entity](https://www.home-assistant.io/integrations/#weather) (by hand) | The hourly wind |

## Prerequisites

- Home Assistant 2024.8 or later
- A swell height sensor, best with its hourly forecast
- The direction of the beach (`facing`), to tell an offshore wind from an onshore one

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-surf-card&category=plugin)

Then click **Install**, and reload your browser when the Marketplace asks you to.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-surf-card` — Type: **Dashboard**
3. Open **Surf Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you: `/local/community/ha-surf-card/ha-surf-card.js`.

### Manual

1. Download `ha-surf-card.js` and the `ha-surf-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-surf-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → Resources** → Add resource:
   - URL: `/local/ha-surf-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

Every option is in the visual editor, except `spots`. In YAML:

```yaml
# Everything found by itself, for beaches that look west
type: custom:surf-card
facing: 270

# Named spots, each with its own direction, and the tide
type: custom:surf-card
spots:
  - name: La Torche
    facing: 260
  - name: Guidel
    facing: 225
tide_high: sensor.next_high_water
max_height: 2.5

# A spot by hand
type: custom:surf-card
spots:
  - name: Home beach
    facing: 300
    swell: sensor.buoy_swell_height
    period: sensor.buoy_swell_period
    direction: sensor.buoy_swell_direction
    weather: weather.home

# The mini card
type: custom:surf-mini-card
facing: 270
```

| Option | Type | Default | Description |
|---|---|---|---|
| `device` | string or list |  | The beaches to show; by default all of them |
| `area` | string |  | Only the beaches of this area |
| `facing` | number |  | Where the beach looks, out to sea, in degrees: 0 north, 90 east, 180 south, 270 west; for every spot that has none of its own |
| `max_height` | number | `3` | *Too big* over this swell (m) |
| `spots` | list | found | The spots, in this order (see below) — **YAML only** |
| `tide_high` | string |  | A timestamp sensor: a high water, the next or the last |
| `tide_low` | string |  | A low water, when there is no high one |
| `title` | string | the spot's name | Card title |
| `show_title` | boolean | `true` | Show the title |
| `show_subtitle` | boolean | `true` | The line under the title |
| `navigation_path` | string | | A tap on the header opens this dashboard path |
| `illustration` | boolean | `true` | The illustrated header (`false`: the classic header) |
| `illustration_theme` | string | `auto` | `auto` (follows the Home Assistant theme: night with a dark theme, day with a light theme), `day` or `night` |
| `animations` | boolean | `true` | The header's animations. `false` stops everything that moves in this card, its transitions too |
| `zoom` | boolean | `true` | Mini card: the zoom button |
| `language` | string | Home Assistant's | Advanced: one of the [languages](#translations) |

Both cards take every option; the mini card uses the ones of its sections once zoomed in. Only `zoom` is its own.

Each item of `spots` is a name, or an object:

| Key | Description |
|---|---|
| `name` | Its name; found by it among the beaches of the integration |
| `device` | Its device, when the name is not enough |
| `facing` | Where the beach looks (degrees) |
| `swell`, `period`, `direction` | The swell's height, period and direction |
| `wind`, `wind_direction` | The present wind |
| `weather` | The weather entity of the hourly wind |
| `water` | The water temperature |

### Your own sensors

`swell`, `period` and `direction` give the hours to come in a `forecast` attribute, a list of `{time, value}` (in UTC when the time does not say otherwise; the heights in metres). Every three or six hours will do, the hours in between are worked out:

```yaml
forecast:
  - time: "2026-12-22T13:00"
    value: 1.6
  - time: "2026-12-22T14:00"
    value: 1.7
```

### A notification

The card's mark is not an entity. For a message on the phone, use the integration's own readings: here Beach Weather's surf score, in daylight:

```yaml
automation:
  - alias: Good surf
    triggers:
      - trigger: numeric_state
        entity_id: sensor.la_torche_surf_score
        above: 70
    conditions:
      - condition: sun
        after: sunrise
        before: sunset
    actions:
      - action: notify.notify
        data:
          message: "La Torche: the surf score is {{ states('sensor.la_torche_surf_score') }}"
```

## Screenshots

| Too big | Flat | Narrow |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-big.png" alt="Too big" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-flat.png" alt="Flat" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-narrow.png" alt="Narrow" width="300"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-big-dark.png" alt="Too big, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-flat-dark.png" alt="Flat, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-narrow-dark.png" alt="Narrow, dark" width="300"> |

| A good day, dark | Your spots, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-good-dark.png" alt="A good day, dark" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-spots-dark.png" alt="Your spots, dark" width="400"> |

### Animations

**Good day**: the wave and the surfer move with the swell. **Flat**: a ripple, and the surfer who waits. All still with `animations: false`, or when the system asks for reduced motion.

| Good day | Flat |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-wave.gif" alt="Good day" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-flat-sea.gif" alt="Flat" width="320"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-wave-dark.gif" alt="Good day, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-flat-sea-dark.gif" alt="Flat, dark" width="320"> |

### Surf mini

| A good day | Flat | Zoomed in |
|---|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-mini-good.png" alt="A good day" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-mini-flat.png" alt="Flat" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-mini-zoom.png" alt="Zoomed in" width="320"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-mini-good-dark.png" alt="A good day, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-mini-flat-dark.png" alt="Flat, dark" width="320"> | <img src="https://raw.githubusercontent.com/juju35/ha-surf-card/main/screenshots/surf-mini-zoom-dark.png" alt="Zoomed in, dark" width="320"> |

## How it works

- **The mark** starts from the swell's size (nothing under 30 cm, full from 1.6 m), then follows the period (short waves are weak, 15 s is the best) for 45 % and the wind for 55 %. A swell that does not reach the beach — more than 50° off its direction — takes points off
- **The wind**: *offshore* comes from the land, 120° or more from the beach's direction; *onshore* from within 60° of it; *cross-shore* in between. Under 4 knots it does not count. Without `facing`, only its strength does
- **The best slot**: the best hour of daylight, with the hours next to it that lose at most one point, four hours at most, and never under 5 out of 10
- **Daylight**: from `sun.sun`'s next sunrise and sunset
- **The tide**: a curve of 12 h 25 through the time you give; its height is not known, and neither is the tide each spot likes
- **The wetsuit**: none from 23 °C, 2 mm from 19, 3/2 from 15, 4/3 from 11, 5/4 under it; a rule of thumb
- **The mark is an aid, not a safety advice**: it does not know the currents, the rocks, the shore break or your level. Look at the sea, and at the flags, before you go in

## Development

```bash
npm install
npm run build        # stamps the version of package.json into dist/ha-surf-card.js
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests
npm run screenshots  # renders the cards with mock data into screenshots/ (and the GIFs, needs ffmpeg)
```

The source is split into ES modules under `src/shared/` (entry `src/shared/index.js`) and the card in `src/surf-card.js`; `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built files to the release, which is where the Marketplace installs them from. The screenshots are rendered by the **Screenshots** workflow on each pull request and committed to its branch by the screenshots bot.

### Releasing

1. Bump `version` in `package.json` and run `npm install` so that `package-lock.json` follows
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-surf-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog sections as notes, and attaches `ha-surf-card.js` and its translation files

## Translations

The card's texts follow the language of Home Assistant. Currently supported:

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-surf-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
