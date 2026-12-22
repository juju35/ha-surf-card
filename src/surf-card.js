/**
 * surf-card / surf-mini-card: the swell, the wind and the tide at your spots, illustrated. Each hour gets a mark out of ten,
 * and each day its best slot.
 * https://github.com/juju35/ha-surf-card
 */

// ── Banner ───────────────────────────────────────────────────────────────────
// The scene: the sea, the headland and its lighthouse, a wave as big as the swell with a surfer on it.
const suScene = (height) => ({ night, animate, uid }) => {
  const k = Math.min(1, Math.max(0.28, height / 1.6));
  const line = night ? "#7fb7c8" : "#fff";
  const ripples = [[14, 62], [60, 60], [104, 64], [146, 60], [352, 65], [178, 63]].map(([x, y]) => `<path d="M${x} ${y}q4 -2 8 0t8 0" stroke="${line}" stroke-width=".8" fill="none" opacity=".55"/>`).join("");
  const wave = `<g transform="translate(0 ${(84 * (1 - k)).toFixed(1)}) scale(1 ${k.toFixed(2)})">${suWave({ night, uid })}</g>`;
  const surfer = k > 0.6 ? `<g transform="translate(0 ${(57 * (1 - k)).toFixed(1)})">${suRider()}</g>` : suWaiting();
  const bob = animate ? rcMove("0 0;0 1.6;0 0") : "";
  return {
    sky: night ? "linear-gradient(#0f1a33,#2a3f66)" : "linear-gradient(#bfe0f5,#fdeccf)",
    back: `${night ? rcStars([[20, 12, 0.8], [96, 8, 0.7], [150, 10, 0.7], [180, 12, 0.8], [205, 26, 0.7], [262, 14, 0.7], [296, 8, 0.8]]) : ""}<defs>${rcLg(`${uid}k`, night ? "#173c55" : "#5fb3c9", night ? "#0f2b40" : "#2f8fae")}</defs><rect y="56" width="380" height="24" fill="url(#${uid}k)"/><g>${animate ? rcMove("0 0;5 0;0 0", RC_LOOP * 2) : ""}${ripples}</g>`,
    box: "150 4 230 80",
    room: `${night ? '<circle cx="222" cy="17" r="7" fill="#f3eccb"/>' : '<circle cx="222" cy="20" r="15" fill="#fff3c4" opacity=".6"/><circle cx="222" cy="20" r="9" fill="#ffd96a"/>'}${suCliff({ night })}<g>${bob}${wave}${surfer}</g>`,
    ground: night ? "#7d6a4b" : "radial-gradient(circle 1px at 6px 4px, #c4a468 98%, transparent) 0 0 / 17px 10px #e2c48d",
  };
};

const suCap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ── Card ─────────────────────────────────────────────────────────────────────
const SU_TONE = { good: "green", fair: "amber", poor: "red", flat: "grey", big: "violet" };
const suGrade = (score) => (score >= 7 ? "good" : score >= 5 ? "fair" : "poor");

class SurfCard extends RcSceneCard {
  static tag = "surf-card";
  static i18n = CD_I18N;
  static defaults = { max_height: 3, illustration: true, illustration_theme: "auto", show_subtitle: true, animations: true };

  static getStubConfig() {
    return {};
  }

  _roles() {
    return this._find(() => ({ spots: suSpots(this._hass, this._config) }));
  }

  _used(r) {
    const c = this._config;
    return [...r.spots.flatMap((s) => Object.values(s)), "sun.sun", c.tide_high, c.tide_low].filter((id) => typeof id === "string");
  }

