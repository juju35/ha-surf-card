import assert from "node:assert/strict";
import { test } from "node:test";
import { D0, HOUR, NOW, setup } from "../scripts/screenshots/mock.mjs";
import { fakeNode, load } from "./load.mjs";

const x = load({ now: NOW });
const { cards } = x;
const json = (v) => JSON.parse(JSON.stringify(v));
const settle = () => new Promise((r) => setTimeout(r, 0));
const st = (entity_id, state, attributes = {}) => ({ entity_id, state: String(state), attributes, last_changed: new Date(NOW).toISOString() });

// The mock home of a scene, its recorder answering, its calls recorded.
const home = (scene, over = {}) => {
  const { hass, config } = setup({ scene });
  const calls = [];
  const h = { ...hass, themes: { darkMode: false }, calls, callService: async (...a) => calls.push(a), ...over };
  h.callWS = async (msg) => ({ response: { [msg.target.entity_id]: { forecast: h.__ws.wind[msg.target.entity_id] ?? [] } } });
  return { hass: h, config };
};
// A card whose shadow root answers every selector with a node; the recorder's answers in.
const make = async (tag, scene, over = {}, more = {}) => {
  const { hass, config } = home(scene, more);
  const card = new cards[tag]();
  card.attachShadow();
  const nodes = {};
  // No <ha-card> yet at each draw: the whole card is written, for the tests to read.
  card.shadowRoot.querySelector = (s) => (s === "ha-card" ? null : (nodes[s] ||= fakeNode()));
  card.setConfig({ type: `custom:${tag}`, ...config, ...over });
  card.hass = hass;
  for (let i = 0; i < 4; i++) await settle();
  return card;
};
const html = (card) => card.shadowRoot.innerHTML;

