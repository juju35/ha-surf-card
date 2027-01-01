# Changelog

## 1.0.3 - 2027-01-01

### Fixes
- **`animations: false`** stops everything that moves in the card: its transitions too, and what still moved outside the illustrated header. Its states and its buttons stay.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.0.2 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.
- The card follows a light / dark switch at once, instead of waiting for its next change.
- When a value changes, the card is updated in place instead of being written again: hover, focus, scroll and animations are kept.

## 1.0.1 - 2026-12-26

### Fixes
- The dashboard no longer jumps back up when the card is drawn again.

## 1.0.0 - 2026-12-22

### Features
- **Surf Card** (`custom:surf-card`): the swell, the wind and the tide **hour by hour** at your spots, with a mark out of ten for each hour and the **best slot** of the day.
- **Days** with their swell and mark, a word of advice, the swell, the wind (offshore, onshore, cross-shore) and the water with its wetsuit.
- **Your spots**, foldable and ranked; a tap shows one.
- **Too big** over your own limit, and **flat** under 30 cm.
- **Illustrated header**: a wave as big as the swell and its surfer; night with a dark theme.
- **Auto-discovery** of the Beach Weather beaches; every reading settable by hand.
- **Surf Mini Card** (`custom:surf-mini-card`): the marks of your spots and the best slot, with a zoom to the full card.
- Visual editor for both cards, light and dark themes, 22 languages.