  // The hourly wind of a spot's weather entity.
  _windOf(spot) {
    if (!spot.weather) return null;
    const r = this._recall(`wind-${spot.id}`, spot.weather, RC_HOUR, () => ({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "hourly" }, target: { entity_id: spot.weather }, return_response: true }));
    return r?.response?.[spot.weather]?.forecast;
  }

  // A spot's days: [{ day, hours, best, state, height }], the present one first.
  _days(spot, now) {
    const max = Number(this._config.max_height) || 3;
    const tz = rcZone(this._hass);
    const sun = this._st("sun.sun");
    const days = new Map();
    const list = suHours(spot, (id) => this._st(id), this._windOf(spot), now);
    // Without the wind to come, the present one does not favour the present hour.
    const blind = list.length > 1 && !list.slice(1).some((x) => x.w != null);
    for (const x of list) {
      const day = rcDayStart(x.t, tz);
      if (!days.has(day)) days.set(day, []);
      const light = suLight(sun, x.t + RC_HOUR / 2);
      days.get(day).push({ ...x, light, score: light ? suScore(blind ? { ...x, w: null } : x, spot.facing, max) : 0 });
    }
    return [...days].map(([day, hours]) => {
      const lit = hours.filter((x) => x.light);
      const best = suBest(lit);
      const height = Math.max(0, ...(lit.length ? lit : hours).map((x) => x.h));
      const top = Math.max(0, ...lit.map((x) => x.score));
      return { day, hours, lit: lit.length, best, height, top, state: height < 0.3 ? "flat" : height > max && !best ? "big" : suGrade(top) };
    });
  }

  _model(r, now) {
    const c = this._config;
    const base = { none: false, name: c.title || this._t("title"), icon: "mdi:surfing", now };
    if (!r.spots.length) return { ...base, none: true, state: "none", hint: this._t("none"), scene: suScene(0.8) };
    const spots = r.spots.map((s) => ({ ...s, days: this._days(s, now) }));
    const spot = spots.find((s) => s.id === this._pick?.spot) || spots[0];
    const name = c.title || spot.name || base.name;
    if (!spot.days.length) return { ...base, name, state: "offline", hint: this._t("offline_hint"), scene: suScene(0.8) };
    // Tonight there is nothing left to surf: the day shown is the next one.
    const first = spot.days.findIndex((d) => d.lit);
    const day = spot.days.find((d) => d.day === this._pick?.day) || spot.days[Math.max(0, first)];
    return { ...base, name, spots, spot, day, state: day.state, cur: spot.days[0].hours[0], scene: suScene(day.height) };
  }

  _status(m) {
    return this._t(`st_${m.state}`);
  }

  // The best slot of the day shown, else the next good day.
  _sub(m) {
    if (m.hint) return "";
    const slot = (b) => this._t("sub_best", { a: this._clock(b.from), b: this._clock(b.to) });
    if (m.day.best) return m.day.day === m.spot.days[0].day ? slot(m.day.best) : `${suCap(this._day(m.day.day, m.now))} · ${this._clock(m.day.best.from)}`;
    const next = m.spot.days.find((d) => d.day > m.day.day && d.best);
    return next ? this._t("sub_next", { d: this._day(next.day, m.now) }) : this._t("no_slot");
  }

  // Heights in the profile's units: metres, or feet.
  _h(v, unit = true) {
    const ft = this._hass.config?.unit_system?.length === "mi";
    return `${this._fmt(ft ? v / 0.3048 : v, ft ? 0 : 1)}${unit ? ` ${ft ? "ft" : "m"}` : ""}`;
  }

  // "SW" of a bearing, in the card's language.
  _compass(d) {
    const names = this._t("compass").split(",");
    return names[Math.round((((d % 360) + 360) % 360) / 45) % 8];
  }

  _windWord(x, facing) {
    const kind = suWind(x, facing);
    return kind ? this._t(`w_${kind}`) : "";
  }

  _body(m) {
    const { spot, day, cur, spots } = m;
    const tabs = spot.days
      .slice(0, 5)
      .map((d) => `<button class="day${d === day ? " on" : ""}" data-do="day" data-arg="${d.day}" data-k="day-${d.day}" aria-pressed="${d === day}"><span class="mut">${rcEsc(this._date(d.day + RC_DAY / 2, { weekday: "short" }))}</span><b>${rcEsc(this._h(d.height))}</b><span class="mk t-${SU_TONE[d.state]}">${rcEsc(this._fmt(Math.round(d.top)))} / 10</span></button>`)
      .join("");
    // The day's reading: now for today, the best hour for another day.
    const x = day === spot.days[0] ? cur : (day.best?.hour ?? day.hours[Math.floor(day.hours.length / 2)]);
    const figs = [this._fig(this._t("swell"), x.d == null ? this._h(x.h) : this._compass(x.d), x.d == null ? "" : `${this._fmt(x.d)}°`, "blue", `${x.d == null ? "" : this._h(x.h)}${x.p == null ? "" : ` · ${this._fmt(x.p)} s`}`, spot.swell)];
    if (x.w != null) figs.push(this._fig(this._t("wind"), this._fmt(x.w), `kn${x.b == null ? "" : ` ${this._compass(x.b)}`}`, { on: "red", cross: "amber" }[suWind(x, spot.facing)] || "green", this._windWord(x, spot.facing), spot.wind || spot.weather));
    const water = rcNum(this._st(spot.water));
    if (water != null) {
      const f = /F/.test(this._st(spot.water).attributes?.unit_of_measurement || "");
      const c = f ? ((water - 32) * 5) / 9 : water;
      const suit = c >= 23 ? "" : c >= 19 ? "2 mm" : c >= 15 ? "3/2 mm" : c >= 11 ? "4/3 mm" : "5/4 mm";
      figs.push(this._fig(this._t("water"), this._fmt(water), f ? "°F" : "°C", "cyan", suit, spot.water));
    }
    return `<div class="days">${tabs}</div>${this._chart(m)}<div class="stack">${this._advice(m)}</div>${this._figs(figs)}${spots.length > 1 ? this._spots(m) : ""}`;
  }

  _advice({ day, spot, now }) {
    const b = day.best;
    if (day.state === "big") return this._tile("mdi:alert", this._t("too_big"), `${this._h(day.height)}`, "violet", spot.swell);
    if (!b) return this._tile("mdi:waves", this._t("no_slot"), this._t(`st_${day.state}`), "grey", spot.swell);
    const word = this._windWord(b.hour, spot.facing);
    const on = b.from <= now && now < b.to;
    return this._tile("mdi:surfing", on ? this._t("go_now", { t: this._clock(b.to) }) : this._t("go", { t: this._clock(b.from) }), [this._h(b.hour.h), word].filter(Boolean).join(" · "), SU_TONE[suGrade(b.score)], spot.score || spot.swell, this._val(`${this._fmt(Math.round(b.score))} / 10`));
  }

  // The spots, the best first; a tap shows one.
  _spots(m) {
    const at = (s) => s.days.find((d) => d.day === m.day.day);
    const list = m.spots.filter(at).sort((a, b) => at(b).top - at(a).top);
    return this._fold("spots", this._t("spots"), list[0].name, () =>
      list
        .map((s) => {
          const d = at(s);
          const when = d.best ? `<span class="cv"><b>${rcEsc(this._clock(d.best.from))}</b><span class="mut">${rcEsc(this._dur(d.best.to - d.best.from))}</span></span>` : "";
          return `<button class="spot t-${SU_TONE[d.state]}${s === m.spot ? " on" : ""}" data-do="spot" data-arg="${rcEsc(s.id)}" data-k="spot-${rcEsc(s.id)}"><span class="mkb"><b>${rcEsc(this._fmt(Math.round(d.top)))}</b><small>/ 10</small></span><span class="cx"><span class="cn">${rcEsc(s.name)}</span><span class="cs">${rcEsc(`${this._t(`st_${d.state}`)}, ${this._h(d.height)}`)}</span></span>${when}</button>`;
        })
        .join(""),
    );
  }

  // The day, hour by hour: the swell's bars in the colour of their mark, the wind's arrows, the tide.
  _chart({ day, spot, now }) {
    // The light hours, one more on each side, sixteen at most.
    const a = day.hours.findIndex((x) => x.light);
    const z = day.hours.findLastIndex((x) => x.light);
    const list = a < 0 ? day.hours.slice(0, 16) : day.hours.slice(Math.max(0, a - 1), Math.min(z + 2, a + 15));
    if (list.length < 2) return "";
    const from = list[0].t;
    const to = list.at(-1).t + RC_HOUR;
    // The names of the lines at the left take the room of the longest.
    const x0 = Math.min(66, Math.max(34, 6 + 6.6 * Math.max(...["swell", "wind", "tide"].map((k) => this._t(k).length))));
    const cw = (356 - x0) / ((to - from) / RC_HOUR);
    const x = (t) => x0 + ((t - from) / (to - from)) * (356 - x0);
    const top = Math.max(1.2, ...list.map((h) => h.h));
    const max = Number(this._config.max_height) || 3;
    const every = Math.ceil(list.length / 7);
    const tide = suTide(this._st(this._config.tide_high), this._st(this._config.tide_low));
    const H = tide ? 214 : 150;
    const text = (tx, y, s, cls = "", anchor = "middle") => `<text x="${tx.toFixed(1)}" y="${y}" text-anchor="${anchor}" class="${cls}">${rcEsc(s)}</text>`;
    const b = day.best;
    const zone = b ? `<rect class="zone" x="${x(Math.max(b.from, from)).toFixed(1)}" y="2" width="${(x(Math.min(b.to, to)) - x(Math.max(b.from, from))).toFixed(1)}" height="${H - 18}" rx="6"/>${text(x((b.from + b.to) / 2), 14, this._t("best"), "zt")}` : "";
    const bars = list
      .map((h, i) => {
        const bh = Math.max(2, (h.h / top) * 58);
        const cx = x(h.t) + cw / 2;
        const tone = !h.light || h.h < 0.3 ? "grey" : h.h > max ? "violet" : SU_TONE[suGrade(h.score)];
        const label = i % every === 0;
        const kind = suWind(h, spot.facing);
        const wind = h.w == null ? "" : `${h.b == null ? "" : `<path transform="translate(${cx.toFixed(1)} 108) rotate(${Math.round(h.b + 180)})" d="M0 -7L4.500 5L0 2.500L-4.500 5Z" class="t-${{ on: "red", cross: "amber" }[kind] || (kind ? "green" : "grey")} fill"/>`}${cw > 17 || label ? text(cx, 129, this._fmt(h.w), "tn") : ""}`;
        return `<rect x="${(cx - cw * 0.38).toFixed(1)}" y="${(92 - bh).toFixed(1)}" width="${(cw * 0.76).toFixed(1)}" height="${bh.toFixed(1)}" rx="4" class="t-${tone} fill${h.light ? "" : " dim"}"/>${label ? text(cx, (87 - bh).toFixed(1), this._h(h.h, false), "tn") : ""}${wind}${label ? text(cx, H - 2, this._clock(h.t).replace(/:00/, "")) : ""}`;
      })
      .join("");
    let sea = "";
    if (tide) {
      const y = (t) => 190 - tide.at(t) * 40;
      const pts = Array.from({ length: 49 }, (_, i) => from + ((to - from) * i) / 48).map((t) => `${x(t).toFixed(1)} ${y(t).toFixed(1)}`);
      const turns = tide.turns(from, to).map(({ t, high }) => `<circle cx="${x(t).toFixed(1)}" cy="${y(t).toFixed(1)}" r="3" class="t-cyan fill"/>${text(Math.min(338, Math.max(x0 + 16, x(t))), high ? 145 : 182, this._clock(t), "tn")}`);
      sea = `<path class="t-cyan area" d="M${pts.join("L")}V194H${x0}Z"/><path class="t-cyan line" d="M${pts.join("L")}"/>${turns.join("")}${text(0, 172, this._t("tide"), "", "start")}`;
    }
    const nowLine = now > from && now < to ? `<path class="now" d="M${x(now).toFixed(1)} 18V${H - 18}"/>` : "";
    return `<svg class="chart" viewBox="0 0 356 ${H}" role="img" aria-label="${rcEsc(this._t("chart_label"))}">${zone}${text(0, 70, this._t("swell"), "", "start")}${list.some((h) => h.w != null) ? text(0, 112, this._t("wind"), "", "start") + text(0, 129, "kn", "", "start") : ""}${sea}${nowLine}${bars}</svg>`;
  }

  // The spots at a glance, else the days of the only one.
  _figures(m) {
    if (m.hint) return [];
    const fig = (name, d) => this._fig(name, this._fmt(Math.round(d.top)), "/ 10", SU_TONE[d.state], d.best ? this._clock(d.best.from) : this._t(`st_${d.state}`));
    if (m.spots.length > 1) return m.spots.filter((s) => s.days.length).slice(0, 3).map((s) => fig(s.name, s.days.find((d) => d.day === m.day.day) || s.days[0]));
    return m.spot.days.slice(0, 3).map((d) => fig(suCap(this._day(d.day, m.now)), d));
  }

  _act(action, arg) {
    this._pick = action === "day" ? { ...this._pick, day: Number(arg) } : { ...this._pick, spot: arg };
  }

  static styles = `${RcSceneCard.base}
    ${Object.entries(SU_TONE).map(([s, t]) => (t === "grey" ? "" : `ha-card.lvl-${s} { --c: var(--${t}); }`)).join(" ")}
    .days { display: grid; grid-template-columns: repeat(auto-fit, minmax(56px, 1fr)); gap: 6px; margin-top: 12px; }
    .day { all: unset; box-sizing: border-box; cursor: pointer; min-width: 0; padding: 7px 4px; border-radius: 10px; text-align: center; background: var(--secondary-background-color, rgba(127,127,127,.08)); box-shadow: inset 0 0 0 1.5px transparent; }
    .day.on, .spot.on { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--blue) 70%, transparent); }
    .day > * { display: block; } .day b { font-size: 14px; color: var(--primary-text-color); white-space: nowrap; } .mk { font-size: 12px; font-weight: 700; color: color-mix(in srgb, var(--t) 72%, var(--primary-text-color)); }
    .day:focus-visible, .spot:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .chart { display: block; width: 100%; height: auto; margin-top: 12px; } .chart text { font-size: 11px; fill: var(--secondary-text-color); } .chart text.tn { font-weight: 600; fill: var(--primary-text-color); paint-order: stroke; stroke: var(--ha-card-background, var(--card-background-color, #fff)); stroke-width: 3px; stroke-linejoin: round; } .chart text.zt { font-weight: 700; fill: color-mix(in srgb, var(--green) 72%, var(--primary-text-color)); }
    .fill { fill: var(--t); opacity: .85; } .dim { opacity: .3; } .area { fill: var(--t); opacity: .15; } .line { fill: none; stroke: var(--t); stroke-width: 2; } .zone { fill: var(--green); opacity: .14; } .now { stroke: var(--primary-text-color); stroke-width: 1.5; }
    .chart + .stack { margin-top: 10px; }
    .spot { all: unset; box-sizing: border-box; cursor: pointer; display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 10px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .mkb { flex: none; width: 42px; height: 42px; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.1; color: color-mix(in srgb, var(--t) 72%, var(--primary-text-color)); background: color-mix(in srgb, var(--t) 16%, transparent); } .mkb b { font-size: 17px; } .mkb small { font-size: 10px; }
  `;
}

