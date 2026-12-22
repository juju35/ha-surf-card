// Renders the surf cards with mock data, and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/cards.mjs
// Renders surf-good, surf-spots, surf-big, surf-flat, surf-narrow, surf-mini-good, surf-mini-flat and surf-mini-zoom,
// each with its -dark twin (the GIFs: animations.mjs).
import { pair, shoot } from "./harness.mjs";
import { pageScript, setup } from "./mock.mjs";

// Stills: animations: false stills the header, so a capture only changes when the card does.
const still = (file, s) => pair(file, { ...s, config: { animations: false, ...s.config } });
await shoot({
  prefix: "surf",
  tag: "surf-card",
  shots: [
    ...still("good", { scene: "good" }),
    ...still("spots", { scene: "good", open: '[data-fold="spots"]' }),
    ...still("big", { scene: "big" }),
    ...still("flat", { scene: "flat" }),
    ...still("narrow", { scene: "good", width: 300 }),
  ],
  setup,
  ws: pageScript(),
});
await shoot({
  prefix: "surf-mini",
  tag: "surf-mini-card",
  shots: [
    ...still("good", { scene: "good" }),
    ...still("flat", { scene: "flat" }),
    ...still("zoom", { scene: "good", open: '.zoom', zoom: true }),
  ],
  setup,
  ws: pageScript(),
});
