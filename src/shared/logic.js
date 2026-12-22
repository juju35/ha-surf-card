// ── Surf ─────────────────────────────────────────────────────────────────────
// The spots and their readings, the swell and the wind hour by hour, a mark out of ten for each hour and the best slot of
// a day. Pure functions, shared by the full and the mini card, and read by the tests.
import { RC_DAY, RC_HOUR, rcGone, rcLabel, rcNum, rcPlain, rcPool } from "./scene-card.js";

// The roles read by their translation key, or by their name.
const SU_ROLES = { swell: /\bswell height\b/, period: /\bswell period\b/, direction: /\bswell direction\b/, wind: /\bwind speed\b/, wind_direction: /\bwind direction\b/, water: /\bwater temp/, score: /\bsurf score\b/ };
const SU_KEYS = [...Object.keys(SU_ROLES), "weather"];

// One spot per device: { id, name, facing, <role>: entity }. `spots` names, orders and completes them (`facing`, the
// direction the beach looks at), or gives every entity by hand.
export const suSpots = (hass, config) => {
  const found = new Map();
  for (const id of rcPool(hass, config, ["sensor", "weather"], (x) => hass.entities?.[x]?.platform === "beach_weather")) {
    const dev = hass.entities?.[id]?.device_id || "";
    const label = rcLabel(hass, id);
    const role = id.startsWith("weather.") ? "weather" : Object.keys(SU_ROLES).find((k) => SU_ROLES[k].test(label));
    if (!role) continue;
    if (!found.has(dev)) found.set(dev, { id: dev, name: hass.devices?.[dev]?.name_by_user || hass.devices?.[dev]?.name || "" });
    found.get(dev)[role] ||= id;
  }
  const all = [...found.values()].filter((s) => s.swell);
  const own = (Array.isArray(config.spots) ? config.spots : []).map((x) => (typeof x === "string" ? { name: x } : x)).filter(Boolean);
  const list = own.length
    ? own
        .map((x, i) => {
          const base = all.find((s) => s.id === x.device || (x.name && rcPlain(s.name).includes(rcPlain(x.name))));
          const roles = Object.fromEntries(SU_KEYS.filter((k) => x[k]).map((k) => [k, x[k]]));
          return { ...base, ...roles, id: base?.id || `spot-${i}`, name: x.name || base?.name || "", facing: x.facing };
        })
        .filter((s) => s.swell)
    : all;
  return list.map((s) => ({ ...s, facing: Number.isFinite(Number(s.facing ?? config.facing ?? NaN)) ? Number(s.facing ?? config.facing) : null }));
};

// A speed in knots, a height in metres.
const SU_KNOTS = { "km/h": 0.539957, "m/s": 1.943844, mph: 0.868976, kn: 1, "ft/s": 0.592484 };
export const suKnots = (v, unit) => (v == null ? null : v * (SU_KNOTS[unit] ?? SU_KNOTS["km/h"]));
const suMetres = (v, unit) => (v == null ? null : unit === "ft" ? v * 0.3048 : v);

// A forecast's time: in UTC when it does not say otherwise.
const suTime = (s) => new Date(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : `${s}Z`).getTime();