// ── Editor ───────────────────────────────────────────────────────────────────
const suNumber = (name, min, max, step, unit) => ({ name, selector: { number: { min, max, step, mode: "box", unit_of_measurement: unit } } });
const suSchema = (booleans) => (lang) => [
  { name: "device", selector: { device: { multiple: true } } },
  { name: "area", selector: { area: {} } },
  suNumber("facing", 0, 359, 1, "°"),
  suNumber("max_height", 0.5, 15, 0.1, "m"),
  { name: "tide_high", selector: { entity: { domain: "sensor", device_class: "timestamp" } } },
  { name: "tide_low", selector: { entity: { domain: "sensor", device_class: "timestamp" } } },
  { name: "title", selector: { text: {} } },
  { name: "navigation_path", selector: { navigation: {} } },
  ...rcBooleans(...booleans),
  { name: "illustration_theme", selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((value) => ({ value, label: rcT(CD_I18N, lang, `ed_illustration_theme_${value}`) })) } } },
  ...rcAdvanced(CD_I18N, lang, "language"),
];
const SU_HELPERS = ["device", "area", "facing", "max_height", "tide_high", "zoom", "language"];
const SU_BOOLEANS = ["show_title", "show_subtitle", "illustration", "animations"];

rcRegister(SurfCard, rcEditor({ card: SurfCard, helpers: SU_HELPERS, schema: suSchema(SU_BOOLEANS) }), "Surf Card", "The swell, the wind and the tide at your spots, illustrated, with a mark for each hour and the best slot of the day");

class SurfMiniCard extends rcMini(SurfCard, "surf-mini-card", "") {}

rcRegister(SurfMiniCard, rcEditor({ card: SurfMiniCard, helpers: SU_HELPERS, schema: suSchema([...SU_BOOLEANS, "zoom"]) }), "Surf Mini Card", "The marks of your spots at a glance and the best slot of the day, with a zoom to the full card");
