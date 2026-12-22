// The mock spots of the screenshots and animations: three beaches with their hourly swell and wind, the sun and the tide.
// The clock is fixed, so that a capture only changes when the card does.
export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const D0 = new Date(2026, 11, 22).getTime();
export const NOW = D0 + 11.6 * HOUR;
const st = (entity_id, state, attributes = {}) => ({ entity_id, state: String(state), attributes, last_changed: new Date(NOW).toISOString() });

export const pageScript = () => `(() => {
  const N = ${NOW};
  const R = Date;
  window.Date = class extends R {
    constructor(...a) { super(...(a.length ? a : [N])); }
    static now() { return N; }
  };
  window.__ws = async function (msg) {
    if (msg.type !== "call_service") return {};
    const id = msg.target.entity_id;
    return { response: { [id]: { forecast: this.__ws?.wind[id] ?? [] } } };
  };
})();`;

const pt = (list, h) => {
  const k = list.findIndex(([x]) => x > h);
  if (k < 0) return list.at(-1)[1];
  if (k === 0) return list[0][1];
  const [[a, va], [b, vb]] = [list[k - 1], list[k]];
  return va + ((vb - va) * (h - a)) / (b - a);
};
const r1 = (v) => Math.round(v * 10) / 10;

// Points over the hours since midnight today: swell (m), period (s), its direction, wind (km/h) and its direction.
const SPOTS = {
  good: {
    la_torche: { name: "La Torche", facing: 260, water: 12, h: [[8, 1.5], [13, 1.7], [19, 1.4], [32, 1.1], [44, 1.3], [56, 2.0]], p: [[8, 10], [13, 12], [24, 11], [36, 8], [56, 12]], d: 280, w: [[8, 14], [13, 15], [16, 22], [19, 32], [32, 30], [44, 26], [52, 12]], b: [[8, 75], [15, 80], [17, 190], [32, 230], [44, 240], [50, 80]] },
    guidel: { name: "Guidel", facing: 225, water: 12, h: [[8, 0.9], [14, 1.1], [19, 1.0], [32, 0.7], [56, 1.4]], p: [[8, 9], [14, 10], [36, 8], [56, 11]], d: 255, w: [[8, 16], [13, 14], [19, 34], [32, 30], [56, 14]], b: [[8, 60], [15, 70], [17, 180], [32, 220], [56, 60]] },
    petit_minou: { name: "Le Petit Minou", facing: 190, water: 11, h: [[8, 0.6], [15, 0.8], [32, 0.5], [56, 0.9]], p: [[8, 8], [56, 10]], d: 260, w: [[8, 24], [16, 22], [32, 34], [56, 18]], b: [[8, 100], [32, 220], [56, 90]] },
  },
};
const scale = (k, w, b) => Object.fromEntries(Object.entries(SPOTS.good).map(([id, s]) => [id, { ...s, h: s.h.map(([x, v]) => [x, v * k]), ...(w ? { w: s.w.map(([x, v]) => [x, v * w]) } : {}), ...(b != null ? { b: [[0, b]] } : {}) }]));

// `scene`: good, flat, big.
export const setup = (s) => {
  const list = s.scene === "flat" ? scale(0.12) : s.scene === "big" ? scale(2.7, 2.6, 250) : SPOTS.good;
  const states = {
    "sun.sun": st("sun.sun", "above_horizon", { next_rising: new Date(D0 + DAY + 9.08 * HOUR).toISOString(), next_setting: new Date(D0 + 17.33 * HOUR).toISOString() }),
    "sensor.high_water": st("sensor.high_water", new Date(D0 + 10.2 * HOUR).toISOString(), { device_class: "timestamp" }),
  };
  const entities = {};
  const devices = {};
  const wind = {};
  for (const [id, v] of Object.entries(list)) {
    devices[id] = { id, name: v.name };
    const hours = Array.from({ length: 48 }, (_, i) => 12 + i);
    const forecast = (fn) => hours.map((h) => ({ time: new Date(D0 + h * HOUR).toISOString().slice(0, 16), value: fn(h) }));
    const add = (key, value, attributes, domain = "sensor") => {
      const e = `${domain}.${id}_${key}`;
      states[e] = st(e, value, { friendly_name: `${v.name} ${key.replaceAll("_", " ")}`, ...attributes });
      entities[e] = { entity_id: e, device_id: id, platform: "beach_weather", translation_key: key };
      return e;
    };
    const n = 11.6;
    add("swell_height", r1(pt(v.h, n)), { unit_of_measurement: "m", forecast: forecast((h) => r1(pt(v.h, h))) });
    add("swell_period", Math.round(pt(v.p, n)), { unit_of_measurement: "s", forecast: forecast((h) => r1(pt(v.p, h))) });
    add("swell_direction", v.d, { unit_of_measurement: "°", forecast: forecast(() => v.d) });
    add("wind_speed", Math.round(pt(v.w, n)), { unit_of_measurement: "km/h" });
    add("wind_direction", Math.round(pt(v.b, n)), { unit_of_measurement: "°" });
    add("water_temperature", v.water, { unit_of_measurement: "°C" });
    add("surf_score", 78, {});
    const w = add("forecast", "sunny", { wind_speed_unit: "km/h" }, "weather");
    wind[w] = Array.from({ length: 60 }, (_, h) => ({ datetime: new Date(D0 + h * HOUR).toISOString(), wind_speed: r1(pt(v.w, h)), wind_bearing: Math.round(pt(v.b, h)) }));
  }
  return {
    hass: {
      language: "en",
      locale: { language: "en", time_format: "24" },
      config: { unit_system: { temperature: "°C", length: "km" } },
      areas: {},
      devices,
      entities,
      states,
      __ws: { wind },
    },
    config: { tide_high: "sensor.high_water", spots: Object.values(list).map(({ name, facing }) => ({ name, facing })), ...s.config },
    open: s.open,
  };
};