// The hours to come: [{ t, h (m), p (s), d (°, where the swell comes from), w (kn), b (°, where the wind comes from) }],
// the present reading first. `wind`: the hourly forecast of the weather entity. The heights to come are in metres, whatever
// the unit the sensor shows: Home Assistant converts a state, not its attributes.
export const suHours = (spot, st, wind, now) => {
  const by = new Map();
  const at = (t) => {
    const k = Math.floor(t / RC_HOUR) * RC_HOUR;
    if (!by.has(k)) by.set(k, { t: k });
    return by.get(k);
  };
  const unit = st(spot.swell)?.attributes?.unit_of_measurement;
  for (const [role, key] of [["swell", "h"], ["period", "p"], ["direction", "d"]])
    for (const x of st(spot[role])?.attributes?.forecast || []) if (x?.time && x.value != null && Number.isFinite(suTime(x.time))) at(suTime(x.time))[key] = Number(x.value);
  const speed = st(spot.weather)?.attributes?.wind_speed_unit;
  for (const x of wind || []) {
    const t = suTime(x.datetime);
    if (t < now - RC_HOUR || x.wind_speed == null) continue;
    Object.assign(at(t), { w: suKnots(Number(x.wind_speed), speed), b: x.wind_bearing == null ? null : Number(x.wind_bearing) });
  }
  const cur = at(now);
  cur.h = suMetres(rcNum(st(spot.swell)), unit) ?? cur.h;
  cur.p = rcNum(st(spot.period)) ?? cur.p;
  cur.d = rcNum(st(spot.direction)) ?? cur.d;
  cur.w = suKnots(rcNum(st(spot.wind)), st(spot.wind)?.attributes?.unit_of_measurement) ?? cur.w;
  cur.b = rcNum(st(spot.wind_direction)) ?? cur.b;
  // A forecast every three or six hours: the hours in between, in a straight line.
  const known = [...by.values()].filter((x) => x.h != null).sort((a, b) => a.t - b.t);
  for (const [i, b] of known.entries()) {
    const a = known[i - 1];
    if (!a || b.t - a.t > 6 * RC_HOUR) continue;
    for (let t = a.t + RC_HOUR; t < b.t; t += RC_HOUR) {
      const k = (t - a.t) / (b.t - a.t);
      const x = at(t);
      x.h = a.h + (b.h - a.h) * k;
      if (a.p != null && b.p != null) x.p ??= a.p + (b.p - a.p) * k;
      x.d ??= a.d;
    }
  }
  return [...by.values()].filter((x) => x.h != null).sort((a, b) => a.t - b.t);
};

const suTurn = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const suRamp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

// The wind against the beach: "off" from the land, "on" from the sea, "cross" along it, "light" hardly any; null when the
// beach's direction or the wind is not known.
export const suWind = (x, facing) => {
  if (x.w == null) return null;
  if (x.w < 4) return "light";
  if (facing == null || x.b == null) return null;
  const a = suTurn(x.b, facing);
  return a >= 120 ? "off" : a <= 60 ? "on" : "cross";
};

// An hour's mark, 0 to 10: the size, the period and the wind, and whether the swell reaches the beach. Over `max` metres it
// is too big for the slot, whatever the rest.
export const suScore = (x, facing, max) => {
  if (x.h == null || x.h < 0.3) return 0;
  if (x.h > max) return 1;
  const size = suRamp(x.h, 0.2, 1.6) ** 0.7;
  const period = x.p == null ? 0.6 : suRamp(x.p, 4, 15);
  const kind = suWind(x, facing);
  const wind = x.w == null ? 0.6 : { light: 1, off: 1 - 0.7 * suRamp(x.w, 14, 30), cross: 0.75 - 0.6 * suRamp(x.w, 6, 20), on: 0.6 - 0.6 * suRamp(x.w, 5, 14) }[kind] ?? 1 - 0.9 * suRamp(x.w, 6, 22);
  const reach = facing == null || x.d == null ? 1 : 1 - 0.8 * suRamp(suTurn(x.d, facing), 50, 100);
  return Math.round(10 * size * reach * (0.45 * period + 0.55 * wind) * 10) / 10;
};

// Whether it is light at `t`, from the next sunrise and sunset; always when they are not known.
export const suLight = (sun, t) => {
  const up = new Date(sun?.attributes?.next_rising).getTime();
  const down = new Date(sun?.attributes?.next_setting).getTime();
  if (!Number.isFinite(up) || !Number.isFinite(down)) return true;
  const mod = (x) => ((x % RC_DAY) + RC_DAY) % RC_DAY;
  return mod(t - up) < mod(down - up);
};

// The best slot of a day: the hours around the best one that are nearly as good (a point less), four at most. Null under
// 5 out of 10. `list`: hours with their `score`.
export const suBest = (list) => {
  let k = -1;
  for (const [i, x] of list.entries()) if (x.score >= 5 && (k < 0 || x.score > list[k].score)) k = i;
  if (k < 0) return null;
  let [a, b] = [k, k];
  const good = (i) => list[i] && list[i].score >= Math.max(5, list[k].score - 1);
  const next = (i, j) => Math.abs(list[i].t - list[j].t) === RC_HOUR;
  while (b - a < 3) {
    const right = good(b + 1) && next(b, b + 1);
    const left = good(a - 1) && next(a, a - 1);
    if (right && (!left || list[b + 1].score >= list[a - 1].score)) b++;
    else if (left) a--;
    else break;
  }
  return { from: list[a].t, to: list[b].t + RC_HOUR, score: list[k].score, hour: list[k] };
};