test("both cards are registered, with their editors and a picker entry", () => {
  for (const tag of ["surf-card", "surf-mini-card"]) {
    assert.ok(x.customElements.get(tag), tag);
    assert.ok(x.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.deepEqual(json(x.window.customCards.map((c) => c.type)), ["surf-card", "surf-mini-card"]);
});

test("translations: every language has every English key and placeholder", () => {
  const en = x.CD_I18N.en;
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [lang, table] of Object.entries(x.CD_I18N))
    for (const k of Object.keys(en)) {
      assert.ok(table[k], `${lang}.${k}`);
      assert.equal(holes(table[k]), holes(en[k]), `${lang}.${k}`);
    }
  assert.equal(Object.keys(x.CD_I18N).length, 22);
});

test("every editor field has its label", () => {
  for (const tag of ["surf-card", "surf-mini-card"]) {
    const ed = new (x.customElements.get(`${tag}-editor`))();
    ed.setConfig({ type: `custom:${tag}` });
    ed.hass = home("good").hass;
    const names = ed.children[0].schema.flatMap((s) => (s.schema ? s.schema.map((y) => y.name) : [s.name]));
    for (const n of names) assert.ok(x.CD_I18N.en[`ed_${n}`] || x.RC_I18N.en[`ed_${n}`], n);
    assert.equal(new Set(names).size, names.length);
  }
});

test("charter: no filled button, tiles with a 10 px radius, a 90 px header", async () => {
  const css = html(await make("surf-card", "good"));
  const rule = (sel) => css.match(new RegExp(`(?:^|[}\\s])${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";
  assert.match(rule(".btn"), /background: transparent/);
  assert.match(rule(".btn"), /border: 1px solid/);
  assert.match(rule(".ct"), /border-radius: 10px/);
  assert.match(rule(".banner"), /height: 90px/);
});

test("the dark theme: a night scene; `illustration_theme: day` keeps the day; no animation when asked", async () => {
  const dark = { themes: { darkMode: true } };
  assert.match(html(await make("surf-card", "good", {}, dark)), /class="banner night"/);
  assert.doesNotMatch(html(await make("surf-card", "good", { illustration_theme: "day" }, dark)), /class="banner night"/);
  assert.match(html(await make("surf-card", "good")), /<animate/);
  assert.doesNotMatch(html(await make("surf-card", "good", { animations: false })), /<animate/);
  assert.doesNotMatch(html(await make("surf-card", "good", { illustration: false })), /class="banner/);
});

test("nothing new, no redraw", async () => {
  const card = await make("surf-card", "good");
  let draws = 0;
  const paint = card._paint;
  card._paint = function (...a) {
    draws++;
    return paint.apply(this, a);
  };
  for (let i = 0; i < 5; i++) card.hass = { ...card._hass };
  assert.equal(draws, 0);
  card.connectedCallback();
  x.window.tick();
  assert.equal(draws, 0);
  card.disconnectedCallback();
});

test("every scene in every language and both sizes: no undefined, NaN or missing text", async () => {
  for (const scene of ["good", "flat", "big"])
    for (const tag of ["surf-card", "surf-mini-card"])
      for (const language of ["en", "fr", "de", "ru", "el"]) {
        const out = html(await make(tag, scene, { language }));
        assert.doesNotMatch(out.replace(/<style>[\s\S]*?<\/style>/, ""), /undefined|NaN|\[object|\{[a-z]\}/, `${tag} ${scene} ${language}`);
      }
});

test("mini card: three figures at most, and the zoom to the full card", async () => {
  const card = await make("surf-mini-card", "good");
  assert.ok((html(card).match(/class="fg"/g) || []).length <= 3);
  card._zoomed = true;
  card._sig = null;
  card._render();
  assert.match(html(card), /class="fold"/);
});

test("nothing found: the hint, never an error", async () => {
  const card = await make("surf-card", "good", { spots: undefined }, { states: {}, entities: {}, devices: {} });
  assert.match(html(card), /class="hint"/);
});

const H = HOUR;
const hour = (over) => ({ t: 0, h: 1.6, p: 12, d: 270, w: 8, b: 90, ...over });

test("the wind against the beach", () => {
  assert.equal(x.suWind(hour(), 270), "off");
  assert.equal(x.suWind(hour({ b: 270 }), 270), "on");
  assert.equal(x.suWind(hour({ b: 0 }), 270), "cross");
  assert.equal(x.suWind(hour({ w: 2, b: 270 }), 270), "light");
  assert.equal(x.suWind(hour(), null), null);
  assert.equal(x.suWind(hour({ w: null }), 270), null);
  assert.equal(x.suWind(hour({ b: 350 }), 10), "on", "across the north");
});

test("the mark: size, period, wind, direction; flat and too big", () => {
  const good = x.suScore(hour(), 270, 3);
  assert.ok(good >= 8, String(good));
  assert.ok(x.suScore(hour({ b: 270, w: 20 }), 270, 3) < 4);
  assert.ok(x.suScore(hour({ p: 5 }), 270, 3) < good);
  assert.ok(x.suScore(hour({ d: 90 }), 270, 3) < 3, "a swell from behind does not reach the beach");
  assert.equal(x.suScore(hour({ h: 0.2 }), 270, 3), 0);
  assert.equal(x.suScore(hour({ h: 3.4 }), 270, 3), 1);
  for (let h = 0.3; h < 3; h += 0.1) assert.ok(x.suScore(hour({ h }), 270, 3) <= 10);
});

test("the best slot: contiguous, at most a point under the best hour, four hours at most", () => {
  const list = (...s) => s.map((score, i) => ({ t: i * H, score }));
  const b = x.suBest(list(3, 7, 8, 7.5, 6, 9.9));
  assert.deepEqual([b.from / H, b.to / H], [5, 6]);
  const c = x.suBest(list(3, 7, 8, 7.5, 6));
  assert.deepEqual([c.from / H, c.to / H], [1, 4]);
  assert.equal((x.suBest(list(8, 8, 8, 8, 8, 8)).to - x.suBest(list(8, 8, 8, 8, 8, 8)).from) / H, 4);
  assert.equal(x.suBest(list(4, 4.9)), null);
  assert.equal(x.suBest([]), null);
});

test("daylight, from the next sunrise and sunset, by day and by night", () => {
  const sun = (up, down) => ({ attributes: { next_rising: new Date(up).toISOString(), next_setting: new Date(down).toISOString() } });
  const [up, down] = [D0 + 9 * H, D0 + 17 * H];
  for (const s of [sun(up, down), sun(up + 24 * H, down), sun(up + 24 * H, down + 24 * H)]) {
    assert.equal(x.suLight(s, D0 + 12 * H), true);
    assert.equal(x.suLight(s, D0 + 20 * H), false);
    assert.equal(x.suLight(s, D0 + 27 * H), false);
    assert.equal(x.suLight(s, D0 + 36 * H), true);
  }
  assert.equal(x.suLight(undefined, 0), true);
});

test("the tide: from a high or a low water, the next or the last", () => {
  const at = (h) => st("sensor.t", new Date(D0 + h * H).toISOString());
  for (const tide of [x.suTide(at(10), null), x.suTide(at(10 - 12.42), null), x.suTide(null, at(16.21))]) {
    assert.ok(Math.abs(tide.at(D0 + 10 * H) - 1) < 0.01);
    assert.ok(tide.at(D0 + 16.21 * H) < 0.01);
    assert.deepEqual(json(tide.turns(D0 + 9 * H, D0 + 18 * H).map((t) => t.high)), [true, false]);
  }
  assert.equal(x.suTide(st("sensor.t", "unknown"), null), null);
});

test("the hours: the forecasts in UTC, the wind in knots, the present reading over them", () => {
  const { hass, config } = home("good");
  const [spot] = x.suSpots(hass, config);
  const wind = hass.__ws.wind[spot.weather];
  const list = x.suHours(spot, (id) => hass.states[id], wind, NOW);
  assert.ok(list[0].t <= NOW && NOW - list[0].t < H);
  assert.equal(list[0].h, 1.6);
  assert.ok(Math.abs(list[0].w - 8) < 0.6, "15 km/h is 8 kn");
  assert.ok(list.every((h, i) => !i || h.t > list[i - 1].t));
  assert.equal(x.suKnots(10, "m/s") > 19, true);
});

test("a forecast every three hours: the hours in between, in metres whatever the state's unit", () => {
  const at = (h) => new Date(D0 + h * H).toISOString();
  const states = { s: st("s", "unknown", { unit_of_measurement: "ft", forecast: [{ time: at(12), value: 1 }, { time: at(15), value: 1.6 }, { time: at(24), value: 2 }, { time: "?", value: 9 }] }) };
  const list = x.suHours({ swell: "s" }, (id) => states[id], [], NOW);
  assert.deepEqual(json(list.map((y) => [(y.t - D0) / H, Math.round(y.h * 10) / 10])), [[12, 1], [13, 1.2], [14, 1.4], [15, 1.6], [24, 2]]);
});

test("the spots: found by themselves, named by hand, or made of any sensor", () => {
  const { hass, config } = home("good");
  assert.equal(x.suSpots(hass, {}).length, 3);
  assert.equal(x.suSpots(hass, { facing: 270 })[0].facing, 270);
  assert.deepEqual(json(x.suSpots(hass, config).map((s) => s.facing)), [260, 225, 190]);
  assert.deepEqual(json(x.suSpots(hass, { spots: ["Guidel"] }).map((s) => s.name)), ["Guidel"]);
  const own = x.suSpots(hass, { spots: [{ name: "Home", swell: "sensor.buoy", facing: 300 }] });
  assert.deepEqual(json(own), [{ swell: "sensor.buoy", id: "spot-0", name: "Home", facing: 300 }]);
});

test("a good day: the best slot in words, on the chart and in the subtitle", async () => {
  const card = await make("surf-card", "good");
  assert.match(html(card), /class="bpt">Good</);
  assert.match(html(card), /Go at 1[23]:00/);
  assert.match(html(card), /class="zone"/);
  assert.match(html(card), /offshore wind/);
  assert.match(html(card), /4\/3 mm/);
  const before = html(card).match(/class="day on"/g).length;
  assert.equal(before, 1);
});

test("a tap on a day, then on a spot", async () => {
  const card = await make("surf-card", "good");
  const day = html(card).match(/data-do="day" data-arg="(\d+)"/g).at(-1).match(/(\d+)/)[1];
  card._act("day", day);
  card._render();
  assert.match(html(card), new RegExp(`class="day on" data-do="day" data-arg="${day}"`));
  card._act("spot", "guidel");
  card._render();
  assert.match(html(card), /<div class="title">Guidel/);
});

test("too big and flat", async () => {
  assert.match(html(await make("surf-card", "big")), /Stay on the beach/);
  assert.match(html(await make("surf-card", "flat")), /class="bpt">Flat</);
  assert.match(html(await make("surf-card", "good", { max_height: 0.4 })), /class="bpt">Too big</);
});

test("in feet for a home in miles; a spot's name is escaped", async () => {
  assert.match(html(await make("surf-card", "good", {}, { config: { unit_system: { length: "mi" } } })), /\d ft/);
  assert.doesNotMatch(html(await make("surf-card", "good", { spots: [{ name: "<img src=x>", swell: "sensor.la_torche_swell_height" }] })), /<img src=x>/);
});

test("without the wind to come, the present one does not favour the present hour", async () => {
  const { hass } = home("good");
  assert.doesNotMatch(html(await make("surf-card", "good", {}, { __ws: { wind: {} }, states: hass.states })), /Go now, until 12:00/);
});

test("a spot that answers nothing says so", async () => {
  const states = { "sensor.buoy": st("sensor.buoy", "unavailable") };
  assert.match(html(await make("surf-card", "good", { spots: [{ name: "Buoy", swell: "sensor.buoy" }] }, { states })), /do not arrive/);
});