// The tide, from the time of a high and of a low water (either is enough): { at(t) from 0 to 1, turns(from, to) }.
const SU_TIDE = 12.42 * RC_HOUR;
export const suTide = (high, low) => {
  const time = (s) => (rcGone(s) ? Number.NaN : new Date(s.state).getTime());
  const h = Number.isFinite(time(high)) ? time(high) : time(low) + SU_TIDE / 2;
  if (!Number.isFinite(h)) return null;
  const turns = (from, to) => {
    const out = [];
    for (let k = Math.ceil((from - h) / (SU_TIDE / 2)); h + (k * SU_TIDE) / 2 < to; k++) out.push({ t: h + (k * SU_TIDE) / 2, high: k % 2 === 0 });
    return out;
  };
  return { at: (t) => (1 + Math.cos((2 * Math.PI * (t - h)) / SU_TIDE)) / 2, turns };
};
// ── Drawings ─────────────────────────────────────────────────────────────────
// The scene of the header, by day and by night.
// The headland and its lighthouse.
export const suCliff = ({ night }) =>
  `${night ? `<path d="M361 9L310 -2V14Z" fill="#fff2b0" opacity=".28"/>` : ``}<g transform="translate(0 8)">${night ? `<path d="M318 52L326 34L338 30L350 27L380 25V56H318Z" fill="#2c3a3a"/><path d="M318 52L326 34L332 40L330 52ZM346 56L350 38L358 44L360 56Z" fill="#223030"/><path d="M324 36L338 30L350 27L380 24V30L352 32L340 34Z" fill="#35503c"/><path d="M361 9L310 -2V14Z" fill="#fff2b0" opacity=".28"/><path d="M358 26L359.5 11H364.5L366 26Z" fill="#c9ced6"/>` : `<path d="M318 52L326 34L338 30L350 27L380 25V56H318Z" fill="#8d8574"/><path d="M318 52L326 34L332 40L330 52ZM346 56L350 38L358 44L360 56Z" fill="#756d5e"/><path d="M324 36L338 30L350 27L380 24V30L352 32L340 34Z" fill="#7fae58"/><path d="M358 26L359.5 11H364.5L366 26Z" fill="#fff"/>`}<path d="M358.7 19H365.3L365.7 23H358.3ZM359.3 13.5H364.7L365 16.5H359Z" fill="#d6453a"/>
    <rect x="359.5" y="6.5" width="5" height="4.5" fill="#ffe27a"/><path d="M358.5 6.8L362 3.5L365.5 6.8Z" fill="#b03329"/>
    <rect x="367" y="20" width="9" height="6" fill="${night ? "#aab2be" : "#fbf7ee"}"/><path d="M366 20.5L371.5 16L377 20.5Z" fill="#7b4a35"/></g>`;
// The breaking wave; the card scales it with the swell.
export const suWave = ({ night, uid }) =>
  `<defs><linearGradient id="${uid}1s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#0f1a33" : "#bfe0f5"}"/>
    <stop offset="1" stop-color="${night ? "#2a3f66" : "#fdeccf"}"/></linearGradient>
    <linearGradient id="${uid}1w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#2b7f95" : "#6fd0d6"}"/><stop offset="1" stop-color="${night ? "#0d3a50" : "#14788f"}"/>
    </linearGradient><linearGradient id="${uid}1i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#1d6379" : "#2ea3b3"}"/>
    <stop offset="1" stop-color="${night ? "#0a2c40" : "#0c5870"}"/></linearGradient>
    <linearGradient id="${uid}1f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#173c55" : "#5fb3c9"}"/><stop offset="1" stop-color="${night ? "#0f2b40" : "#2f8fae"}"/>
    </linearGradient></defs>
    <path d="M130 84C190 82 222 68 246 44C258 31 276 20 298 21C318 22 330 34 326 48C318 41 306 38 297 44C285 52 288 68 304 75C322 82 356 79 380 77V84Z" fill="url(#${uid}1w)"/>
    <path d="M297 44C285 52 288 68 304 75C322 82 356 79 380 77V84H262C254 66 262 46 288 34C304 30 320 36 326 48C318 41 306 38 297 44Z" fill="url(#${uid}1i)"/>
    <path d="M176 80C214 74 236 60 256 42C268 31 282 27 296 28" stroke="${night ? "#8fd3de" : "#d9f6f5"}" stroke-width="1" fill="none" opacity="0.6"/>
    <path d="M206 81C234 73 250 58 266 43" stroke="${night ? "#8fd3de" : "#d9f6f5"}" stroke-width="1" fill="none" opacity="0.5"/>
    <path d="M268 78C264 62 272 48 290 39" stroke="${night ? "#8fd3de" : "#d9f6f5"}" stroke-width="1" fill="none" opacity="0.55"/>
    <path d="M278 80C272 64 278 52 294 43" stroke="${night ? "#8fd3de" : "#d9f6f5"}" stroke-width="1" fill="none" opacity="0.4"/>
    <path d="M308 79C326 83 350 81 372 80" stroke="${night ? "#8fd3de" : "#d9f6f5"}" stroke-width="1" fill="none" opacity="0.5"/>
    <circle cx="272" cy="28" r="2" fill="${night ? "#d5e6ee" : "#fff"}"/><circle cx="280" cy="24.5" r="2.6" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <circle cx="289" cy="22" r="3" fill="${night ? "#d5e6ee" : "#fff"}"/><circle cx="299" cy="21.5" r="3.2" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <circle cx="309" cy="24" r="3.3" fill="${night ? "#d5e6ee" : "#fff"}"/><circle cx="317" cy="29" r="3.4" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <circle cx="323" cy="36" r="3.6" fill="${night ? "#d5e6ee" : "#fff"}"/><circle cx="326" cy="44" r="3.4" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <circle cx="325" cy="51" r="2.4" fill="${night ? "#d5e6ee" : "#fff"}"/><circle cx="319" cy="40" r="2" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <circle cx="328" cy="56" r="1.5" fill="${night ? "#d5e6ee" : "#fff"}"/><circle cx="320" cy="53" r="1.2" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <circle cx="303" cy="18" r="1.2" fill="${night ? "#d5e6ee" : "#fff"}"/><circle cx="292" cy="17" r="1" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <circle cx="313" cy="19" r="1.1" fill="${night ? "#d5e6ee" : "#fff"}"/>
    <path d="M296 84q3 -8 10 -7q4 -5 10 -2q6 -4 10 1q8 -2 10 3q8 -2 11 2q8 -1 12 3Z" fill="${night ? "#d5e6ee" : "#fff"}" opacity=".9"/>`;
// A surfer on the wave.
export const suRider = () =>
  `<g transform="translate(243 57) rotate(-32)"><path d="M-14 2.5Q0 6.5 15 1Q13 -1 9 -.6L-11 .3Q-14 .8 -14 2.5Z" fill="#ffcf4a"/><path d="M-9 1.7L11 .2" stroke="#d6453a" stroke-width="1"/>
    <path d="M-5 .5L-2.5 -5.5L-4 -8M5 0L2.5 -5L-1 -7.5" stroke="#1c2735" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M-3 -7.5L1.5 -14" stroke="#1c2735" stroke-width="3.8" stroke-linecap="round"/>
    <path d="M1 -13L8 -11.5M0 -12.5L-6.5 -13.5" stroke="#1c2735" stroke-width="1.9" stroke-linecap="round"/><circle cx="3.5" cy="-17" r="2.5" fill="#e2ab82"/>
    <path d="M1 -17.5Q2 -20.5 5 -19.5L5.5 -18Z" fill="#5b3a22"/></g>`;
// A surfer waiting on the board.
export const suWaiting = () =>
  `<g transform="translate(262 70)"><path d="M-13 1Q0 5 14 0Q0 -1.5 -13 1Z" fill="#ffcf4a"/><path d="M-2 0V-8" stroke="#1c2735" stroke-width="4" stroke-linecap="round"/>
    <path d="M-1 0L6 0" stroke="#1c2735" stroke-width="2.5" stroke-linecap="round"/><circle cx="-1.5" cy="-11.5" r="2.5" fill="#e2ab82"/></g>`;
