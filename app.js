(() => {
  "use strict";
  const S = window.Store;
  const $app = document.getElementById("app");
  const $sheet = document.getElementById("sheet-root");

  // ---------------- Konstanten ----------------
  // M57 ist wie der M54 in Varianten aufgeteilt (job/garage/config.py). "M57" allein = Sammelname für alle Varianten
  // (ältere Filter, Ansichten, Push-Einstellungen und die Playlist "M57 alle").
  const M57_VARIANTS = ["M57D30O1", "M57D30O0", "M57D30O2", "M57D30U2", "M57D25O1", "M57D25O0"];   // Reihenfolge = Empfehlung
  const GROUP_ALIAS = { M57: M57_VARIANTS };
  const expandGroups = (arr) => { const out = []; (arr || []).forEach(g => (GROUP_ALIAS[g] || [g]).forEach(x => { if (!out.includes(x)) out.push(x); })); return out; };
  const baseGroup = (g) => M57_VARIANTS.includes(g) ? "M57" : g;
  const BMW_GROUPS = ["M54B30"].concat(M57_VARIANTS, ["M43", "M54B25", "M54B22", "M47"]), VAG_GROUPS = ["VW16", "VW18T"];
  const GROUPS = BMW_GROUPS.concat(VAG_GROUPS);
  // Motor-Schalter im Filter: BMW zusätzlich "Motor unklar" (engine_group leer = "none")
  const engToggles = (make) => make === "vag" ? VAG_GROUPS : make === "bmw" ? BMW_GROUPS.concat(["none"]) : BMW_GROUPS.concat(["none"], VAG_GROUPS);
  const GROUP_COLOR = { M54B30: "#5b9bff", M57D30O2: "#a78bfa", M57D30O1: "#b49cff", M57D30U2: "#c39bff", M57D30O0: "#9d8cff",
    M57D25O1: "#dcb4ff", M57D25O0: "#ecc9ff", M57: "#b49cff", none: "#8b94a3", M43: "#2dd4bf", M54B25: "#7cb6ff", M54B22: "#a9cdff", M47: "#d4c6ff", VW16: "#fbbf24", VW18T: "#fb7185" };
  // Leistung als Unterzeile an den Motor-Schaltern (Filter, Push)
  const GROUP_SUB = { M54B30: "231 PS", M57D30O2: "231–235 PS", M57D30O1: "204–218 PS", M57D30U2: "197 PS", M57D30O0: "184–193 PS",
    M57D25O1: "177 PS · 2,5 l", M57D25O0: "163 PS · 2,5 l", M43: "102–118 PS", M54B25: "192 PS", M54B22: "170 PS", M47: "115–150 PS" };
  const RATING_COLOR = { 5: "var(--r5)", 4: "var(--r4)", 3: "var(--r3)", 2: "var(--r2)", 1: "var(--r1)" };
  const LABEL_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#6366f1", "#a855f7", "#ec4899", "#64748b"];
  // Filter: gelten in "Für dich", "Top" und "Eindruck". Standard: nur BMW.
  const PRICE_TOP = 5000, KM_TOP = 400000, YEAR_LOW = 1990;
  // Baureihen / Modelle (Filter "Baureihe"): Reihenfolge = Anzeige im Filter
  const MODEL_INFO = {
    E36: { fam: "bmw", cls: "3er", years: "1990–2000" }, E46: { fam: "bmw", cls: "3er", years: "1998–2006" },
    E9x: { fam: "bmw", cls: "3er", years: "2005–2013" }, E39: { fam: "bmw", cls: "5er", years: "1995–2004" },
    E6x: { fam: "bmw", cls: "5er", years: "2003–2010" }, E83: { fam: "bmw", cls: "X", years: "2003–2010" },
    E53: { fam: "bmw", cls: "X", years: "1999–2006" }, bmw_other: { fam: "bmw", cls: "3er" },
    golf4: { fam: "vag", years: "1997–2006" }, golf5: { fam: "vag", years: "2003–2009" }, golf6: { fam: "vag", years: "2008–2013" },
    golf_other: { fam: "vag" }, jetta: { fam: "vag" }, passat: { fam: "vag" }, a3: { fam: "vag" }, a4: { fam: "vag" },
    octavia: { fam: "vag" }, leon: { fam: "vag" }, toledo: { fam: "vag" }, vag_other: { fam: "vag" },
    focus: { fam: "ford", years: "1998–2011" }, cmax: { fam: "ford", years: "2003–2010" }, mondeo: { fam: "ford", years: "2000–2014" }, ford_other: { fam: "ford" },
    mazda3: { fam: "mazda", years: "2003–2013" }, mazda6: { fam: "mazda", years: "2002–2012" }, mazda_other: { fam: "mazda" },
    s40: { fam: "volvo" }, v50: { fam: "volvo" }, c30: { fam: "volvo" }, s60: { fam: "volvo" }, v70: { fam: "volvo" }, volvo_other: { fam: "volvo" },
    corolla: { fam: "toyota", years: "ab 2005" }, toyota_other: { fam: "toyota" },
    civic: { fam: "honda" }, accord: { fam: "honda" }, honda_other: { fam: "honda" },
    i30: { fam: "hk", years: "2007–2012" }, ceed: { fam: "hk", years: "2006–2012" }, hk_other: { fam: "hk" },
  };
  const BMW_MODELS = Object.keys(MODEL_INFO).filter(k => MODEL_INFO[k].fam === "bmw");
  const VAG_MODELS = Object.keys(MODEL_INFO).filter(k => MODEL_INFO[k].fam === "vag");
  // Motoren und Baureihen sind "an", solange sie nicht in hideEngines / hideModels stehen (antippen = ausblenden)
  const DEFAULT_FILTERS = { make: "bmw", hideEngines: [], hideModels: [], bodies: [], priceMin: 0, priceMax: PRICE_TOP, kmMax: KM_TOP,
    yearMin: YEAR_LOW, tuv: "any", seller: "all", manualOnly: false, source: "all", severe: false, showNo: false, minScore: 0, fv: 2 };
  const ARRAY_KEYS = ["hideEngines", "hideModels", "bodies"];
  function normFilters(raw) {
    const f = Object.assign({}, DEFAULT_FILTERS, raw || {});
    ARRAY_KEYS.forEach(k => { f[k] = Array.isArray(f[k]) ? f[k].slice() : []; });
    f.hideEngines = expandGroups(f.hideEngines);   // altes "M57 ausblenden" = alle M57-Varianten
    // Ab g2-v15 ist "Motor unklar" ein eigener Schalter. Wer schon Motoren abgewählt hatte, will die unklaren auch nicht sehen.
    if (raw && raw.fv !== 2 && f.hideEngines.some(g => BMW_GROUPS.includes(g)) && !f.hideEngines.includes("none")) f.hideEngines.push("none");
    f.fv = 2;
    f.minScore = Number(f.minScore) || 0;
    Object.keys(f).forEach(k => { if (!(k in DEFAULT_FILTERS)) delete f[k]; });
    return f;
  }
  const loadFilters = () => {
    const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
    let raw = read("g2-filters4");
    const old = raw ? null : read("g2-filters3");
    if (old) {   // alte Fassung: "nur diese Motoren / Reihen" -> jetzt "diese ausblenden"
      raw = old;
      if (Array.isArray(old.engines) && old.engines.length) raw.hideEngines = GROUPS.filter(g => !expandGroups(old.engines).includes(g));
      if (Array.isArray(old.series) && old.series.length) raw.hideModels = BMW_MODELS.filter(m => !old.series.includes(MODEL_INFO[m].cls));
    }
    return raw ? normFilters(raw) : null;
  };
  const ICON = {
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9 20l1-3h4l1 3"/></svg>',
    car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M3 13l2-6a2 2 0 0 1 2-1.4h10A2 2 0 0 1 19 7l2 6v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H6v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/></svg>',
    swipe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="17" rx="3"/><path d="M3 7v10M21 7v10"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>',
    filter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h11M4 12h11M4 18h7"/><path d="M17 15v6l4-3z"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  };

  // ---------------- Zustand ----------------
  // App 2.0: Reiter Sterne · Suchen · Gemerkt · Neu · Mehr. Alte Reiter-Namen (Links, Benachrichtigungen) werden umgelenkt.
  const TABS = ["stars", "search", "saved", "feed", "more"];
  const OLD_TAB = { foryou: "stars", cars: "search", swipe: "search", playlists: "saved", potential: "saved" };
  const jget = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } };
  const st = {
    tab: TABS.includes(localStorage.getItem("g2-tab2")) ? localStorage.getItem("g2-tab2") : "stars",
    lang: "de", data: null, idx: null,
    sort: localStorage.getItem("g2-sort2") || "offer",   // nur noch in Playlists
    sort2: SORTS_OK(localStorage.getItem("g2-sort3")) || "new",
    starSort: SORTS_OK(localStorage.getItem("g2-starsort")) || "price_asc",
    starQ: Object.assign({ price: 0, dist: 300, free: 0 }, jget("g2-starq", {})),
    savedSeg: localStorage.getItem("g2-savedseg") || "mine",
    spSort: localStorage.getItem("g2-spsort") || "rank", spf: null,   // Spezial: eigene Sortierung und eigene Filter
    listN: 40, q: "", sf: null, prefs: {},
    feedAll: localStorage.getItem("g2-feedall") === "1",
    detail: null, lastVisit: null, listScroll: {},
  };
  function SORTS_OK(k) { return ["new", "price_asc", "price_desc", "km", "dist", "year", "tuv", "deal"].includes(k) ? k : null; }
  // Desktop (g2-v29): ab 1024 px Seitenleiste statt Reiterleiste, Karten im Raster, Detail zweispaltig, Fenster mittig;
  // ab 1280 px stehen die Filter fest links neben der Liste (Suchen, Spezial). Darunter bleibt alles wie auf dem iPhone.
  const DESK_MQ = window.matchMedia("(min-width: 1024px)"), PANEL_MQ = window.matchMedia("(min-width: 1280px)");
  const isDesk = () => DESK_MQ.matches;
  const hasPanel = () => PANEL_MQ.matches;

  // ---------------- Helfer ----------------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (typeof u === "string" && u.startsWith("https://")) ? u : "";
  function t(key, vars) {
    let s = (I18N[st.lang] && I18N[st.lang][key]) || I18N.de[key] || key;
    if (vars) for (const k in vars) s = s.replace("{" + k + "}", vars[k]);
    return s;
  }
  const fmtNum = (n) => n == null ? "–" : Number(n).toLocaleString("de-DE");
  const fmtPrice = (n) => n == null ? "–" : fmtNum(n) + " €";
  const fmtKm = (n) => n == null ? "–" : (n >= 10000 ? Math.round(n / 1000) + " Tkm" : fmtNum(n) + " km");
  function fmtDate(iso, withYear) {
    if (!iso) return "–";
    const d = new Date(iso);
    return d.toLocaleDateString(st.lang === "ar" ? "ar-EG" : "de-DE", withYear ? { day: "2-digit", month: "2-digit", year: "numeric" } : { day: "2-digit", month: "2-digit" });
  }
  function ago(iso) {
    if (!iso) return t("never");
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 60) return t("ago_min", { n: Math.max(1, m) });
    if (m < 60 * 36) return t("ago_h", { n: Math.round(m / 60) });
    return t("ago_d", { n: Math.round(m / 1440) });
  }
  // Kurze Meldung unten; optional mit Knopf (z. B. "Rückgängig")
  function toast(msg, action) {
    const el = document.getElementById("toast");
    el.textContent = msg; el.classList.add("show"); el.classList.toggle("act", !!action);
    if (action) {
      const b = document.createElement("button");
      b.textContent = action.label;
      b.onclick = () => { el.classList.remove("show", "act"); action.fn(); };
      el.appendChild(b);
    }
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show", "act"), action ? 6000 : 2200);
  }
  function fail(e) { console.error(e); toast((e && e.message) || "Fehler"); }
  const me = () => S.me;
  const canWrite = () => !!(S.me && S.me.can_write);
  const raters = () => S.members.filter(m => m.can_write);
  const short = (m) => (m.name || m.role).slice(0, 3);

  // ---------------- Daten-Index ----------------
  function buildIndex() {
    const d = st.data;
    const idx = { car: {}, ratings: {}, labels: {}, carLabels: {}, comments: {}, events: {}, imp: {}, special: {} };
    d.impressions = d.impressions || [];
    d.special = d.special || [];
    d.special.forEach(s => idx.special[s.car_id] = s);   // Reiter "Spezial": von Claude geprüfte Auswahl (migration_012)
    d.impressions.forEach(i => { (idx.imp[i.car_id] = idx.imp[i.car_id] || {})[i.user_id] = i; });
    d.cars.forEach(c => idx.car[c.id] = c);
    d.ratings.forEach(r => { (idx.ratings[r.car_id] = idx.ratings[r.car_id] || {})[r.user_id] = r; });
    d.labels.forEach(l => idx.labels[l.id] = l);
    d.carLabels.forEach(x => { (idx.carLabels[x.car_id] = idx.carLabels[x.car_id] || []).push(x.label_id); });
    d.comments.forEach(c => { (idx.comments[c.car_id] = idx.comments[c.car_id] || []).push(c); });
    d.events.forEach(e => { (idx.events[e.car_id] = idx.events[e.car_id] || []).push(e); });
    applyDupMarks(d, idx);
    // Schwellen für "weit weg, aber Top-Angebot": relativ zum aktuellen Angebot,
    // 150–300 km ab den besten 6 %, über 300 km nur die besten 2 %
    // Maßstab ist der Passt-Score (Motor, Preis, km, TÜV) – nicht der reine Preisvorteil, sonst rutschen Billig-Bastler rein
    const fitOf = (c) => c.score ?? 0;
    const sc = d.cars.filter(c => c.eligible && !c.archived && !isGone(c) && !c.dup_of && !c.severe).map(fitOf).sort((a, b) => a - b);
    const q = (p) => sc.length ? sc[Math.min(sc.length - 1, Math.floor(p * sc.length))] : 999;
    idx.tB = q(0.94); idx.tC = q(0.98);
    st.idx = idx;
  }
  // Von Hand gemeldete Duplikate anwenden: das "schwächere" Inserat wird unter dem Haupt-Auto einsortiert
  // (wie bei den automatisch erkannten Dubletten des Suchlaufs). Haupt-Auto = mehr Bewertungen/Labels/Notizen, sonst das ältere.
  function applyDupMarks(d, idx) {
    d.cars.forEach(c => {
      if (!c._o) c._o = { dup_of: c.dup_of || null, also_on: c.also_on || [] };
      c.dup_of = c._o.dup_of; c.also_on = c._o.also_on.slice(); c._mark = null;
    });
    const rootOf = (c) => { let x = c, n = 0; while (x && x.dup_of && idx.car[x.dup_of] && n++ < 10) x = idx.car[x.dup_of]; return x; };
    const weight = (c) => Object.keys(idx.ratings[c.id] || {}).length * 3 + (idx.carLabels[c.id] || []).length * 2 + (idx.comments[c.id] || []).length;
    (d.dupMarks || []).forEach(m => {
      const a = idx.car[m.car_id], b = idx.car[m.dup_id];
      if (!a || !b) return;
      const ra = rootOf(a), rb = rootOf(b);
      if (ra === rb) return;
      const keepA = weight(ra) !== weight(rb) ? weight(ra) > weight(rb) : (ra.first_seen || "") <= (rb.first_seen || "");
      const main = keepA ? ra : rb, other = keepA ? rb : ra;
      other.dup_of = main.id; other._mark = m;
      main.also_on = main.also_on.concat([{ source: other.source, url: other.url, price: other.price_eur, id: other.id, mark: m }],
        (other.also_on || []).filter(x => x.url !== main.url));
    });
  }
  const myRating = (id) => { const r = (st.idx.ratings[id] || {})[me().user_id]; return r ? r.rating : null; };
  const ratingOf = (id, uid) => { const r = (st.idx.ratings[id] || {})[uid]; return r ? r.rating : null; };

  function carTitle(c) {
    if (c.make === "BMW" && c.series && c.variant) {
      const compact = /ti$/i.test(c.variant) || /compact|kompakt/i.test(c.title || "");
      const body = compact ? " Compact" : /touring|kombi/i.test(c.body || "") ? " Touring" : /coup/i.test(c.body || "") ? " Coupé" : /cabrio/i.test(c.body || "") ? " Cabrio" : "";
      return `${c.series} ${c.variant}${body}`;
    }
    return (c.title || "").replace(/\s+/g, " ").trim();
  }
  const isGone = (c) => c.status === "deleted";
  const isNew = (c) => c.first_seen && (Date.now() - new Date(c.first_seen).getTime()) < 48 * 3600e3;
  function priceDelta(c) {
    const h = c.price_history || [];
    if (h.length < 2 || c.price_eur == null) return 0;
    const first = h[0][1];
    return first ? c.price_eur - first : 0;
  }
  function huLeft(c) {
    if (!c.hu) return null;
    if (c.hu === "neu") return 24;
    if (c.hu === "abgelaufen") return -1;
    const [y, m] = c.hu.split("-").map(Number);
    if (!y) return null;
    const now = new Date();
    return (y - now.getFullYear()) * 12 + ((m || 6) - (now.getMonth() + 1));
  }
  function combinedScore(c) {
    let s = c.offer_score ?? c.score ?? 0;
    const rs = st.idx.ratings[c.id] || {};
    for (const uid in rs) s += { 5: 22, 4: 11, 3: 3, 2: -10, 1: -35 }[rs[uid].rating] || 0;
    return s;
  }

  // ---------------- Filter ----------------
  // Baureihe (BMW, aus dem Suchlauf) bzw. Modell (andere Marken, aus Modell + Titel; Golf-Generation notfalls übers Baujahr)
  function modelOf(c) {
    if (c._m) return c._m;
    let m;
    const mkey = makeOf(c);
    const mk = String(c.make || "").toLowerCase(), model = String(c.model || "").toLowerCase();
    const x = `${model} ${c.title || ""}`.toLowerCase();
    if (mkey === "bmw") {
      const s = String(c.series || "").toUpperCase();
      m = ["E36", "E46", "E39", "E83", "E53"].includes(s) ? s : /^E9[0-3]$/.test(s) ? "E9x" : /^E6[01]$/.test(s) ? "E6x" : "bmw_other";
    } else if (mkey === "ford") m = /c-?max/.test(x) ? "cmax" : /focus/.test(x) ? "focus" : /mondeo/.test(x) ? "mondeo" : "ford_other";
    else if (mkey === "mazda") m = /^\s*(mazda\s*)?3\b/.test(model) || /mazda\s*3\b/.test(x) ? "mazda3" : /^\s*(mazda\s*)?6\b/.test(model) || /mazda\s*6\b/.test(x) ? "mazda6" : "mazda_other";
    else if (mkey === "volvo") m = (x.match(/\b(s40|v50|c30|s60|v70)\b/) || [, "volvo_other"])[1];
    else if (mkey === "toyota") m = /corolla/.test(x) ? "corolla" : "toyota_other";
    else if (mkey === "honda") m = /civic/.test(x) ? "civic" : /accord/.test(x) ? "accord" : "honda_other";
    else if (mkey === "hk") m = /\bi\s?30\b/.test(x) ? "i30" : /c[e']{1,2}e?d/.test(x) ? "ceed" : "hk_other";
    else {
      if (/audi/.test(mk)) m = /\ba3\b/.test(x) ? "a3" : /\ba4\b/.test(x) ? "a4" : "vag_other";
      else if (/skoda|škoda/.test(mk)) m = /octavia/.test(x) ? "octavia" : "vag_other";
      else if (/seat/.test(mk)) m = /leon/.test(x) ? "leon" : /toledo/.test(x) ? "toledo" : "vag_other";
      else if (/\b(bora|jetta)\b/.test(x)) m = "jetta";
      else if (/passat/.test(x)) m = "passat";
      else if (/golf/.test(x) || /^\s*(iii|iv|vi|v)\b/.test(model)) {
        const g = x.match(/golf\s*(iii|iv|vi|v|[3-6])\b/) || model.match(/^\s*(iii|iv|vi|v|[3-6])\b/);
        const gen = g ? ({ iii: 3, iv: 4, v: 5, vi: 6 })[g[1]] || Number(g[1]) : 0;
        const y = Number(c.year) || 0;
        const byYear = !y ? 0 : y <= 2003 ? 4 : y <= 2008 ? 5 : y <= 2013 ? 6 : 0;
        m = ({ 4: "golf4", 5: "golf5", 6: "golf6" })[gen || byYear] || "golf_other";
      } else m = "vag_other";
    }
    return (c._m = m);
  }
  const modelName = (m) => t("mdl_" + m) !== "mdl_" + m ? t("mdl_" + m) : m;
  const modelShort = (m) => t("mdls_" + m) !== "mdls_" + m ? t("mdls_" + m) : modelName(m);
  const groupName = (g) => t("group_" + g) !== "group_" + g ? t("group_" + g) : g;
  const sellerClass = (c) => /privat|private/i.test(c.seller_type || "") ? "privat" : c.seller_type ? "haendler" : "unknown";
  function matchQuery(c, q) {
    if (!q) return true;
    const hay = [c.title, c.series, c.variant, c.engine_code, c.engine_group, c.location_text, c.zip, c.body, c.make, c.model].join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).every(w => hay.includes(w));
  }
  // ---------------- Bausteine ----------------
  function engineChip(c) {
    const k = c.engine_group;
    if (!k || k === "UNK") return `<span class="engine none">${esc(c.engine_code || t("group_none"))}</span>`;
    const unsure = c.engine_confidence !== "sicher" ? " unsure" : "";
    // 08.12.: außer BMW den genauen Motor zeigen ("1.8 Duratec" statt der Gruppe "Duratec 1.8 / 2.0")
    const name = makeOf(c) !== "bmw" && /\d/.test(c.engine_code || "") ? c.engine_code : engName(k);
    // nicht empfohlene Motoren (N46, 1.6 TDCi …): grau mit Rahmen – sofort erkennbar
    return engRec(k) ? `<span class="engine${unsure}" style="background:${engColor(k)}">${esc(name)}</span>`
      : `<span class="engine norec${unsure}">${esc(name)}</span>`;
  }
  function autoLabelText(l) {
    const k = l.key;
    if (k === "hu") {
      if (l.text === "TÜV neu") return t("lbl_hu_new");
      if (l.text === "TÜV ?") return t("lbl_hu_none");
      if (l.text === "TÜV abgelaufen") return t("lbl_hu_exp");
      return t("lbl_hu", { d: l.text.replace(/^TÜV\s*/, "") });
    }
    if (k === "preis") return t(l.text === "Top-Preis" ? "lbl_preis_top" : l.text === "Über Budget" ? "lbl_preis_over" : "lbl_preis_hoch");
    if (k === "markt") return t(l.tone === "good" ? "lbl_markt_good" : "lbl_markt_bad");
    if (k === "km") return t(l.text === "Wenig km" ? "lbl_km_low" : "lbl_km_high");
    if (k === "unfall" && l.text === "Beschädigt") return t("lbl_beschaedigt");
    if (k === "drall") return t(l.tone === "good" ? "lbl_drall_off" : "lbl_drall");
    if (k === "rost" && /leicht|vermutet/.test(l.text || "")) return t("lbl_rost_light");
    const v = t("lbl_" + k);
    return v === "lbl_" + k ? l.text : v;
  }
  const labelName = (l) => (st.lang === "ar" && l.name_ar) ? l.name_ar : l.name;
  function tagsHtml(c, max, tap) {
    const out = [];
    if (c.star && !isGone(c)) out.push(`<span class="tag star">⭐ ${esc(t("star_short"))}</span>`);
    if (isNew(c)) out.push(`<span class="tag good">${esc(t("lbl_new"))}</span>`);
    // Lange nicht nachgeprüft (v. a. mobile.de, wird gedrosselt geprüft): Inserat könnte schon weg sein
    const staleDays = c.last_checked && !isGone(c) ? Math.floor((Date.now() - new Date(c.last_checked).getTime()) / 864e5) : 0;
    if (staleDays >= 4) out.push(`<span class="tag warn">⏳ ${esc(t("lbl_stale", { n: staleDays }))}</span>`);
    (st.idx.carLabels[c.id] || []).forEach(id => {
      const l = st.idx.labels[id];
      if (l) out.push(`<span class="tag custom" style="background:${esc(l.color)}">${esc(labelName(l))}</span>`);
    });
    const order = { bad: 0, warn: 1, good: 2, info: 3 };
    (c.auto_labels || []).filter(l => !(l.key === "zone" || (l.key === "markt" && c.expected_price))).sort((a, b) => order[a.tone] - order[b.tone])
      .forEach(l => out.push(tap ? `<button class="tag tap ${esc(l.tone)}" data-lsrc="${esc(l.key)}">${esc(autoLabelText(l))}${tap[l.key] ? " ⓘ" : ""}</button>`
        : `<span class="tag ${esc(l.tone)}">${esc(autoLabelText(l))}</span>`));
    return out.slice(0, max || 99).join("");
  }
  function raterDots(c) {
    return raters().map(m => {
      const r = ratingOf(c.id, m.user_id);
      return r ? `<span class="rdot" style="background:${RATING_COLOR[r]};border-color:transparent" title="${esc(m.name)}">${esc(short(m))}</span>` : "";
    }).join("");
  }
  // Liste lädt nur das erste Bild (Spalte img), die Detailansicht alle (images)
  const firstImg = (c) => safeUrl(c.img || (c.images || [])[0]);

  // Karte: Foto mit ♥ (Merken, ohne Umweg – Baymard: Speichern direkt in der Liste), Preis, Motor, km, Jahr, Entfernung, Labels
  function cardHtml(c) {
    const img = firstImg(c);
    const d = priceDelta(c);
    const gone = isGone(c);
    const fav = isFav(c.id);
    const stamp = gone ? t("st_deleted") : c.status === "reserved" ? t("st_reserved") : c.archived ? t("st_archived") : "";
    return `<article class="card${gone ? " is-gone" : ""}${fav ? " is-fav" : ""}" data-id="${esc(c.id)}">
      <div class="thumb">${img ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(img)}" alt="">` : `<div class="noimg">—</div>`}
        <div class="raters">${raterDots(c)}</div>${stamp ? `<div class="stamp">${esc(stamp)}</div>` : ""}
        <button class="heart${fav ? " on" : ""}" data-fav="${esc(c.id)}" aria-label="${esc(t("fav_btn"))}" aria-pressed="${fav}">${fav ? "♥" : "♡"}</button></div>
      <div class="c-body">
        <div class="c-head"><div class="c-title">${esc(carTitle(c))}</div>
          <div class="c-price num">${esc(fmtPrice(c.price_eur))}${d ? `<small class="${d < 0 ? "down" : "up"}">${d < 0 ? "↓ " : "↑ "}${esc(fmtNum(Math.abs(d)))} €</small>` : ""}</div></div>
        <div class="c-facts">${engineChip(c)}<span class="num"><b>${esc(fmtKm(c.mileage_km))}</b></span><span class="num">· ${esc(c.year || "–")}</span>
          <span class="num">· ${c.dist_km != null ? esc(c.dist_km + " km") : "? km"}</span></div>
        <div class="tags">${dealHtml(c)}${tagsHtml(c, 6)}</div>
      </div></article>`;
  }

  // ---------------- Render: Rahmen ----------------
  function render() {
    document.documentElement.lang = st.lang;
    document.documentElement.dir = st.lang === "ar" ? "rtl" : "ltr";
    if (!TABS.includes(st.tab)) st.tab = OLD_TAB[st.tab] || "stars";
    // 2.0: fünf feste Reiter, Beschriftung immer sichtbar (NN/g: Icons allein werden nicht verstanden)
    const tabs = [["stars", ICON.star, t("tab_stars")], ["search", ICON.search, t("tab_search")], ["saved", ICON.heart, t("tab_saved")],
      ["feed", ICON.bell, t("tab_feed")], ["more", ICON.more, t("tab_more")]];
    const unread = feedItems().filter(i => st.lastVisit && i.at > st.lastVisit).length;
    const nFav = Object.keys(favMap()).filter(id => st.idx.car[id]).length;
    $app.innerHTML = `<div id="view"></div>
      <nav class="tabbar"><div class="nav-brand">GARAGE<span>/</span>02</div>${tabs.map(([k, ic, lab]) => `<button data-tab="${k}" class="${st.tab === k ? "on" : ""}">${ic}<span>${esc(lab)}</span>${k === "feed" && unread ? `<span class="badge">${unread > 99 ? "99+" : unread}</span>`
        : k === "saved" && nFav ? `<span class="badge soft">${nFav}</span>` : ""}</button>`).join("")}</nav>`;
    // Immer sichtbarer Knopf zum Link-Einfügen (nur wer schreiben darf)
    if (canWrite() && ["search", "saved", "feed"].includes(st.tab)) {
      $app.insertAdjacentHTML("beforeend", `<button class="fab" id="fab" aria-label="${esc(t("qa_title"))}"><span>＋</span>${esc(t("qa_fab"))}</button>`);
      $app.querySelector("#fab").onclick = () => quickAdd(null, st.tab === "saved" && st.savedSeg === "potential");
    }
    $app.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
    ({ stars: renderStars, search: renderSearch, saved: renderSaved, feed: renderFeed, more: renderMore })[st.tab]();
  }
  function switchTab(tab) {
    tab = OLD_TAB[tab] || tab;
    st.listScroll[st.tab] = window.scrollY;
    if (tab === "saved" && st.tab === "saved") st.pl = null;   // nochmal antippen = zurück zur Übersicht
    const same = tab === st.tab;
    st.tab = tab; localStorage.setItem("g2-tab2", tab);
    st.listN = 40;
    render();
    window.scrollTo(0, same ? 0 : (tab === "search" ? st.listScroll.search || 0 : 0));
    if (tab === "feed") markVisited();
  }
  function lastRunText() {
    const r = (st.data.runs || [])[0];
    return r ? `${t("last_run")}: ${ago(r.finished_at)}` : "";
  }
  // Herzschlag der Dauer-Suche auf dem PC (alle 5 Minuten)
  function liveStatus() {
    const s = st.data && st.data.settings && st.data.settings.status;
    const v = s && s.value;
    if (!v || !v.last_tick) return null;
    const mins = (Date.now() - new Date(v.last_tick).getTime()) / 60000;
    return { v, mins, on: mins < 15, paused: !!(v.cooldown_until && new Date(v.cooldown_until) > new Date()) };
  }
  function liveHtml() {
    const s = liveStatus();
    if (!s) return esc(lastRunText());
    if (s.paused) return `<span class="live warn">● ${esc(t("live_paused"))}</span>`;
    if (s.on) return `<span class="live on">● ${esc(t("live_on", { t: ago(s.v.last_tick) }))}</span>`;
    return `<span class="live off">● ${esc(t("live_off", { t: ago(s.v.last_tick) }))}</span>`;
  }

  // ===================================================================================================
  // App 2.0 (07.12.2026): Sterne · Suchen · Gemerkt · Neu · Mehr – keine Blackbox, Filter frei wählbar
  // ===================================================================================================
  // Alle Motor-Schlüssel (engine_group): empfohlen (rec) und nicht empfohlen (für die freie Suche)
  const ENGINES = {
    M54B30: { mk: "bmw", rec: 1 }, M57D30O1: { mk: "bmw", rec: 1 }, M57D30O0: { mk: "bmw", rec: 1 }, M57D30O2: { mk: "bmw", rec: 1 },
    M57D30U2: { mk: "bmw", rec: 1 }, M57D25O1: { mk: "bmw", rec: 1 }, M57D25O0: { mk: "bmw", rec: 1 }, M43: { mk: "bmw", rec: 1 },
    M54B25: { mk: "bmw", rec: 1 }, M54B22: { mk: "bmw", rec: 1 }, M52TU: { mk: "bmw", rec: 1, sub: "150–193 PS", color: "#93c5fd" },
    M47: { mk: "bmw", rec: 1 },
    N4x: { mk: "bmw", label: "N42/N45/N46", sub: "Valvetronic" }, N5x: { mk: "bmw", label: "N52/N53" }, N47: { mk: "bmw", label: "N47 Diesel" },
    N57: { mk: "bmw", label: "N57 Diesel" }, M57T2: { mk: "bmw", label: "M57 Twin-Turbo" }, BMW_OLD: { mk: "bmw", label: "M40/M42/M44/M50/M52" },
    M51: { mk: "bmw", label: "M41/M51 Diesel" },
    VW16: { mk: "vag", rec: 1 }, VW20: { mk: "vag", rec: 1, label: "2.0 8V", sub: "115 PS", color: "#fde68a" },
    VW18T: { mk: "vag", rec: 1 }, VW19TDI: { mk: "vag", rec: 1, label: "1.9 TDI", sub: "90–130 PS", color: "#f59e0b" },
    VAG_TFSI: { mk: "vag", label: "1.8 TFSI" }, VAG_D: { mk: "vag", label: "andere TDI" }, VAG_OTHER: { mk: "vag", label: "andere Benziner" },
    F_DUR: { mk: "ford", rec: 1, label: "Duratec 1.8 / 2.0", sub: "1.8 = 125 PS · 2.0 = 145 PS", color: "#38bdf8" },
    F_TDCI20: { mk: "ford", rec: 1, label: "2.0 TDCi", sub: "136–140 PS", color: "#0ea5e9" },
    F_TDCI16: { mk: "ford", label: "1.6 TDCi (meiden)" }, F_D: { mk: "ford", label: "andere TDCi" }, F_OTHER: { mk: "ford", label: "andere Benziner" },
    F_ECO: { mk: "ford", label: "EcoBoost (Turbo)", sub: "1.0 / 1.5 / 1.6" },
    MZ_MZR: { mk: "mazda", rec: 1, label: "MZR 1.6–2.3", sub: "Benziner", color: "#fca5a5" },
    MZ_D: { mk: "mazda", label: "Diesel" }, MZ_OTHER: { mk: "mazda", label: "andere" },
    VO_NA: { mk: "volvo", rec: 1, label: "1.6–2.4 Sauger", sub: "Benziner", color: "#a5b4fc" },
    VO_T: { mk: "volvo", label: "Turbo-Benziner" }, VO_D: { mk: "volvo", label: "Diesel" },
    TY_VVTI: { mk: "toyota", rec: 1, label: "1.4/1.6 VVT-i", sub: "ab 2005", color: "#fdba74" },
    TY_OLD: { mk: "toyota", label: "VVT-i vor 2005" }, TY_D: { mk: "toyota", label: "Diesel" },
    HO_I: { mk: "honda", rec: 1, label: "i-VTEC", sub: "Benziner", color: "#86efac" }, HO_D: { mk: "honda", label: "Diesel" },
    HO_OTHER: { mk: "honda", label: "andere Benziner", sub: "1.4 ohne VTEC, i-DSI, V6" },
    HK_GAMMA: { mk: "hk", rec: 1, label: "1.4/1.6 Gamma", sub: "Benziner", color: "#5eead4" },
    HK_D: { mk: "hk", label: "Diesel" }, HK_OTHER: { mk: "hk", label: "andere" },
    UNK: { mk: "*", label: "Motor unklar" },
  };
  const MAKES = ["bmw", "vag", "ford", "mazda", "volvo", "toyota", "honda", "hk"];
  const MAKE_OF = { bmw: "bmw", volkswagen: "vag", vw: "vag", audi: "vag", seat: "vag", skoda: "vag", "škoda": "vag", ford: "ford",
    mazda: "mazda", volvo: "volvo", toyota: "toyota", honda: "honda", hyundai: "hk", kia: "hk" };
  const makeOf = (c) => MAKE_OF[String(c.make || "").toLowerCase()] || "other";
  const makeName = (m) => t("mk_" + m);
  const engKey = (c) => c.engine_group || "UNK";
  function engName(k) {
    const v = t("group_" + k);
    if (v !== "group_" + k) return v;
    return (ENGINES[k] && ENGINES[k].label) || k;
  }
  const engSub = (k) => GROUP_SUB[k] || (ENGINES[k] && ENGINES[k].sub) || "";
  const engColor = (k) => GROUP_COLOR[k] || (ENGINES[k] && ENGINES[k].color) || "#6b7280";
  const engRec = (k) => !!(ENGINES[k] && ENGINES[k].rec);
  const engOfMake = (mk, rec) => Object.keys(ENGINES).filter(k => ENGINES[k].mk === mk && (rec == null || !!ENGINES[k].rec === rec));
  const fuelOf = (c) => /diesel/i.test(c.fuel || "") ? "diesel" : /benz|super/i.test(c.fuel || "") ? "benzin" : "other";
  const PROBLEM_KEYS = ["rost", "rost_schwer", "unfall", "beschaedigt", "defekt", "maengel", "geraeusch", "motor_defekt", "getriebe_defekt", "bastler", "abgemeldet", "motor_unklar"];
  const hasProblem = (c) => !!c.severe || (c.auto_labels || []).some(l => PROBLEM_KEYS.includes(l.key));
  const isAdv = () => !!(st.prefs && st.prefs.adv);

  // ---------- Merken (♥, persönlich) und "Nicht interessant" (ausblenden, persönlich) – in members.prefs ----------
  const favMap = () => (st.prefs && st.prefs.favs) || {};
  const isFav = (id) => !!favMap()[id];
  const hiddenMap = () => (st.prefs && st.prefs.hidden) || {};
  const isHidden = (id) => !!hiddenMap()[id];
  const othersFav = (id) => S.members.filter(m => m.user_id !== me().user_id && m.prefs && m.prefs.favs && m.prefs.favs[id]);
  function toggleFav(id) {
    const f = Object.assign({}, favMap());
    if (f[id]) delete f[id]; else f[id] = Date.now();
    savePrefs({ favs: f }, true);
    toast(t(f[id] ? "fav_added" : "fav_removed"));
  }
  function toggleHidden(id) {
    const h = Object.assign({}, hiddenMap());
    const was = !!h[id];
    if (was) delete h[id]; else h[id] = Date.now();
    savePrefs({ hidden: h }, true);
    if (!was) toast(t("hidden_one"), { label: t("undo"), fn: () => {
      toggleHidden(id);
      if (st.detail) drawDetail(true); else { const y = window.scrollY; render(); window.scrollTo(0, y); }
    } });
  }

  // ---------- Suchfilter (frei, positiv: [] = alle) ----------
  const SF_DEFAULT = { makes: [], engines: [], models: [], recOnly: true, priceMin: 0, priceMax: 0, dist: 300, distFree: 0,
    kmMax: 0, yearMin: 0, yearMax: 0, tuv: "any", trans: "any", bodies: [], fuel: "any", seller: "all", source: "all",
    clean: false, severe: false, showNo: false, v: 2 };
  const SF_ARR = ["makes", "engines", "models", "bodies"];
  function normSF(raw) {
    const f = Object.assign({}, SF_DEFAULT, raw || {});
    SF_ARR.forEach(k => { f[k] = Array.isArray(f[k]) ? f[k].slice() : []; });
    ["priceMin", "priceMax", "dist", "distFree", "kmMax", "yearMin", "yearMax"].forEach(k => { f[k] = Number(f[k]) || 0; });
    Object.keys(f).forEach(k => { if (!(k in SF_DEFAULT)) delete f[k]; });
    return f;
  }
  // Übernahme der alten Filter (v1): Marke, ausgeblendete Motoren/Baureihen, Karosserie, Schalter, TÜV
  function sfFromOld(old) {
    if (!old) return null;
    const f = normSF(null);
    f.makes = old.make === "bmw" ? ["bmw"] : old.make === "vag" ? ["vag"] : [];
    const hidden = old.hideEngines || [];
    if (hidden.length) {
      const pool = (f.makes.length ? f.makes : ["bmw", "vag"]).flatMap(m => engOfMake(m, true));
      f.engines = pool.filter(k => !hidden.includes(k));
    }
    const hm = old.hideModels || [];
    if (hm.length) f.models = Object.keys(MODEL_INFO).filter(m => !hm.includes(m) && (!f.makes.length || f.makes.includes(MODEL_INFO[m].fam)));
    f.bodies = (old.bodies || []).filter(Boolean);
    if (old.manualOnly) f.trans = "manuell";
    if (old.tuv === "valid" || old.tuv === "12") f.tuv = old.tuv;
    return f;
  }
  function loadSF() {
    // Konto zuerst (gleiche Suche auf allen Geräten), dann dieses Gerät, dann die alten Filter (g2-v20 und älter) übernehmen
    const local = jget("g2-search2-" + me().user_id, null);
    const old = (st.prefs && (st.prefs.view || st.prefs.filters)) || loadFilters();
    return normSF((st.prefs && st.prefs.search) || local || sfFromOld(old) || null);
  }
  function saveSF() {
    localStorage.setItem("g2-search2-" + me().user_id, JSON.stringify(st.sf));
    savePrefs({ search: st.sf });
  }
  const distLimit = (f) => f.dist === 0 ? (f.distFree || 0) : f.dist;
  // o: { priceMax, dist } überschreiben die Schnellwahl (Sterne haben eigene), q = Suchtext
  // o.loose (Spezial): nur die gewählten Filter anwenden – handverlesene Autos nicht wegen Status/Ausblenden verstecken
  function matchSF(c, f, o = {}) {
    if (!o.loose) {
      if (c.potential) return false;
      if (!o.anyState && (c.archived || isGone(c))) return false;
      if (c.dup_of && st.idx.car[c.dup_of]) return false;
      if (!(c.listed || c.eligible || c.manual)) return false;
      if (!f.severe && c.severe) return false;
      if (isHidden(c.id)) return false;
      if (!f.showNo && canWrite() && myRating(c.id) === 1) return false;
    }
    if (f.recOnly && !c.eligible && !c.manual) return false;
    if (f.makes.length && !f.makes.includes(makeOf(c))) return false;
    if (f.engines.length && !f.engines.includes(engKey(c))) return false;
    if (f.models.length && !f.models.includes(modelOf(c))) return false;
    const p = c.price_eur, pmax = o.priceMax != null ? o.priceMax : f.priceMax;
    if (pmax && p != null && p > pmax) return false;
    if (f.priceMin && p != null && p < f.priceMin) return false;
    const dmax = o.dist != null ? o.dist : distLimit(f);
    if (dmax && c.dist_km != null && c.dist_km > dmax) return false;
    if (f.kmMax && c.mileage_km != null && c.mileage_km > f.kmMax) return false;
    if (f.yearMin && c.year && c.year < f.yearMin) return false;
    if (f.yearMax && c.year && c.year > f.yearMax) return false;
    if (f.tuv !== "any") {
      const l = huLeft(c);
      if (f.tuv === "valid" ? (l != null && l < 0) : f.tuv === "12" ? (l == null || l < 12) : (l == null || l < 18)) return false;
    }
    if (f.trans !== "any" && c.transmission !== f.trans) return false;
    if (f.bodies.length && !f.bodies.includes(bodyClass(c))) return false;
    if (f.fuel !== "any" && fuelOf(c) !== f.fuel) return false;
    if (f.seller !== "all" && sellerClass(c) !== f.seller) return false;
    if (f.source !== "all" && c.source !== f.source) return false;
    if (f.clean && hasProblem(c)) return false;
    if (o.q && !matchQuery(c, o.q)) return false;
    return true;
  }
  const SORTS = ["new", "price_asc", "price_desc", "km", "dist", "year", "tuv", "deal"];
  const SP_SORTS = ["rank"].concat(SORTS);   // Spezial: zusätzlich Claudes Reihenfolge (Rang aus der Prüfung)
  const spRank = (c) => { const s = st.idx.special && st.idx.special[c.id]; return s && s.rank != null ? s.rank : 1e9; };
  function sortBy(list, key) {
    const n = (v, d) => (v == null ? d : v);
    const f = {
      rank: (a, b) => spRank(a) - spRank(b),
      new: (a, b) => (b.first_seen || "").localeCompare(a.first_seen || ""),
      price_asc: (a, b) => n(a.price_eur, 1e9) - n(b.price_eur, 1e9),
      price_desc: (a, b) => n(b.price_eur, -1) - n(a.price_eur, -1),
      km: (a, b) => n(a.mileage_km, 1e9) - n(b.mileage_km, 1e9),
      dist: (a, b) => n(a.dist_km, 1e9) - n(b.dist_km, 1e9),
      year: (a, b) => n(b.year, 0) - n(a.year, 0),
      tuv: (a, b) => n(huLeft(b), -99) - n(huLeft(a), -99),
      deal: (a, b) => n(b.deal_pct, -9) - n(a.deal_pct, -9),
    }[key] || (() => 0);
    return list.slice().sort(f);
  }
  // aktive Filter als Chips (ohne Preis/Umkreis – die stehen als Schnellwahl darüber)
  function sfChips(f) {
    const out = [];
    const list = (arr, fn) => arr.slice(0, 3).map(fn).join(", ") + (arr.length > 3 ? ` +${arr.length - 3}` : "");
    if (f.makes.length) out.push(["makes", list(f.makes, makeName)]);
    if (f.engines.length) out.push(["engines", list(f.engines, engName)]);
    if (!f.recOnly) out.push(["recOnly", t("sf_all_engines")]);
    if (f.models.length) out.push(["models", list(f.models, modelShort)]);
    if (f.priceMin) out.push(["priceMin", t("fc_price_from", { n: fmtNum(f.priceMin) })]);
    if (f.kmMax) out.push(["kmMax", t("fc_km_to", { n: Math.round(f.kmMax / 1000) })]);
    if (f.yearMin || f.yearMax) out.push(["year", `${f.yearMin || "…"}–${f.yearMax || "…"}`]);
    if (f.tuv !== "any") out.push(["tuv", t("sf_tuv_" + f.tuv)]);
    if (f.trans !== "any") out.push(["trans", t(f.trans === "manuell" ? "manual" : "automatic")]);
    if (f.bodies.length) out.push(["bodies", list(f.bodies, b => t("body_" + b))]);
    if (f.fuel !== "any") out.push(["fuel", t("sf_fuel_" + f.fuel)]);
    if (f.seller !== "all") out.push(["seller", t("seller_" + f.seller)]);
    if (f.source !== "all") out.push(["source", f.source]);
    if (f.clean) out.push(["clean", t("sf_clean")]);
    if (f.severe) out.push(["severe", t("fc_severe")]);
    if (f.showNo) out.push(["showNo", t("fc_show_no")]);
    return out;
  }
  // Spezial hat keine Schnellwahl darüber → Preis und Umkreis auch als Chips
  function spChips(f) {
    const out = [];
    if (f.priceMax) out.push(["priceMax", t("qb_price", { n: fmtNum(f.priceMax) })]);
    if (distLimit(f)) out.push(["dist", `≤ ${distLimit(f)} km`]);
    if (f.recOnly) out.push(["recOnly", t("sf_rec_only")]);
    return out.concat(sfChips(f).filter(([k]) => !["severe", "showNo", "recOnly"].includes(k)));
  }
  const SP_DEFAULT = { recOnly: false, dist: 0, distFree: 0, severe: true, showNo: true };
  function spClear(f, k) {
    if (k === "*") return normSF(SP_DEFAULT);
    if (k === "recOnly") { f.recOnly = false; return f; }
    return clearSF(f, k);
  }
  // Filter-Kontexte: dasselbe Filter-Fenster für "Suchen" (st.sf) und "Spezial" (st.spf, nur die Spezial-Autos)
  const SEARCH_CTX = {
    get: () => st.sf, set: (f) => { st.sf = normSF(f); saveSF(); },
    cars: () => st.data.cars, match: (c, f) => matchSF(c, f, { q: st.q }),
    reset: (f) => normSF({ dist: f.dist, distFree: f.distFree }),
  };
  const SPECIAL_CTX = {
    sp: true, get: () => st.spf, set: (f) => { st.spf = normSF(f); localStorage.setItem("g2-spf", JSON.stringify(st.spf)); },
    cars: () => savedCars("special"), match: (c, f) => matchSF(c, f, { loose: true }),
    reset: () => normSF(SP_DEFAULT),
  };
  function clearSF(f, k) {
    if (k === "*") { const keep = { priceMax: f.priceMax, dist: f.dist, distFree: f.distFree }; return normSF(keep); }
    if (k === "dist") { f.dist = 0; f.distFree = 0; return f; }
    if (k === "year") { f.yearMin = 0; f.yearMax = 0; return f; }
    f[k] = Array.isArray(SF_DEFAULT[k]) ? [] : SF_DEFAULT[k];
    return f;
  }

  // ---------- Schnellwahl Preis / Umkreis ----------
  const PRICE_BANDS = [2500, 3500, 4500, 0];
  const DIST_BANDS = [50, 100, 200, 300, 0];
  function quickHtml(kind, cur, free) {
    const vals = kind === "price" ? PRICE_BANDS : DIST_BANDS;
    const lab = (v) => kind === "price" ? (v ? t("qb_price", { n: fmtNum(v) }) : t("qb_all"))
      : (v ? `${v} km` : (free ? `${free} km ✎` : t("qb_free")));
    return `<div class="qrow"><span class="ql">${esc(t(kind === "price" ? "qb_price_l" : "qb_dist_l"))}</span>
      <div class="seg qseg" data-q="${kind}">${vals.map(v => `<button data-v="${v}" class="${cur === v ? "on" : ""}"><bdi>${esc(lab(v))}</bdi></button>`).join("")}</div></div>`;
  }
  function bindQuick(view, get, set, rerender) {
    view.querySelectorAll("[data-q]").forEach(s => s.querySelectorAll("button").forEach(b => b.onclick = () => {
      const kind = s.dataset.q, v = Number(b.dataset.v);
      if (kind === "dist" && v === 0) {
        const cur = get("distFree") || "";
        const ans = prompt(t("qb_free_q"), cur);
        if (ans === null) return;
        set("distFree", Math.max(0, parseInt(String(ans).replace(/\D/g, ""), 10) || 0));
      }
      set(kind === "price" ? "price" : "dist", v);
      st.listN = 40; rerender(); window.scrollTo(0, 0);
    }));
  }

  // ---------- Karten-Liste mit "Mehr anzeigen" ----------
  function listHtml(cars, emptyKey) {
    const n = st.listN || 40;
    if (!cars.length) return `<div class="empty-state">${esc(t(emptyKey || "no_cars"))}</div>`;
    return cars.slice(0, n).map(c => cardHtml(c)).join("") +
      (cars.length > n ? `<button class="btn btn-block more-btn" id="more">${esc(t("show_more_n", { n: Math.min(40, cars.length - n) }))}</button>` : "");
  }
  function bindList(view, rerender) {
    const list = view.querySelector("#list");
    if (!list) return;
    list.onclick = (e) => {
      const fb = e.target.closest("[data-fav]");
      if (fb) { e.stopPropagation(); toggleFav(fb.dataset.fav); const on = isFav(fb.dataset.fav); fb.classList.toggle("on", on); fb.textContent = on ? "♥" : "♡"; return; }
      const mb = e.target.closest("#more");
      if (mb) { const y = window.scrollY; st.listN = (st.listN || 40) + 40; rerender(); window.scrollTo(0, y); return; }
      const a = e.target.closest(".card"); if (a) openDetail(a.dataset.id);
    };
  }
  const sortLabel = (k) => t("sort2_" + k);
  function openSort(cur, onPick, list) {
    sheet(`<h2>↕ ${esc(t("sort_title"))}</h2><div class="sort-list">${(list || SORTS).map(k => `<button class="sort-opt${k === cur ? " on" : ""}" data-s="${k}">
      <span class="rb">${k === cur ? "●" : "○"}</span><span>${esc(sortLabel(k))}<small>${esc(t("sort2_" + k + "_x"))}</small></span></button>`).join("")}</div>`, (el, close) => {
      el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { close(); onPick(b.dataset.s); });
    });
  }
  // nf: Anzahl aktiver Filter (Zahl am Knopf), null = ohne Filter-Knopf
  function toolbarHtml(n, sortKey, withFilter, nfOverride) {
    const nf = !withFilter ? 0 : nfOverride != null ? nfOverride : sfChips(st.sf).length;
    return `<div class="toolbar">
      ${withFilter ? `<button class="tb-btn${nf ? " on" : ""}" id="tb-filter">${ICON.filter}<span>${esc(t("filters"))}</span>${nf ? `<b class="badge">${nf}</b>` : ""}</button>` : ""}
      <button class="tb-btn" id="tb-sort">↕ <span>${esc(sortLabel(sortKey))}</span></button>
      <span class="tb-n num">${esc(t("cars_count", { n }))}</span></div>`;
  }
  // Desktop ab 1280 px: Filter fest links (ändern wirkt sofort), rechts die Liste. Sonst nur die Liste.
  function splitHtml(withPanel) {
    return withPanel ? `<div class="dsplit"><aside class="fpanel" id="fpanel" aria-label="${esc(t("filters"))}"></aside><div class="dmain" id="dmain"></div></div>` : `<div id="dmain"></div>`;
  }

  // ---------- Reiter "Suchen" ----------
  function searchList() {
    return sortBy(st.data.cars.filter(c => matchSF(c, st.sf, { q: st.q })), st.sort2);
  }
  // Ganze Seite neu (Filter-Leiste links behält ihre Scroll-Position)
  function renderSearch() {
    const view = document.getElementById("view");
    const old = document.getElementById("fpanel"), py = old ? old.scrollTop : 0;
    const panel = hasPanel();
    view.innerHTML = splitHtml(panel);
    drawSearchMain(view, panel);
    if (panel) {
      const p = view.querySelector("#fpanel");
      filterForm(p, SEARCH_CTX, { live: true, onChange: () => { st.listN = 40; drawSearchMain(view, true); } });
      p.scrollTop = py;
    }
  }
  function drawSearchMain(view, panel) {
    const main = view.querySelector("#dmain");
    const f = st.sf;
    const cars = searchList();
    const chips = sfChips(f);
    main.innerHTML = `<header class="top flow"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="searchbar"><input class="input" id="q" type="search" placeholder="${esc(t("search2"))}" value="${esc(st.q)}"></div>
        ${quickHtml("price", f.priceMax)}${quickHtml("dist", f.dist, f.distFree)}
        ${chips.length ? `<div class="fchips">${chips.map(([k, l]) => `<button class="fchip" data-clear="${k}">${esc(l)} <b>×</b></button>`).join("")}
          ${chips.length > 1 ? `<button class="fchip clear" data-clear="*">${esc(t("clear_all"))}</button>` : ""}</div>` : ""}
      </header>
      ${toolbarHtml(cars.length, st.sort2, !panel)}
      <main class="content">${S.mode === "demo" ? `<div class="demo-banner">${esc(t("demo_mode"))} · ${esc(me().name)}</div>` : ""}
        <div id="list">${listHtml(cars, "no_cars")}</div></main>`;
    const q = main.querySelector("#q");
    let qt = null;
    q.oninput = () => {
      st.q = q.value; st.listN = 40; const l = searchList(); main.querySelector("#list").innerHTML = listHtml(l, "no_cars"); main.querySelector(".tb-n").textContent = t("cars_count", { n: l.length });
      const p = view.querySelector("#fpanel");   // Zahlen in der Filter-Leiste nach dem Tippen nachziehen
      if (p && p._redraw) { clearTimeout(qt); qt = setTimeout(p._redraw, 300); }
    };
    bindQuick(main, (k) => st.sf[k], (k, v) => { if (k === "price") st.sf.priceMax = v; else if (k === "dist") st.sf.dist = v; else st.sf[k] = v; saveSF(); }, renderSearch);
    main.querySelectorAll("[data-clear]").forEach(b => b.onclick = () => { st.sf = clearSF(st.sf, b.dataset.clear); saveSF(); st.listN = 40; renderSearch(); });
    const fb = main.querySelector("#tb-filter"); if (fb) fb.onclick = () => openFilters2(renderSearch);
    main.querySelector("#tb-sort").onclick = () => openSort(st.sort2, (k) => { st.sort2 = k; localStorage.setItem("g2-sort3", k); st.listN = 40; drawSearchMain(view, panel); window.scrollTo(0, 0); });
    bindList(main, () => drawSearchMain(view, panel));
  }

  // ---------- Reiter "Sterne" ----------
  const STAR_CRIT = ["rec", "tuv", "labels", "km", "price", "cheap", "photos", "text"];
  function starList() {
    const f = st.sf;
    // Sterne: eigene Preis-/Umkreis-Schnellwahl; aus der Suche gelten nur Marke, Motor, Modell, Karosserie, Getriebe
    const base = normSF({ makes: f.makes, engines: f.engines, models: f.models, bodies: f.bodies, trans: f.trans, recOnly: true });
    return sortBy(st.data.cars.filter(c => c.star && matchSF(c, base, { priceMax: st.starQ.price, dist: st.starQ.dist === 0 ? (st.starQ.free || 0) : st.starQ.dist })), st.starSort);
  }
  function renderStars() {
    const view = document.getElementById("view");
    const cars = starList();
    const own = st.sf.makes.length || st.sf.engines.length || st.sf.models.length || st.sf.bodies.length || st.sf.trans !== "any";
    view.innerHTML = `<header class="top flow"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="stars-head"><h2>⭐ ${esc(t("stars_title"))}</h2><p>${esc(t("stars_sub"))}</p>
          <details class="stars-why"><summary>${esc(t("stars_what"))}</summary><ul>${STAR_CRIT.map(k => `<li>✓ ${esc(t("starc_" + k))}</li>`).join("")}</ul></details>
          ${own ? `<div class="stars-own">${esc(t("stars_own"))} <button class="linkbtn" id="st-edit">${esc(t("change"))}</button></div>` : ""}</div>
        ${quickHtml("price", st.starQ.price)}${quickHtml("dist", st.starQ.dist, st.starQ.free)}
      </header>
      ${toolbarHtml(cars.length, st.starSort, false)}
      <main class="content">
        ${showPushHint() ? `<div class="push-hint"><div class="ph-ic">🔔</div><div class="ph-tx"><b>${esc(t("push_hint_t"))}</b><span>${esc(t("push_hint_x"))}</span></div>
          <button class="btn btn-sm btn-primary" id="ph-go">${esc(t("push_setup"))}</button><button class="ph-x" id="ph-x" aria-label="${esc(t("close"))}">×</button></div>` : ""}
        <div id="list">${listHtml(cars, "stars_empty")}</div></main>`;
    bindQuick(view, (k) => k === "distFree" ? st.starQ.free : st.starQ[k], (k, v) => {
      if (k === "distFree") st.starQ.free = v; else st.starQ[k] = v;
      localStorage.setItem("g2-starq", JSON.stringify(st.starQ));
    }, renderStars);
    view.querySelector("#tb-sort").onclick = () => openSort(st.starSort, (k) => { st.starSort = k; localStorage.setItem("g2-starsort", k); renderStars(); });
    const se = view.querySelector("#st-edit"); if (se) se.onclick = () => openFilters2(renderStars);
    const phg = view.querySelector("#ph-go"); if (phg) phg.onclick = () => openPush();
    const phx = view.querySelector("#ph-x"); if (phx) phx.onclick = () => { savePrefs({ push_hint: 1 }, true); renderStars(); };
    bindList(view, renderStars);
  }

  // ---------- Reiter "Gemerkt" ----------
  function savedSegs() {
    const segs = [["mine", t("saved_mine")], ["family", t("saved_family")]];
    if (st.data.cars.some(c => c.potential)) segs.push(["potential", "💡 " + t("tab_potential")]);
    if ((st.data.special || []).length) segs.push(["special", "✨ " + t("saved_special")]);
    if (isAdv()) segs.push(["playlists", "📂 " + t("tab_playlists")]);
    return segs;
  }
  function savedCars(seg) {
    const cars = st.data.cars.filter(c => !(c.dup_of && st.idx.car[c.dup_of]));
    if (seg === "mine") { const f = favMap(); return cars.filter(c => f[c.id]).sort((a, b) => f[b.id] - f[a.id]); }
    if (seg === "family") {
      return cars.filter(c => !c.potential && (othersFav(c.id).length || isFav(c.id) || Object.values(st.idx.ratings[c.id] || {}).some(r => r.rating >= 4)))
        .sort((a, b) => (a.archived || isGone(a) ? 1 : 0) - (b.archived || isGone(b) ? 1 : 0) || (b.first_seen || "").localeCompare(a.first_seen || ""));
    }
    if (seg === "potential") return cars.filter(c => c.potential).sort((a, b) => (b.first_seen || "").localeCompare(a.first_seen || ""));
    if (seg === "special") {   // Reihenfolge = Rang aus der Prüfung; verkaufte/gelöschte ans Ende
      return (st.data.special || []).slice().sort((a, b) => a.rank - b.rank).map(s => st.idx.car[s.car_id]).filter(Boolean)
        .sort((a, b) => (isGone(a) ? 1 : 0) - (isGone(b) ? 1 : 0));
    }
    return [];
  }
  // Kurzes KI-Urteil + offene Sache (Spezial), in der eigenen Sprache
  function spText(s, k) { return (st.lang === "ar" && s[k + "_ar"]) || s[k] || ""; }
  function spBoxHtml(c, full) {
    const s = st.idx.special[c.id];
    if (!s) return "";
    const v = spText(s, "verdict"), td = spText(s, "todo");
    const none = /^(nichts|لا شيء|لم يُذكر)/i.test(td);   // "Nichts offen/genannt" → grün, ohne "Offen:"
    return `<div class="sp-box${full ? " full" : ""}">${full ? `<div class="sp-h">🤖 ${esc(t("sp_ai_head", { d: fmtDate(s.checked_at, true) }))}</div>` : ""}
      <div class="sp-v">${full ? "" : "🤖 "}${esc(v)}</div>${td ? `<div class="sp-t${none ? " ok" : ""}">${none ? "✅ " + esc(td) : "🔧 " + esc(t("sp_todo")) + ": " + esc(td)}</div>` : ""}</div>`;
  }
  // ---------- Gemerkt → Spezial: eigene Filter (st.spf) und Sortierung (st.spSort, Standard = Claudes Rang) ----------
  function spList() {
    const cars = savedCars("special").filter(c => matchSF(c, st.spf, { loose: true }));
    return sortBy(cars, st.spSort).sort((a, b) => (isGone(a) ? 1 : 0) - (isGone(b) ? 1 : 0));   // verkaufte ans Ende
  }
  function spCardHtml(c) {
    const s = st.idx.special[c.id];
    return cardHtml(c).replace('<div class="raters">', s && s.rank ? `<div class="rank" title="${esc(t("sp_rank", { n: s.rank }))}" aria-label="${esc(t("sp_rank", { n: s.rank }))}">${esc(s.rank)}</div><div class="raters">` : '<div class="raters">')
      .replace(/<\/article>$/, spBoxHtml(c) + "</article>");
  }
  function renderSpecial() {
    const view = document.getElementById("view");
    const old = document.getElementById("fpanel"), py = old ? old.scrollTop : 0;
    const panel = hasPanel();
    view.innerHTML = splitHtml(panel);
    drawSpecialMain(view, panel);
    if (panel) {
      const p = view.querySelector("#fpanel");
      filterForm(p, SPECIAL_CTX, { live: true, onChange: () => drawSpecialMain(view, true) });
      p.scrollTop = py;
    }
  }
  function drawSpecialMain(view, panel) {
    const main = view.querySelector("#dmain");
    const cars = spList();
    const chips = spChips(st.spf);
    main.innerHTML = `<header class="top flow"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="pl-head"><h2>♥ ${esc(t("tab_saved"))}</h2><p>${esc(t("saved_hint_special"))}</p></div>
        ${savedSegHtml()}
        ${chips.length ? `<div class="fchips">${chips.map(([k, l]) => `<button class="fchip" data-clear="${k}">${esc(l)} <b>×</b></button>`).join("")}
          ${chips.length > 1 ? `<button class="fchip clear" data-clear="*">${esc(t("clear_all"))}</button>` : ""}</div>` : ""}</header>
      ${toolbarHtml(cars.length, st.spSort, !panel, chips.length)}
      <main class="content"><div class="sp-intro">${esc(t("sp_intro"))}</div>
        <div id="list">${cars.length ? cars.map(spCardHtml).join("") : `<div class="empty-state">${esc(t("sp_none"))}${chips.length ? `<br><button class="btn btn-sm" id="sp-reset" style="margin-top:12px">${esc(t("clear_all"))}</button>` : ""}</div>`}</div></main>`;
    bindSavedSeg(main);
    const reset = (k) => { SPECIAL_CTX.set(spClear(st.spf, k)); renderSpecial(); };
    main.querySelectorAll("[data-clear]").forEach(b => b.onclick = () => reset(b.dataset.clear));
    const rb = main.querySelector("#sp-reset"); if (rb) rb.onclick = () => reset("*");
    const fb = main.querySelector("#tb-filter"); if (fb) fb.onclick = () => openFilters2(renderSpecial, SPECIAL_CTX);
    main.querySelector("#tb-sort").onclick = () => openSort(st.spSort, (k) => { st.spSort = k; localStorage.setItem("g2-spsort", k); drawSpecialMain(view, panel); window.scrollTo(0, 0); }, SP_SORTS);
    bindList(main, () => drawSpecialMain(view, panel));
  }
  function renderSaved() {
    const segs = savedSegs();
    if (!segs.some(s => s[0] === st.savedSeg)) st.savedSeg = "mine";
    if (st.savedSeg === "playlists") return renderPlaylists(true);
    if (st.savedSeg === "special") return renderSpecial();
    const view = document.getElementById("view");
    const cars = savedCars(st.savedSeg);
    const nameOf = (uid) => (S.members.find(m => m.user_id === uid) || {}).name || "";
    const who = (c) => {
      const p = othersFav(c.id).map(m => m.name);
      const r = Object.entries(st.idx.ratings[c.id] || {}).filter(([u, x]) => x.rating >= 4 && u !== me().user_id).map(([u]) => nameOf(u));
      const all = [...new Set(p.concat(r))].filter(Boolean);
      return all.length ? `<div class="pot-by">♥ ${esc(all.join(", "))}</div>` : "";
    };
    view.innerHTML = `<header class="top flow"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="pl-head"><h2>♥ ${esc(t("tab_saved"))}</h2><p>${esc(t("saved_hint_" + st.savedSeg))}</p></div>
        ${savedSegHtml()}</header>
      <main class="content"><div id="list">${cars.length ? cars.map(c => cardHtml(c).replace('<div class="tags">', who(c) + '<div class="tags">')).join("")
        : `<div class="empty-state">${esc(t("saved_empty_" + st.savedSeg))}</div>`}</div></main>`;
    bindSavedSeg(view);
    bindList(view, renderSaved);
  }
  function savedSegHtml() {
    return `<div class="seg savedseg">${savedSegs().map(([k, l]) => `<button data-sg="${k}" class="${st.savedSeg === k ? "on" : ""}">${esc(l)} <span class="cnt">${k === "playlists" ? st.data.labels.length : savedCars(k).length}</span></button>`).join("")}</div>`;
  }
  function bindSavedSeg(view) {
    view.querySelectorAll("[data-sg]").forEach(b => b.onclick = () => { st.savedSeg = b.dataset.sg; st.pl = null; localStorage.setItem("g2-savedseg", st.savedSeg); renderSaved(); window.scrollTo(0, 0); });
  }

  // ---------- Filter-Fenster 2.0: Häkchen-Listen, Anzahl an jeder Option, unten "123 Autos anzeigen" ----------
  // ctx = SEARCH_CTX (Reiter Suchen) oder SPECIAL_CTX (Gemerkt → Spezial)
  function openFilters2(after, ctx) {
    ctx = ctx || SEARCH_CTX;
    sheet("", (el, close) => filterForm(el, ctx, { onApply: () => { st.listN = 40; close(); (after || render)(); window.scrollTo(0, 0); } }));
  }
  // opt.live (Desktop-Leiste): jede Änderung gilt sofort → opt.onChange(); sonst Entwurf + "123 Autos anzeigen" → opt.onApply()
  function filterForm(el, ctx, opt) {
    const live = !!opt.live, sp = !!ctx.sp;
    const f = normSF(JSON.parse(JSON.stringify(ctx.get())));
    const cars = () => ctx.cars();
    const count = () => cars().filter(c => ctx.match(c, f)).length;
    const countBy = (key, fn, extra) => {
      const ff = Object.assign({}, f, { [key]: Array.isArray(f[key]) ? [] : SF_DEFAULT[key] }, extra || {}), n = {};
      cars().forEach(c => { if (ctx.match(c, ff)) { const k = fn(c); n[k] = (n[k] || 0) + 1; } });
      return n;
    };
    const check = (key, v, label, sub, n, col) => {
      const on = f[key].includes(v);
      return `<button class="ck${on ? " on" : ""}${!n && !on ? " zero" : ""}" data-ck="${key}" data-v="${esc(v)}" aria-pressed="${on}">
        <i class="box">${on ? "✓" : ""}</i>${col ? `<i class="dot" style="background:${col}"></i>` : ""}<span class="ckl">${esc(label)}${sub ? `<small><bdi dir="ltr">${esc(sub)}</bdi></small>` : ""}</span><span class="cnt">${n || 0}</span></button>`;
    };
    const allBtn = (key) => `<button class="ck all${f[key].length ? "" : " on"}" data-all="${key}"><i class="box">${f[key].length ? "" : "✓"}</i><span class="ckl">${esc(t("sf_any"))}</span></button>`;
    const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${esc(v)}" class="${String(f[key]) === String(v) ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`;
    const num = (key, ph) => `<input class="input num-in" inputmode="numeric" data-num="${key}" value="${f[key] || ""}" placeholder="${esc(ph)}">`;
    const sw = (key, label, hint) => `<div class="toggle-row"><span>${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ""}</span><button class="switch${f[key] ? " on" : ""}" data-sw="${key}"></button></div>`;
    {
      const draw = () => {
        const nMk = countBy("makes", makeOf), nEng = countBy("engines", engKey), nMod = countBy("models", modelOf), nBody = countBy("bodies", bodyClass);
        const mks = f.makes.length ? f.makes : MAKES.filter(m => nMk[m]);
        const engBlock = (mk) => {
          // Spezial: nur Motoren, die in der Auswahl vorkommen (keine leeren Kästchen)
          const keys = engOfMake(mk, f.recOnly ? true : null).filter(k => nEng[k] || f.engines.includes(k) || (!sp && engRec(k)));
          if (!keys.length) return "";
          return `${mks.length > 1 ? `<div class="fsub">${esc(makeName(mk))}</div>` : ""}<div class="cks">${keys.map(k => check("engines", k, engName(k), engSub(k) + (engRec(k) ? "" : " · " + t("not_rec")), nEng[k], engColor(k))).join("")}</div>`;
        };
        const models = Object.keys(MODEL_INFO).filter(m => (nMod[m] || f.models.includes(m)) && (!f.makes.length || f.makes.includes(MODEL_INFO[m].fam)));
        const n = count();
        el.innerHTML = `${live ? `<div class="fp-head"><h2>${esc(t("filters"))}</h2><button class="linkbtn" id="fr">${esc(t("reset"))}</button></div>
            <div class="fp-n num">${esc(t("cars_count", { n }))}</div>`
          : `<div class="grab"></div><h2>${esc(t("filters"))}</h2><p class="sheet-hint">${esc(t("sf_hint"))}</p>`}
          <div class="fsec"><div class="fl">${esc(t("f_make"))}</div><div class="cks">${allBtn("makes")}${MAKES.filter(m => nMk[m] || f.makes.includes(m)).map(m => check("makes", m, makeName(m), "", nMk[m])).join("")}</div></div>
          <div class="fsec" id="fs-engines"><div class="fl">${esc(t("f_engine"))}</div>
            ${sw("recOnly", t("sf_rec_only"), t("sf_rec_only_x"))}
            <div class="cks">${allBtn("engines")}</div>${mks.map(engBlock).join("")}</div>
          ${models.length ? `<div class="fsec"><div class="fl">${esc(t("f_model"))}</div><div class="cks">${allBtn("models")}${models.map(m => check("models", m, modelName(m), (MODEL_INFO[m] || {}).years || "", nMod[m])).join("")}</div></div>` : ""}
          <div class="fsec"><div class="fl">${esc(t("f_price"))}</div><div class="two">${num("priceMin", t("from") + " €")}${num("priceMax", t("to") + " € (" + t("sf_any") + ")")}</div></div>
          <div class="fsec"><div class="fl">${esc(t("f_radius"))}</div>${seg("dist", DIST_BANDS.map(v => [v, v ? v + " km" : t("qb_free")]))}
            ${f.dist === 0 ? `<div style="margin-top:8px">${num("distFree", t("sf_dist_free"))}</div>` : ""}</div>
          <div class="fsec"><div class="fl">${esc(t("f_km"))}</div>${seg("kmMax", [[0, t("sf_any")], [150000, "150 Tkm"], [200000, "200 Tkm"], [250000, "250 Tkm"], [300000, "300 Tkm"]])}</div>
          <div class="fsec"><div class="fl">${esc(t("f_year"))}</div><div class="two">${num("yearMin", t("from"))}${num("yearMax", t("to"))}</div></div>
          <div class="fsec"><div class="fl">${esc(t("tuv"))}</div>${seg("tuv", [["any", t("tuv_any")], ["valid", t("sf_tuv_valid")], ["12", t("sf_tuv_12")], ["fresh", t("sf_tuv_fresh")]])}</div>
          <div class="fsec"><div class="fl">${esc(t("f_trans"))}</div>${seg("trans", [["any", t("sf_any")], ["manuell", t("manual")], ["automatik", t("automatic")]])}</div>
          <div class="fsec"><div class="fl">${esc(t("f_body"))}</div><div class="cks">${allBtn("bodies")}${["limo", "touring", "coupe", "cabrio", "compact"].filter(b => nBody[b] || f.bodies.includes(b)).map(b => check("bodies", b, t("body_" + b), "", nBody[b])).join("")}</div></div>
          <div class="fsec"><div class="fl">${esc(t("f_fuel"))}</div>${seg("fuel", [["any", t("sf_any")], ["benzin", t("sf_fuel_benzin")], ["diesel", t("sf_fuel_diesel")]])}</div>
          <div class="fsec"><div class="fl">${esc(t("sf_state"))}</div>
            ${sw("clean", t("sf_clean"), t("sf_clean_x"))}${sp ? "" : sw("severe", t("show_severe"))}${canWrite() && !sp ? sw("showNo", t("show_no")) : ""}</div>
          <div class="fsec"><div class="fl">${esc(t("f_seller"))}</div>${seg("seller", [["all", t("all")], ["privat", t("seller_privat")], ["haendler", t("seller_haendler")]])}</div>
          <div class="fsec"><div class="fl">${esc(t("source"))}</div>${seg("source", [["all", t("all")], ["kleinanzeigen", "Kleinanz."], ["mobile.de", "mobile"], ["autoscout24", "Scout24"]])}</div>
          ${live ? "" : `<div class="d-actions sticky"><button class="btn" id="fr">${esc(t("reset"))}</button><button class="btn btn-primary" id="fa">${esc(t("show_n", { n }))}</button></div>`}`;
        // live: sofort übernehmen und die Liste daneben neu zeichnen; die Leiste selbst behält ihre Scroll-Position
        const redraw = () => { if (live) { ctx.set(f); opt.onChange(); } const y = el.scrollTop; draw(); el.scrollTop = y; };
        el.querySelectorAll("[data-ck]").forEach(b => b.onclick = () => {
          const k = b.dataset.ck, v = b.dataset.v;
          f[k] = f[k].includes(v) ? f[k].filter(x => x !== v) : f[k].concat([v]);
          if (k === "makes") f.engines = f.engines.filter(e => !f.makes.length || f.makes.includes((ENGINES[e] || {}).mk));
          redraw();
        });
        el.querySelectorAll("[data-all]").forEach(b => b.onclick = () => { f[b.dataset.all] = []; redraw(); });
        el.querySelectorAll("[data-k]").forEach(s => s.querySelectorAll("button").forEach(b => b.onclick = () => {
          const k = s.dataset.k; f[k] = ["dist", "kmMax"].includes(k) ? Number(b.dataset.v) : b.dataset.v; redraw();
        }));
        el.querySelectorAll("[data-sw]").forEach(b => b.onclick = () => {
          f[b.dataset.sw] = !f[b.dataset.sw];
          if (b.dataset.sw === "recOnly" && f.recOnly) f.engines = f.engines.filter(engRec);
          redraw();
        });
        el.querySelectorAll("[data-num]").forEach(i => i.onchange = () => { f[i.dataset.num] = parseInt(String(i.value).replace(/\D/g, ""), 10) || 0; redraw(); });
        el.querySelector("#fr").onclick = () => { Object.assign(f, ctx.reset(f)); redraw(); };
        const fa = el.querySelector("#fa"); if (fa) fa.onclick = () => { ctx.set(f); opt.onApply(); };
      };
      // Desktop-Leiste: nach Änderungen außerhalb (Suchtext, Chips) die Zahlen neu berechnen
      el._redraw = () => { Object.assign(f, normSF(JSON.parse(JSON.stringify(ctx.get())))); const y = el.scrollTop; draw(); el.scrollTop = y; };
      draw();
    }
  }

  // ---------- Willkommens-Assistent (2.0): Suche in 1 Minute einrichten – einmal pro Person, wiederholbar ----------
  const WIZ_VERSION = 2;
  function maybeWizard() {
    const seen = Math.max(Number(st.prefs.tour) || 0, Number(localStorage.getItem("g2-tour-" + me().user_id)) || 0);
    if (seen < WIZ_VERSION) wizard();
  }
  function wizard() {
    const f = normSF(JSON.parse(JSON.stringify(st.sf)));
    if (!f.makes.length) f.makes = ["bmw"];
    let step = 0;
    const finish = (skip) => {
      document.getElementById("wiz")?.remove();
      localStorage.setItem("g2-tour-" + me().user_id, String(WIZ_VERSION));
      savePrefs({ tour: WIZ_VERSION }, true);
      if (!skip) { st.sf = normSF(f); saveSF(); st.starQ.price = f.priceMax; st.starQ.dist = f.dist; localStorage.setItem("g2-starq", JSON.stringify(st.starQ)); }
      st.tab = "stars"; localStorage.setItem("g2-tab2", "stars"); render(); window.scrollTo(0, 0);
      if (!skip) toast(t("wiz_saved"));
    };
    const box = document.createElement("div");
    box.id = "wiz"; box.className = "wiz";
    document.body.appendChild(box);
    const engChoices = () => f.makes.flatMap(mk => {
      const keys = engOfMake(mk, true);
      if (mk !== "bmw") return keys.map(k => [k, [k]]);
      return [["M43", ["M43"]], ["M54B22", ["M54B22"]], ["M54B25", ["M54B25"]], ["M54B30", ["M54B30"]], ["M52TU", ["M52TU"]], ["M57", M57_VARIANTS], ["M47", ["M47"]]];
    });
    const engOn = (keys) => !f.engines.length || keys.every(k => f.engines.includes(k));
    const steps = [
      () => `<div class="wz-hero">🚗</div><h2>${esc(t("wiz_t0", { name: me().name }))}</h2><p>${esc(t("wiz_x0"))}</p>
        <div class="lang-switch wz-lang"><button data-wl="de" class="${st.lang === "de" ? "on" : ""}">Deutsch</button><button data-wl="ar" class="${st.lang === "ar" ? "on" : ""}">العربية</button></div>`,
      () => `<h2>${esc(t("wiz_t1"))}</h2><p>${esc(t("wiz_x1"))}</p><div class="wz-grid">${MAKES.map(m => `<button class="wz-card${f.makes.includes(m) ? " on" : ""}" data-mk="${m}"><b>${esc(makeName(m))}</b><small>${esc(t("mkx_" + m))}</small></button>`).join("")}</div>`,
      () => `<h2>${esc(t("wiz_t2"))}</h2><p>${esc(t("wiz_x2"))}</p><div class="wz-list">${engChoices().map(([k, keys]) => `<button class="wz-row${engOn(keys) ? " on" : ""}" data-eng="${esc(keys.join(","))}">
          <i class="box">${engOn(keys) ? "✓" : ""}</i><span><b>${esc(k === "M57" ? t("wiz_m57") : engName(k))}</b><small>${esc(t("engx_" + k) !== "engx_" + k ? t("engx_" + k) : engSub(k))}</small></span></button>`).join("")}</div>
        <div class="toggle-row"><span>${esc(t("sf_rec_only"))}<small>${esc(t("wiz_rec_x"))}</small></span><button class="switch${f.recOnly ? " on" : ""}" id="wz-rec"></button></div>`,
      () => `<h2>${esc(t("wiz_t3"))}</h2><p>${esc(t("wiz_x3"))}</p><div class="wz-list">${PRICE_BANDS.map(v => `<button class="wz-row big${f.priceMax === v ? " on" : ""}" data-price="${v}"><i class="box">${f.priceMax === v ? "●" : ""}</i><span><b>${esc(v ? t("qb_price_long", { n: fmtNum(v) }) : t("wiz_price_all"))}</b></span></button>`).join("")}</div>`,
      () => `<h2>${esc(t("wiz_t4"))}</h2><p>${esc(t("wiz_x4"))}</p><div class="wz-list">${DIST_BANDS.filter(Boolean).concat([0]).map(v => `<button class="wz-row big${f.dist === v ? " on" : ""}" data-dist="${v}"><i class="box">${f.dist === v ? "●" : ""}</i><span><b>${esc(v ? t("wiz_dist", { n: v }) : t("wiz_dist_all"))}</b></span></button>`).join("")}</div>`,
      () => `<h2>${esc(t("wiz_t5"))}</h2><p>${esc(t("wiz_x5"))}</p>
        <div class="fl">${esc(t("f_body"))}</div><div class="wz-grid">${["limo", "touring", "coupe", "cabrio"].map(b => `<button class="wz-card${!f.bodies.length || f.bodies.includes(b) ? " on" : ""}" data-body="${b}"><b>${esc(t("body_" + b))}</b></button>`).join("")}</div>
        <div class="fl" style="margin-top:14px">${esc(t("f_trans"))}</div><div class="seg" id="wz-trans">${[["any", t("sf_any")], ["manuell", t("manual")], ["automatik", t("automatic")]].map(([v, l]) => `<button data-v="${v}" class="${f.trans === v ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`,
      () => `<div class="wz-hero">✅</div><h2>${esc(t("wiz_t6"))}</h2><div class="wz-how">
          <div><b>⭐ ${esc(t("tab_stars"))}</b><span>${esc(t("wiz_how_stars"))}</span></div>
          <div><b>🔍 ${esc(t("tab_search"))}</b><span>${esc(t("wiz_how_search"))}</span></div>
          <div><b>♥ ${esc(t("tab_saved"))}</b><span>${esc(t("wiz_how_saved"))}</span></div>
          <div><b>🔔 ${esc(t("tab_feed"))}</b><span>${esc(t("wiz_how_feed"))}</span></div></div>`,
    ];
    const draw = () => {
      const last = step === steps.length - 1;
      box.innerHTML = `<div class="wz-card-main"><div class="wz-top"><span class="wz-steps">${steps.map((_, i) => `<i class="${i <= step ? "on" : ""}"></i>`).join("")}</span>
          ${last ? "" : `<button class="linkbtn" id="wz-skip">${esc(t("wiz_skip"))}</button>`}</div>
        <div class="wz-body">${steps[step]()}</div>
        <div class="wz-nav">${step ? `<button class="btn" id="wz-back">${st.lang === "ar" ? "›" : "‹"} ${esc(t("back"))}</button>` : "<span></span>"}
          <button class="btn btn-primary" id="wz-next">${esc(step === 0 ? t("wiz_start") : last ? t("wiz_done") : t("next"))}</button></div></div>`;
      box.querySelector("#wz-next").onclick = () => { if (last) finish(false); else { step++; draw(); box.scrollTop = 0; } };
      const bk = box.querySelector("#wz-back"); if (bk) bk.onclick = () => { step--; draw(); };
      const sk = box.querySelector("#wz-skip"); if (sk) sk.onclick = () => finish(true);
      box.querySelectorAll("[data-mk]").forEach(b => b.onclick = () => {
        const m = b.dataset.mk; f.makes = f.makes.includes(m) ? f.makes.filter(x => x !== m) : f.makes.concat([m]);
        f.engines = f.engines.filter(e => f.makes.includes((ENGINES[e] || {}).mk)); draw();
      });
      box.querySelectorAll("[data-eng]").forEach(b => b.onclick = () => {
        const keys = b.dataset.eng.split(",");
        if (!f.engines.length) f.engines = engChoices().flatMap(([, ks]) => ks);
        f.engines = engOn(keys) ? f.engines.filter(k => !keys.includes(k)) : f.engines.concat(keys);
        if (engChoices().every(([, ks]) => engOn(ks))) f.engines = [];   // alle an = keine Einschränkung
        draw();
      });
      const wr = box.querySelector("#wz-rec"); if (wr) wr.onclick = () => { f.recOnly = !f.recOnly; draw(); };
      box.querySelectorAll("[data-price]").forEach(b => b.onclick = () => { f.priceMax = Number(b.dataset.price); draw(); });
      box.querySelectorAll("[data-dist]").forEach(b => b.onclick = () => { f.dist = Number(b.dataset.dist); if (!f.dist) f.distFree = 0; draw(); });
      box.querySelectorAll("[data-body]").forEach(b => b.onclick = () => {
        const all = ["limo", "touring", "coupe", "cabrio"], v = b.dataset.body;
        let cur = f.bodies.length ? f.bodies.slice() : all.slice();
        cur = cur.includes(v) ? cur.filter(x => x !== v) : cur.concat([v]);
        f.bodies = cur.length === all.length || !cur.length ? [] : cur; draw();
      });
      box.querySelectorAll("#wz-trans button").forEach(b => b.onclick = () => { f.trans = b.dataset.v; draw(); });
      box.querySelectorAll("[data-wl]").forEach(b => b.onclick = () => {
        st.lang = b.dataset.wl; localStorage.setItem("g2-lang", st.lang); S.updateMe({ lang: st.lang }).catch(() => { });
        render(); draw();
      });
    };
    draw();
  }

  // ---------- Detail-Zusätze: Stern-Checkliste, Label-Belege, Übersetzen ----------
  function starBoxHtml(c) {
    if (!Array.isArray(c.star_fail)) return "";
    const fails = c.star_fail;
    return `<section class="box starbox${c.star && !isGone(c) ? " is-star" : ""}"><h3>${c.star && !isGone(c) ? "⭐ " + esc(t("star_yes")) : esc(t("star_no"))}</h3>
      <ul class="starcrit">${STAR_CRIT.map(k => `<li class="${fails.includes(k) ? "x" : "ok"}">${fails.includes(k) ? "✗" : "✓"} ${esc(t("starc_" + k))}</li>`).join("")}</ul></section>`;
  }
  function showLabelSrc(c, key) {
    const x = (st.detail && st.detail.extra) || {};
    const src = (x.label_src || {})[key];
    const lab = (c.auto_labels || []).find(l => l.key === key);
    sheet(`<h2>${esc(lab ? autoLabelText(lab) : key)}</h2><p class="sheet-hint">${esc(t(src ? "lbl_src_hint" : "lbl_src_none"))}</p>
      ${src ? `<blockquote class="lsrc">${highlight(src)}</blockquote>` : ""}<div class="d-actions"><button class="btn btn-block" id="lsx">${esc(t("close"))}</button></div>`,
      (el, close) => { el.querySelector("#lsx").onclick = close; });
  }
  async function translateDesc(text) {
    const to = st.lang === "ar" ? "ar" : "de", from = to === "ar" ? "de" : "auto";
    const parts = [], words = String(text || "").split(/(\n+)/);
    let cur = "";
    words.forEach(w => { if ((cur + w).length > 1400) { parts.push(cur); cur = ""; } cur += w; });
    if (cur) parts.push(cur);
    const out = [];
    for (const p of parts) out.push(p.trim() ? await translate(p, from, to) : p);
    return out.join("");
  }
  function waShare(c) {
    const app = location.origin + location.pathname + "?car=" + encodeURIComponent(c.id);
    const txt = `${carTitle(c)} · ${fmtPrice(c.price_eur)}\n${t("wa_app")}: ${app}${c.url ? "\n" + t("wa_listing") + ": " + c.url : ""}`;
    window.open("https://wa.me/?text=" + encodeURIComponent(txt), "_blank", "noopener");
  }

  // ---------------- Filter-Sheet ----------------
  function sheet(html, onMount) {
    $sheet.innerHTML = `<div class="sheet-bg"></div><div class="sheet"><div class="grab"></div>${html}</div>`;
    const close = () => { $sheet.innerHTML = ""; };
    $sheet.querySelector(".sheet-bg").onclick = close;
    if (onMount) onMount($sheet.querySelector(".sheet"), close);
    return close;
  }
  // ---------------- Detail ----------------
  const HL = [
    ["bad", /(rost(?!frei)\w*|durchgerostet|unfall(?!frei)\w*|defekt\w*|motorschaden|getriebeschaden|kopfdichtung|ölverlust|undicht\w*|kaputt|ausgefallen|abgemeldet|ohne t[üu]v|kein(en)? (gültigen )?t[üu]v|bastler|\bleuchtet|fehlermeldung|beschädigt|delle\w*|kratzer|geräusch\w*|klacker\w*|klapper\w*|rassel\w*|quietsch\w*|ruckel\w*|\bmängel|ölverbrauch|ölfeucht|auf wunsch|gegen aufpreis)/gi],
    ["good", /(scheckheft\w*|rechnung\w*|belege|unfallfrei|rostfrei|garage\w*|t[üu]v neu|hu neu|neu(e|er|es)? (kupplung|bremsen|reifen|wasserpumpe|batterie|steuerkette|zahnriemen)|erneuert|gewechselt|getauscht|1\. hand|erste hand|nichtraucher)/gi],
  ];
  function highlight(text) {
    let s = esc(text);
    HL.forEach(([cls, rx]) => { s = s.replace(rx, (m) => `<mark class="${cls}">${m}</mark>`); });
    s = s.replace(/<mark class="bad">(rost)(frei)<\/mark>/gi, '<mark class="good">$1$2</mark>');
    // Verneint ("Kein Rost", "nicht beschädigt", "ohne Unfall") ist gut, "nicht unfallfrei" ist schlecht
    s = s.replace(/\b(nicht)(\s+)<mark class="good">([^<]*)<\/mark>/gi, '$1$2<mark class="neg">$3</mark>');
    s = s.replace(/\b(kein\w*|ohne|nicht|nie)((?:\s+[^\s<]+){0,2}\s+)<mark class="bad">([^<]*)<\/mark>/gi, '$1$2<mark class="good">$3</mark>');
    s = s.replace(/<mark class="neg">/g, '<mark class="bad">');
    return s;
  }
  function eventText(e) {
    const k = "ev_" + e.kind;
    if (e.kind === "price") return `${t(k)}: ${fmtPrice(Number(e.old))} → ${fmtPrice(Number(e.new))}`;
    if (e.kind === "mileage") return `${t(k)}: ${fmtNum(Number(e.old))} → ${fmtNum(Number(e.new))} km`;
    if (e.kind === "hu") return `${t(k)}: ${e.old || "?"} → ${e.new || "?"}`;
    if (e.kind === "new" && e.new) return `${t(k)} · ${fmtPrice(Number(e.new))}`;
    return t(k);
  }
  function openDetail(id) {
    const c = st.idx.car[id];
    if (!c) return;
    st.detail = { id, extra: null, descOpen: false };
    history.pushState({ detail: id }, "");
    drawDetail();
    S.loadCarDetail(id).then(x => { if (st.detail && st.detail.id === id) { st.detail.extra = x; drawDetail(true); } }).catch(fail);
  }
  function closeDetail(fromPop) {
    const el = document.querySelector(".detail");
    if (el) el.remove();
    st.detail = null;
    if (!fromPop && history.state && history.state.detail) history.back();
    // Liste an derselben Stelle neu zeichnen (♥, Bewertung, "Nicht interessant" sollen sofort sichtbar sein)
    if (st.tab !== "more") { const y = window.scrollY; render(); window.scrollTo(0, y); }
  }
  // Tastatur (Desktop): Esc schließt Fenster bzw. Detail, ← → blättern die Fotos im Detail
  document.addEventListener("keydown", (e) => {
    if (document.querySelector(".lightbox") || e.defaultPrevented) return;   // Vollbild hat eigene Tasten
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
    if ($sheet.innerHTML) { if (e.key === "Escape") $sheet.innerHTML = ""; return; }
    if (!st.detail) return;
    if (e.key === "Escape") closeDetail();
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const d = document.querySelector(".detail");
      if (d && d._gal) { e.preventDefault(); d._gal((e.key === "ArrowRight") !== (st.lang === "ar") ? 1 : -1); }
    }
  });
  window.addEventListener("popstate", () => {
    if (lbSkipPop) { lbSkipPop = false; return; }
    if (document.querySelector(".lightbox")) { closeLightbox(true); return; }   // Zurück-Geste schließt erst das Vollbild
    if (st.detail) closeDetail(true);
  });

  // ---------------- Fotos im Vollbild (08.12.2026) ----------------
  // Wischen = nächstes Foto, zwei Finger / Doppeltipp = Zoom, nach unten wischen / ✕ / Zurück = schließen.
  let lbSkipPop = false;
  function closeLightbox(fromPop) {
    const lb = document.querySelector(".lightbox");
    if (!lb) return;
    const i = lb._idx ? lb._idx() : 0;
    lb.remove();
    document.body.classList.remove("lb-open");
    document.removeEventListener("keydown", lbKeys);
    if (!fromPop && history.state && history.state.lb) { lbSkipPop = true; history.back(); }
    const gal = document.querySelector("#gal");      // Galerie im Detail auf dasselbe Foto stellen
    if (gal && gal.children[i]) gal.children[i].scrollIntoView({ block: "nearest", inline: "start" });
  }
  function lbKeys(e) {
    const lb = document.querySelector(".lightbox");
    if (!lb) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") lb._go(e.key === "ArrowRight" ? 1 : -1);
  }
  function openLightbox(imgs, start) {
    if (!imgs.length) return;
    closeLightbox(true);
    const lb = document.createElement("div");
    lb.className = "lightbox";
    lb.setAttribute("role", "dialog");
    lb.innerHTML = `<div class="lb-track" dir="ltr">${imgs.map(u => `<div class="lb-slide"><img src="${esc(u)}" referrerpolicy="no-referrer" alt="" draggable="false"></div>`).join("")}</div>
      <button class="lb-close" aria-label="${esc(t("close"))}">✕</button>
      ${imgs.length > 1 ? `<div class="lb-count"><b>${start + 1}</b> / ${imgs.length}</div>
        <button class="lb-nav lb-prev" data-lbn="-1" aria-label="‹">‹</button><button class="lb-nav lb-next" data-lbn="1" aria-label="›">›</button>` : ""}
      <div class="lb-hint">${esc(t("lb_hint"))}</div>`;
    document.body.appendChild(lb);
    document.body.classList.add("lb-open");
    history.pushState({ detail: st.detail && st.detail.id, lb: 1 }, "");
    const track = lb.querySelector(".lb-track"), cnt = lb.querySelector(".lb-count b");
    const W = () => track.clientWidth || 1;
    const idx = () => Math.max(0, Math.min(imgs.length - 1, Math.round(track.scrollLeft / W())));
    lb._idx = idx;
    lb._go = (d) => { reset(); track.scrollTo({ left: (idx() + d) * W(), behavior: "smooth" }); };
    requestAnimationFrame(() => { track.scrollLeft = start * W(); });
    track.addEventListener("scroll", () => { if (cnt) cnt.textContent = idx() + 1; }, { passive: true });
    lb.querySelector(".lb-close").onclick = () => closeLightbox();
    lb.querySelectorAll("[data-lbn]").forEach(b => b.onclick = () => lb._go(Number(b.dataset.lbn)));   // Pfeile (nur mit Maus sichtbar)
    document.addEventListener("keydown", lbKeys);
    lb.addEventListener("gesturestart", (e) => e.preventDefault());   // iOS: nicht die ganze Seite zoomen
    // Zoom: Zustand gilt für das aktuelle Foto; beim Blättern zurücksetzen
    let z = { s: 1, x: 0, y: 0, img: null };
    const imgAt = () => track.children[idx()] && track.children[idx()].querySelector("img");
    const clampZ = () => {
      const mx = (z.s - 1) * W() / 2, my = (z.s - 1) * track.clientHeight / 2;
      z.x = Math.max(-mx, Math.min(mx, z.x)); z.y = Math.max(-my, Math.min(my, z.y));
    };
    const apply = () => {
      if (!z.img) return;
      clampZ();
      z.img.style.transform = z.s > 1.01 ? `translate(${z.x}px, ${z.y}px) scale(${z.s})` : "";
      track.classList.toggle("zoomed", z.s > 1.01);
    };
    function reset() { if (z.img) z.img.style.transform = ""; z = { s: 1, x: 0, y: 0, img: null }; track.classList.remove("zoomed"); }
    const zoomAt = (px, py, s) => {
      z.img = imgAt();
      const r = track.getBoundingClientRect();
      z.s = s; z.x = (r.left + r.width / 2 - px) * (s - 1); z.y = (r.top + r.height / 2 - py) * (s - 1);
      apply();
    };
    const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    let pinch = null, pan = null, swipe = null, lastTap = 0;
    track.addEventListener("touchstart", (e) => {
      const img = imgAt();
      if (z.img && z.img !== img) reset();
      z.img = img;
      if (e.touches.length === 2) {
        pinch = { d: dist(e.touches[0], e.touches[1]) || 1, s: z.s }; pan = null; swipe = null;
        e.preventDefault();
      } else if (e.touches.length === 1) {
        const p = e.touches[0];
        if (z.s > 1.01) pan = { x: p.clientX - z.x, y: p.clientY - z.y };
        else swipe = { x: p.clientX, y: p.clientY, t: Date.now() };
      }
    }, { passive: false });
    track.addEventListener("touchmove", (e) => {
      if (pinch && e.touches.length === 2) {
        z.s = Math.min(4, Math.max(1, pinch.s * dist(e.touches[0], e.touches[1]) / pinch.d));
        apply(); e.preventDefault();
      } else if (pan && e.touches.length === 1) {
        z.x = e.touches[0].clientX - pan.x; z.y = e.touches[0].clientY - pan.y;
        apply(); e.preventDefault();
      }
    }, { passive: false });
    track.addEventListener("touchend", (e) => {
      if (e.touches.length < 2) pinch = null;
      if (e.touches.length) return;
      pan = null;
      if (z.s <= 1.02 && z.img) reset();
      const p = e.changedTouches[0];
      if (swipe && p) {
        const dx = p.clientX - swipe.x, dy = p.clientY - swipe.y;
        if (dy > 110 && Math.abs(dx) < 70) { swipe = null; closeLightbox(); return; }   // nach unten wischen
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {                                     // Doppeltipp = Zoom an/aus
          const now = Date.now();
          if (now - lastTap < 320) { lastTap = 0; if (z.s > 1.01) reset(); else zoomAt(p.clientX, p.clientY, 2.5); }
          else lastTap = now;
        }
      }
      swipe = null;
    });
    track.addEventListener("dblclick", (e) => { if (z.s > 1.01) reset(); else zoomAt(e.clientX, e.clientY, 2.5); });
    setTimeout(() => { const h = lb.querySelector(".lb-hint"); if (h) h.classList.add("gone"); }, 3500);
  }

  // ---------------- Inserat im echten Browser öffnen (08.12.2026) ----------------
  // Als Home-Bildschirm-App öffnet iOS Links sonst in einem eingebetteten Browser-Fenster. Ab iOS 17 öffnet
  // "x-safari-https://…" direkt Safari. Überall sonst (Android, PC, Safari-Tab) bleibt es ein normaler neuer Tab.
  const IOS_APP = /iP(hone|ad|od)/.test(navigator.userAgent) && (navigator.standalone === true ||
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches));
  function openExternal(url) {
    if (!url) return;
    if (IOS_APP && /^https?:\/\//i.test(url)) window.location.href = "x-safari-" + url.replace(/^http:\/\//i, "https://");
    else window.open(url, "_blank", "noopener");
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a.ext");
    if (!a || !IOS_APP) return;
    e.preventDefault();
    openExternal(a.getAttribute("href"));
  });

  // Begründungen aus dem Suchlauf (deutsch) für die arabische Ansicht: feste Bausteine ersetzen, Technik-Kürzel bleiben
  const REC_AR = [["Schaden laut Beschreibung:", "عطل حسب الوصف:"], ["Bastler/Schaden laut Titel", "للتصليح/متضررة حسب العنوان"],
    ["Bastlerfahrzeug", "سيارة للتصليح"], ["Bastler/Export", "للتصليح/للتصدير"], ["Motorschaden", "عطل في المحرك"], ["Getriebeschaden", "عطل في ناقل الحركة"],
    ["Rost tragend", "صدأ في أجزاء حاملة"], ["Motor nicht erkennbar", "المحرك غير معروف"], ["– nicht empfohlen", "– غير موصى به"],
    ["Automatik", "أوتوماتيك"], ["Allrad", "دفع رباعي"], ["N-Motor", "محرك N"], ["Benziner", "بنزين"], ["Motor ", "المحرك "]];
  const recText = (r) => st.lang !== "ar" ? r : REC_AR.reduce((x, [de, ar]) => x.split(de).join(ar), String(r));
  // Einfache Bewertung (3 Knöpfe) für alle; die feine 5er-Skala nur in der erweiterten Ansicht.
  // 5/4 = 👍, 3/2 = 🤔, 1 = 👎 – gespeichert wird weiter die bekannte Stufe (4, 3 bzw. 1).
  const SIMPLE_RATE = [[4, "👍", "rs_4"], [3, "🤔", "rs_3"], [1, "👎", "rs_1"]];
  const simpleOf = (r) => r == null ? null : r >= 4 ? 4 : r >= 2 ? 3 : 1;
  function drawDetail(keepScroll) {
    const c = st.idx.car[st.detail.id];
    if (!c) return;
    let el = document.querySelector(".detail");
    const scroll = el && keepScroll ? el.scrollTop : 0;
    if (!el) { el = document.createElement("div"); el.className = "detail"; document.body.appendChild(el); }
    const x = st.detail.extra || {};
    const adv = isAdv();
    const desk = isDesk();
    const imgs = (x.images || c.images || (c.img ? [c.img] : [])).map(safeUrl).filter(Boolean);
    const url = safeUrl(c.url);
    const ph = c.price_history || [];
    const d = priceDelta(c);
    const conf = c.engine_confidence ? t("conf_" + c.engine_confidence) : "";
    const myR = myRating(c.id);
    const others = raters().filter(m => m.user_id !== me().user_id);
    const comments = st.idx.comments[c.id] || [];
    const evs = (st.idx.events[c.id] || []).slice().sort((a, b) => (b.at || "").localeCompare(a.at || ""));
    const myLabels = st.idx.carLabels[c.id] || [];
    const nameOf = (uid) => (S.members.find(m => m.user_id === uid) || {}).name || "?";
    const legacy = c.legacy || x.legacy;
    const fav = isFav(c.id), hid = isHidden(c.id);
    const favBy = othersFav(c.id).map(m => m.name);
    const recWhy = (x.rec_reasons || c.rec_reasons || (!c.listed ? (x.exclude_reasons || c.exclude_reasons) : null) || []);
    const lsrc = x.label_src || {};
    const sp = st.idx.special[c.id];
    // Spezial-Autos: arabische KI-Übersetzung liegt schon vor → auf Arabisch gleich anzeigen
    if (!st.detail.tr && sp && sp.desc_ar && st.lang === "ar") st.detail.tr = { on: true, busy: false, text: sp.desc_ar, ai: true };
    const tr = st.detail.tr;
    const rateBtns = adv ? [5, 4, 3, 2, 1].map(r => `<button class="rate-btn${myR === r ? " on" : ""}" data-rate="${r}" style="${myR === r ? "color:" + RATING_COLOR[r] : ""}"><i style="background:${RATING_COLOR[r]}"></i>${esc(t("r" + r))}</button>`).join("")
      : SIMPLE_RATE.map(([v, ic, k]) => { const on = simpleOf(myR) === v; return `<button class="rate-big${on ? " on" : ""}" data-rate="${v}" data-on="${on ? 1 : 0}" style="${on ? "border-color:" + RATING_COLOR[v] : ""}"><span>${ic}</span>${esc(t(k))}</button>`; }).join("");
    el.innerHTML = `
      <div class="d-bar"><button class="icon-btn" id="dback" aria-label="${esc(t("back"))}">${ICON.back}</button>
        <div class="t">${esc(carTitle(c))}</div>
        <button class="icon-btn d-heart${fav ? " on" : ""}" id="dfav" aria-label="${esc(t("fav_btn"))}" aria-pressed="${fav}">${fav ? "♥" : "♡"}</button>
        ${url ? `<a class="d-open ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t("open_listing"))} ${ICON.ext}</a>` : ""}</div>
      <div class="d-wrap"><div class="d-media">
      <div class="g-count"><div class="gallery" id="gal">${imgs.length ? imgs.map((u, i) => `<img src="${esc(u)}" referrerpolicy="no-referrer" ${i > 1 ? 'loading="lazy"' : ""} alt="">`).join("") : `<div class="noimg">—</div>`}</div>
        ${imgs.length > 1 ? `<span id="gc" dir="ltr">1 / ${imgs.length}</span>` : ""}
        ${desk && imgs.length > 1 ? `<button class="g-nav prev" data-gnav="-1" aria-label="‹">‹</button><button class="g-nav next" data-gnav="1" aria-label="›">›</button>` : ""}</div>
      ${desk && imgs.length > 1 ? `<div class="g-thumbs" id="gth">${imgs.map((u, i) => `<button data-gi="${i}" class="${i ? "" : "on"}"><img src="${esc(u)}" referrerpolicy="no-referrer" loading="lazy" alt=""></button>`).join("")}</div>` : ""}
      </div>
      <div class="d-main">
        <div class="tags" style="margin-bottom:8px">${engineChip(c)}${c.star && !isGone(c) ? `<span class="tag star">⭐ ${esc(t("star_short"))}</span>` : ""}</div>
        <div class="d-title">${esc(c.title || carTitle(c))}</div>
        <div class="d-pricerow"><div class="d-price num">${esc(fmtPrice(c.price_eur))}${c.price_type === "VB" ? ' <small style="font-size:15px;color:var(--muted)">VB</small>' : ""}</div>
          ${d ? `<div class="d-pricehist ${d < 0 ? "down" : "up"}">${d < 0 ? "↓" : "↑"} ${esc(fmtNum(Math.abs(d)))} € · ${esc(ph.map(p => fmtNum(p[1])).join(" → "))}</div>` : ""}</div>
        ${isGone(c) ? `<div class="d-status">${esc(t("st_deleted"))}${c.deleted_at ? " · " + esc(fmtDate(c.deleted_at, true)) : ""}</div>` : c.status === "reserved" ? `<div class="d-status" style="color:var(--warn);background:rgba(251,191,36,.12)">${esc(t("st_reserved"))}</div>` : ""}
        <div class="d-quick">
          <button class="qbtn${fav ? " on" : ""}" id="qfav"><b>${fav ? "♥" : "♡"}</b>${esc(t(fav ? "fav_on" : "fav_off"))}</button>
          <button class="qbtn" id="qwa"><b>💬</b>${esc(t("wa_share"))}</button>
          <button class="qbtn${hid ? " on" : ""}" id="qhide"><b>🚫</b>${esc(t(hid ? "hidden_is" : "not_interested"))}</button></div>
        ${favBy.length ? `<div class="fav-by">♥ ${esc(t("fav_by", { n: favBy.join(", ") }))}</div>` : ""}
        ${sameCarHtml(c)}
        ${c.potential ? `<div class="pot-badge">💡 ${esc(t("pot_badge"))}</div>` : ""}
        ${spBoxHtml(c, true)}
        ${!c.potential && !c.eligible && !c.manual && recWhy.length ? `<div class="excluded">${esc(t(c.listed ? "why_not_rec" : "excluded"))}: ${esc(recWhy.map(recText).join(st.lang === "ar" ? "، " : ", "))}</div>` : ""}
        ${c.expected_price ? `<div class="market"><div><small>${esc(t("market_value"))}</small><b class="num">≈ ${esc(fmtPrice(c.expected_price))}</b></div>
          <div>${dealHtml(c, true)}</div>${adv ? `<div><small>${esc(t("offer_score"))}</small><b class="num">${esc(c.offer_score ?? "–")}</b></div>` : ""}</div>` : ""}
        <div class="tags d-tags" style="margin-top:10px">${tagsHtml(c, 0, lsrc).replace(/<span class="tag star">[^<]*<\/span>/, "")}</div>
        ${(c.auto_labels || []).length ? `<div class="tap-hint">${esc(t("lbl_tap_hint"))}</div>` : ""}
        ${canWrite() ? `<button class="linkbtn dupbtn" id="dupbtn">⧉ ${esc(t("dup_report"))}</button>` : ""}

        ${starBoxHtml(c)}

        <section class="box"><h3>${esc(canWrite() ? t("my_opinion") : t("family_opinion"))}</h3>
          ${canWrite() ? `<div class="${adv ? "rate-row" : "rate-row3"}">${rateBtns}</div>` : ""}
          ${(canWrite() ? others : raters()).map(m => { const r = ratingOf(c.id, m.user_id); return `<div class="other-rating"><b>${esc(m.name)}:</b> ${r ? `<span class="pill" style="background:${RATING_COLOR[r]}">${esc(adv ? t("r" + r) : SIMPLE_RATE.find(s => s[0] === simpleOf(r))[1] + " " + t("rs_" + simpleOf(r)))}</span>` : esc(t("not_rated"))}</div>`; }).join("")}
        </section>

        ${adv && (canWrite() || myLabels.length) ? `<button class="btn btn-block pl-btn" id="plbtn">📂 ${esc(myLabels.length ? t("pl_in", { n: myLabels.length }) : t("pl_add"))}</button>` : ""}

        <section class="box"><h3>${esc(t("description"))}
            ${x.description ? `<button class="linkbtn trbtn" id="trbtn">🌐 ${esc(tr && tr.on ? t("tr_orig") : t("tr_btn"))}</button>` : ""}
            ${sp && sp.desc_ar && st.lang !== "ar" && !(tr && tr.on) ? `<button class="linkbtn trbtn" id="arbtn">🤖 ${esc(t("sp_ar_btn"))}</button>` : ""}</h3>
          ${x.description == null && !(tr && tr.ai) ? `<div class="desc" style="color:var(--muted)">…</div>` :
            `${tr && tr.on ? `<div class="desc tr" dir="${tr.ai ? "rtl" : "auto"}" id="desc">${tr.busy ? esc(t("translating")) : tr.text ? esc(tr.text) : esc(t("tr_failed"))}</div>
              <div class="tr-note">${esc(t(tr.ai ? "sp_tr_note" : "tr_note"))}</div>`
            : `<div class="desc${st.detail.descOpen ? "" : " clamp"}" id="desc">${highlight(x.description || "–")}</div>
             <button class="linkbtn" id="dmore" hidden>${esc(st.detail.descOpen ? t("show_less") : t("show_more"))}</button>`}`}
        </section>

        <section class="box"><h3>${esc(t("facts"))}</h3><div class="facts">
          <div><small>${esc(t("f_engine"))}</small><b>${esc(c.engine_code || "–")}</b>${conf ? `<small style="margin-top:2px">${esc(conf)}${c.engine_note ? " · " + esc(c.engine_note) : ""}</small>` : ""}</div>
          <div><small>${esc(t("f_power"))}</small><b class="num">${c.power_hp ? esc(c.power_hp + " PS") : "–"}</b></div>
          <div><small>${esc(t("f_reg"))}</small><b class="num">${esc(c.first_reg ? c.first_reg.split("-").reverse().join("/") : "–")}</b></div>
          <div><small>${esc(t("f_km"))}</small><b class="num">${esc(c.mileage_km != null ? fmtNum(c.mileage_km) + " km" : "–")}</b></div>
          <div><small>${esc(t("f_hu"))}</small><b class="num">${esc(c.hu === "neu" ? t("lbl_hu_new") : c.hu === "abgelaufen" ? t("lbl_hu_exp") : c.hu ? c.hu.split("-").reverse().join("/") : "–")}</b></div>
          <div><small>${esc(t("f_trans"))}</small><b>${esc(c.transmission === "manuell" ? t("manual") : c.transmission === "automatik" ? t("automatic") : "–")}</b></div>
          <div><small>${esc(t("f_body"))}</small><b>${esc(t("body_" + bodyClass(c)))}</b></div>
          <div><small>${esc(t("f_fuel"))}</small><b>${esc(fuelOf(c) === "other" ? (c.fuel || "–") : t("sf_fuel_" + fuelOf(c)))}</b></div>
          <div class="wide"><small>${esc(t("f_location"))}</small><b>${esc([c.zip, c.location_text].filter(Boolean).join(" ") || "–")}</b>
            <small style="margin-top:2px">${c.dist_km != null ? esc(t("km_away", { n: c.dist_km })) : esc(t("unknown"))}</small></div>
          <div><small>${esc(t("f_seller"))}</small><b>${esc(c.seller_type === "privat" ? t("private") : c.seller_type ? t("dealer") : "–")}</b></div>
          <div><small>${esc(t("f_source"))}</small><b>${esc(c.source || "–")}</b></div>
          <div><small>${esc(t("f_seen"))}</small><b class="num">${esc(fmtDate(c.first_seen, true))}</b></div>
          <div><small>${esc(t("f_checked"))}</small><b class="num">${esc(c.last_checked ? ago(c.last_checked) : "–")}</b></div>
          ${adv ? `<div><small>${esc(t("f_score"))}</small><b class="num">${esc(c.score ?? "–")}</b></div>` : ""}
        </div></section>

        ${adv ? `<section class="box"><h3>${esc(t("labels"))}</h3><div class="label-edit">
          ${st.data.labels.map(l => { const on = myLabels.includes(l.id); return `<button class="label-toggle${on ? " on" : ""}" data-lab="${l.id}" style="${on ? `background:${esc(l.color)};border-color:${esc(l.color)}` : ""}" ${canWrite() ? "" : "disabled"}>${esc(labelName(l))}</button>`; }).join("")}
          ${canWrite() ? `<button class="label-toggle" id="newlab">＋ ${esc(t("new_label"))}</button>` : ""}</div></section>` : ""}

        <section class="box"><h3>${esc(t("notes"))}</h3>
          ${comments.map(cm => `<div class="comment"><small>${esc(nameOf(cm.user_id))} · ${esc(fmtDate(cm.created_at, true))}${cm.user_id === me().user_id ? ` · <button class="linkbtn" style="margin:0;font-size:12px" data-delc="${cm.id}">${esc(t("delete"))}</button>` : ""}</small>${esc(cm.body)}</div>`).join("") || ""}
          ${canWrite() ? `<form class="comment-form" id="cform"><input class="input" id="ctext" placeholder="${esc(t("add_note"))}" maxlength="2000"><button class="btn btn-primary" type="submit">${esc(t("send"))}</button></form>` : ""}</section>

        ${legacy ? `<section class="box"><h3>${esc(t("legacy"))}</h3><div class="desc">${esc([legacy.known_issues, legacy.notes, legacy.open_questions, legacy.research_assessment].filter(Boolean).join("\n\n"))}</div></section>` : ""}

        ${evs.length ? `<section class="box"><h3>${esc(t("history"))}</h3><ul class="timeline">${evs.map(e => `<li><time class="num">${esc(fmtDate(e.at, true))}</time><span>${esc(eventText(e))}</span></li>`).join("")}</ul></section>` : ""}

        ${c.potential ? "" : `<button class="btn btn-block hidesim" id="hidesim">🚫 ${esc(t("hide_similar"))}</button>`}
        <div class="d-actions">
          ${canWrite() && adv ? `<button class="btn" id="arch">${esc(c.archived ? t("unarchive_car") : t("archive_car"))}</button>` : ""}
          ${navigator.share && url ? `<button class="btn" id="share">${esc(t("share"))}</button>` : ""}
        </div>
      </div></div>`;
    el.scrollTop = scroll;
    el.querySelector("#dback").onclick = () => closeDetail();
    const gal = el.querySelector("#gal"), gc = el.querySelector("#gc"), gth = el.querySelector("#gth");
    const gIdx = () => gal ? Math.round(Math.abs(gal.scrollLeft) / (gal.clientWidth || 1)) : 0;
    let gLast = 0;
    if (gal && (gc || gth)) gal.onscroll = () => {
      const i = gIdx();
      if (gc) gc.textContent = `${i + 1} / ${imgs.length}`;
      if (gth && i !== gLast) {   // Vorschaubild markieren und in den sichtbaren Bereich holen
        gLast = i;
        gth.querySelectorAll("[data-gi]").forEach(b => b.classList.toggle("on", Number(b.dataset.gi) === i));
        const on = gth.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
    if (gal) gal.querySelectorAll("img").forEach((im, i) => im.onclick = () => openLightbox(imgs, i));   // Tipp = Vollbild
    // Desktop: Pfeile, Vorschaubilder und Pfeiltasten blättern (auf Arabisch läuft die Galerie von rechts nach links)
    const gGo = (i) => { if (!gal) return; i = Math.max(0, Math.min(imgs.length - 1, i)); gal.scrollTo({ left: (st.lang === "ar" ? -1 : 1) * i * gal.clientWidth, behavior: "smooth" }); };
    el._gal = (d) => gGo(gIdx() + d);
    el.querySelectorAll("[data-gnav]").forEach(b => b.onclick = () => el._gal(Number(b.dataset.gnav)));
    if (gth) gth.querySelectorAll("[data-gi]").forEach(b => b.onclick = () => gGo(Number(b.dataset.gi)));
    const favToggle = () => { toggleFav(c.id); drawDetail(true); };
    el.querySelector("#dfav").onclick = favToggle;
    el.querySelector("#qfav").onclick = favToggle;
    el.querySelector("#qwa").onclick = () => waShare(c);
    el.querySelector("#qhide").onclick = () => { const was = isHidden(c.id); toggleHidden(c.id); if (!was) closeDetail(); else drawDetail(true); };
    el.querySelectorAll("[data-rate]").forEach(b => b.onclick = () => {
      const v = Number(b.dataset.rate), off = adv ? v === myR : b.dataset.on === "1";
      rate(c.id, off ? null : v).then(() => drawDetail(true));
    });
    el.querySelectorAll("[data-lsrc]").forEach(b => b.onclick = () => showLabelSrc(c, b.dataset.lsrc));
    el.querySelectorAll("[data-lab]").forEach(b => b.onclick = () => toggleLabel(c.id, Number(b.dataset.lab)));
    const nl = el.querySelector("#newlab"); if (nl) nl.onclick = () => labelEditor(null, (l) => toggleLabel(c.id, l.id, true));
    const plb = el.querySelector("#plbtn"); if (plb) plb.onclick = () => playlistPicker(c);
    const cf = el.querySelector("#cform"); if (cf) cf.onsubmit = (e) => { e.preventDefault(); const v = el.querySelector("#ctext").value.trim(); if (v) addComment(c.id, v); };
    el.querySelectorAll("[data-delc]").forEach(b => b.onclick = () => delComment(Number(b.dataset.delc)));
    // Übersetzen (kostenlos, ohne KI-Konto): Beschreibung in die eigene Sprache, Original per Knopf zurück
    const trb = el.querySelector("#trbtn");
    if (trb) trb.onclick = async () => {
      const id = c.id;
      if (tr && tr.on) { st.detail.tr.on = false; drawDetail(true); return; }
      if (tr && tr.text) { st.detail.tr.on = true; drawDetail(true); return; }
      if (sp && sp.desc_ar && st.lang === "ar") { st.detail.tr = { on: true, busy: false, text: sp.desc_ar, ai: true }; drawDetail(true); return; }
      st.detail.tr = { on: true, busy: true, text: "" }; drawDetail(true);
      let text = "";
      try { text = await translateDesc(x.description); } catch (e) { text = ""; }
      if (st.detail && st.detail.id === id) { st.detail.tr = { on: true, busy: false, text }; drawDetail(true); }
    };
    const arb = el.querySelector("#arbtn");   // Spezial: arabische KI-Übersetzung auch auf Deutsch ansehen
    if (arb) arb.onclick = () => { st.detail.tr = { on: true, busy: false, text: sp.desc_ar, ai: true }; drawDetail(true); };
    // Beschreibung nur kürzen (mit Verlauf + "Mehr anzeigen"), wenn sie wirklich länger als die Box ist
    const dm = el.querySelector("#dmore"), desc = el.querySelector("#desc");
    if (dm && desc) {
      const overflows = desc.scrollHeight > desc.clientHeight + 4;
      if (!st.detail.descOpen && !overflows) desc.classList.remove("clamp");
      dm.hidden = !(overflows || st.detail.descOpen);
      dm.onclick = () => { st.detail.descOpen = !st.detail.descOpen; drawDetail(true); };
    }
    const db = el.querySelector("#dupbtn"); if (db) db.onclick = () => dupPicker(c);
    el.querySelectorAll("[data-unmerge]").forEach(b => b.onclick = () => unmerge(b.dataset.unmerge));
    const ar = el.querySelector("#arch"); if (ar) ar.onclick = () => archive(c.id, !c.archived);
    const hs = el.querySelector("#hidesim"); if (hs) hs.onclick = () => hideSimilar(c);
    const sh = el.querySelector("#share"); if (sh) sh.onclick = () => navigator.share({ title: carTitle(c), url }).catch(() => { });
  }

  // ---------------- "Solche Autos ausblenden" (aus der Detailansicht) ----------------
  // Ein Tipp ändert den Suchfilter (Motor, Modell oder Marke abwählen) – mit "Rückgängig".
  function hideSimilar(c) {
    const opts = [];
    const f0 = st.sf;
    const visible = (pred) => st.data.cars.filter(x => matchSF(x, f0) && pred(x)).length;
    const k = engKey(c), mk = makeOf(c), m = modelOf(c);
    // "abwählen" in einer positiven Liste: leer = alle → alle der Marke(n) außer diesem
    const without = (key, v, pool) => { const cur = f0[key].length ? f0[key] : pool; return cur.filter(x => x !== v); };
    if (k !== "UNK") opts.push([t("hide_engine", { x: engName(k) }), visible(x => engKey(x) === k), engName(k),
      (f) => { f.engines = without("engines", k, (f.makes.length ? f.makes : MAKES).flatMap(x => engOfMake(x, f.recOnly ? true : null)).concat(f.recOnly ? [] : ["UNK"])); }]);
    if (!/_other$/.test(m)) opts.push([t("hide_model", { x: modelName(m) }), visible(x => modelOf(x) === m), modelName(m),
      (f) => { f.models = without("models", m, Object.keys(MODEL_INFO).filter(x => !f.makes.length || f.makes.includes(MODEL_INFO[x].fam))); }]);
    if (mk !== "other" && (f0.makes.length !== 1)) opts.push([t("hide_make", { x: makeName(mk) }), visible(x => makeOf(x) === mk), makeName(mk),
      (f) => { f.makes = without("makes", mk, MAKES); f.engines = f.engines.filter(e => (ENGINES[e] || {}).mk !== mk); f.models = f.models.filter(x => (MODEL_INFO[x] || {}).fam !== mk); }]);
    sheet(`<h2>${esc(t("hide_title"))}</h2><p class="sheet-hint">${esc(t("hide_hint2"))}</p>
      <div class="hide-opts">${opts.map(([label, n], i) => `<button class="btn btn-block hide-opt" data-i="${i}"><span>${esc(label)}</span><small>${esc(t("cars_count", { n }))}</small></button>`).join("")}</div>
      <div class="d-actions"><button class="btn" id="hc">${esc(t("cancel"))}</button></div>`, (el, close) => {
      el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
        const [, , label, apply] = opts[Number(b.dataset.i)];
        const before = normSF(JSON.parse(JSON.stringify(st.sf)));
        const f = normSF(JSON.parse(JSON.stringify(st.sf))); apply(f);
        st.sf = f; saveSF();
        close(); closeDetail();
        toast(t("hidden_done", { x: label }), { label: t("undo"), fn: () => { st.sf = before; saveSF(); render(); } });
      });
      el.querySelector("#hc").onclick = close;
    });
  }


  // ---------------- Duplikate: anzeigen, melden, trennen ----------------
  // Unterschiede zwischen zwei Inseraten desselben Autos (leer = gleiche Angaben)
  function diffList(a, b) {
    const out = [];
    if (a.price_eur != null && b.price_eur != null && a.price_eur !== b.price_eur) {
      const d = b.price_eur - a.price_eur;
      out.push(t("diff_price", { n: (d > 0 ? "+" : "−") + fmtNum(Math.abs(d)) + " €" }));
    }
    if (a.mileage_km != null && b.mileage_km != null && Math.abs(a.mileage_km - b.mileage_km) >= 1000)
      out.push(t("diff_km", { a: fmtKm(a.mileage_km), b: fmtKm(b.mileage_km) }));
    if (a.year && b.year && a.year !== b.year) out.push(t("diff_year", { a: a.year, b: b.year }));
    if ((a.hu || "") !== (b.hu || "") && a.hu && b.hu) out.push(t("diff_hu", { a: a.hu, b: b.hu }));
    if (a.zip && b.zip && a.zip !== b.zip) out.push(t("diff_loc", { a: a.location_text || a.zip, b: b.location_text || b.zip }));
    if (a.seller_type && b.seller_type && a.seller_type !== b.seller_type) out.push(t("diff_seller"));
    return out;
  }
  function sameCarHtml(c) {
    const list = (c.also_on || []).map(a => ({ a, car: a.id ? st.idx.car[a.id] : st.data.cars.find(x => x.url === a.url) }));
    if (!list.length) return "";
    return `<div class="same-car"><div class="sc-h">⧉ ${esc(t("same_car", { n: list.length + 1 }))}</div>
      ${list.map(({ a, car }) => {
        const diffs = car ? diffList(c, car) : [];
        return `<div class="sc-row"><div class="grow"><b>${esc(a.source || "?")}</b>${a.price ? ` · <span class="num">${esc(fmtPrice(a.price))}</span>` : ""}
          <small>${esc(diffs.length ? diffs.join(" · ") : car ? t("diff_none") : "")}</small></div>
          ${safeUrl(a.url) ? `<a class="btn btn-sm ext" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(t("open_short"))} ↗</a>` : ""}
          ${a.mark && canWrite() ? `<button class="btn btn-sm" data-unmerge="${esc(a.mark.car_id + "|" + a.mark.dup_id)}">${esc(t("dup_split"))}</button>` : ""}</div>`;
      }).join("")}</div>`;
  }
  // Ähnlichkeit zweier Inserate (0–100): Motor, Baureihe, Baujahr, km, Preis, Ort, Karosserie, Titel
  function similarity(a, b) {
    if ((a.make || "") !== (b.make || "")) return 0;
    let s = 0;
    if (a.engine_group && a.engine_group === b.engine_group) s += 18;
    else if (a.engine_group && baseGroup(a.engine_group) === baseGroup(b.engine_group)) s += 12;
    if (a.series && a.series === b.series) s += 10;
    if (a.variant && a.variant === b.variant) s += 6;
    if (a.year && b.year) s += a.year === b.year ? 12 : Math.abs(a.year - b.year) === 1 ? 5 : -10;
    if (a.mileage_km != null && b.mileage_km != null) {
      const dk = Math.abs(a.mileage_km - b.mileage_km);
      s += dk < 2000 ? 20 : dk < 10000 ? 12 : dk < 30000 ? 4 : -10;
    }
    if (a.price_eur && b.price_eur) { const dp = Math.abs(a.price_eur - b.price_eur) / Math.max(a.price_eur, b.price_eur); s += dp < 0.04 ? 10 : dp < 0.15 ? 5 : 0; }
    if (a.zip && a.zip === b.zip) s += 16;
    else if (a.dist_km != null && b.dist_km != null) s += Math.abs(a.dist_km - b.dist_km) <= 8 ? 8 : 0;
    if (bodyClass(a) === bodyClass(b)) s += 4;
    const words = (x) => new Set(String(x.title || "").toLowerCase().split(/[^a-z0-9äöüß]+/).filter(w => w.length > 2));
    const wa = words(a), wb = words(b);
    let common = 0; wa.forEach(w => { if (wb.has(w)) common++; });
    s += Math.round(8 * common / Math.max(1, Math.min(wa.size, wb.size)));
    return Math.max(0, Math.min(100, s));
  }
  const placeOf = (c) => (c.location_text && c.zip && c.location_text.includes(c.zip)) ? c.location_text : [c.zip, c.location_text].filter(Boolean).join(" ") || "–";
  function dupPicker(car) {
    const rootOf = (x) => { let y = x, n = 0; while (y && y.dup_of && st.idx.car[y.dup_of] && n++ < 10) y = st.idx.car[y.dup_of]; return y; };
    const myRoot = rootOf(car);
    // Suchbegriffe vorbelegen: BMW = Baureihe + Variante (z. B. "E46 330i"), sonst das Modell (z. B. "Golf")
    const titleModel = (String(car.title || "").replace(/\b(vw|volkswagen|audi|seat|skoda|škoda|bmw)\b/gi, "").match(/[A-Za-zÄÖÜäöü]{2,}\d?/) || [""])[0];
    const initialQ = (car.make === "BMW" ? [car.series, car.variant].filter(Boolean).join(" ") : (car.model || titleModel)) || "";
    const pool = st.data.cars.filter(x => x.id !== car.id && !isGone(x) && rootOf(x) !== myRoot)
      .map(x => ({ x, s: similarity(car, x) })).sort((p, q) => q.s - p.s);
    sheet("", (el, close) => {
      const drawList = (q) => {
        const qq = (q || "").trim();
        const hits = pool.filter(({ x, s }) => (qq ? matchQuery(x, qq) : true) || (qq === initialQ && s >= 55)).slice(0, 40);
        el.querySelector("#duplist").innerHTML = hits.map(({ x, s }) => {
          const img = firstImg(x);
          return `<button class="dup-row" data-pick="${esc(x.id)}"><span class="dthumb">${img ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(img)}" alt="">` : ""}</span>
            <span class="grow"><b>${esc(carTitle(x))}</b><small class="num">${esc(fmtPrice(x.price_eur))} · ${esc(fmtKm(x.mileage_km))} · ${esc(x.year || "–")} · ${esc(x.location_text || x.zip || "")}</small>
            <small>${esc(x.source)}${s >= 60 ? ` · <i class="sim">${esc(t("dup_likely"))}</i>` : ""}</small></span></button>`;
        }).join("") || `<div class="empty-state">—</div>`;
        el.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => compare(st.idx.car[b.dataset.pick]));
      };
      const drawSearch = () => {
        el.innerHTML = `<div class="grab"></div><h2>${esc(t("dup_title"))}</h2>
          <p class="qa-hint" style="margin:0 0 10px">${esc(t("dup_hint"))}</p>
          <input class="input" id="dupq" type="search" value="${esc(initialQ)}" placeholder="${esc(t("dup_search"))}">
          <div id="duplist" class="dup-list"></div>`;
        const inp = el.querySelector("#dupq");
        inp.oninput = () => drawList(inp.value);
        drawList(initialQ);
      };
      const compare = (other) => {
        const rows = [
          ["f_price", fmtPrice(car.price_eur), fmtPrice(other.price_eur)],
          ["f_km", fmtKm(car.mileage_km), fmtKm(other.mileage_km)],
          ["f_reg", car.first_reg || car.year || "–", other.first_reg || other.year || "–"],
          ["f_engine", car.engine_code || "–", other.engine_code || "–"],
          ["f_hu", car.hu || "–", other.hu || "–"],
          ["f_location", placeOf(car), placeOf(other)],
          ["f_seller", car.seller_type || "–", other.seller_type || "–"],
          ["f_source", car.source || "–", other.source || "–"],
        ];
        const ia = firstImg(car), ib = firstImg(other);
        el.innerHTML = `<div class="grab"></div><h2>${esc(t("dup_compare"))}</h2>
          <table class="cmp"><thead><tr><th></th>
            <th>${ia ? `<img referrerpolicy="no-referrer" src="${esc(ia)}" alt="">` : ""}<small>${esc(carTitle(car))}</small></th>
            <th>${ib ? `<img referrerpolicy="no-referrer" src="${esc(ib)}" alt="">` : ""}<small>${esc(carTitle(other))}</small></th></tr></thead>
            <tbody>${rows.map(([k, a, b]) => `<tr class="${String(a) !== String(b) ? "diff" : ""}"><td class="cmp-k">${esc(t(k))}</td><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</tbody>
          </table>
          <div class="d-actions"><button class="btn" id="cmpback">${esc(t("back"))}</button>
            <button class="btn btn-primary" id="cmpok">✓ ${esc(t("dup_confirm"))}</button></div>`;
        el.scrollTop = 0;
        el.querySelector("#cmpback").onclick = drawSearch;
        el.querySelector("#cmpok").onclick = async () => {
          try {
            await S.addDupMark(car.id, other.id);
            st.data.dupMarks = (st.data.dupMarks || []).concat([{ car_id: car.id, dup_id: other.id, created_by: me().user_id }]);
            buildIndex(); close();
            const main = rootOf(car);
            if (st.detail && main.id !== st.detail.id) { st.detail.id = main.id; st.detail.extra = null; S.loadCarDetail(main.id).then(x => { if (st.detail && st.detail.id === main.id) { st.detail.extra = x; drawDetail(true); } }).catch(() => { }); }
            drawDetail(true); toast(t("dup_done"));
          } catch (e) { fail(/dup_marks/.test((e && e.message) || "") ? new Error(t("dup_needs_db")) : e); }
        };
      };
      drawSearch();
    });
  }
  async function unmerge(key) {
    const [cid, did] = String(key).split("|");
    const m = (st.data.dupMarks || []).find(x => x.car_id === cid && x.dup_id === did);
    if (!m) return;
    try {
      await S.removeDupMark(m.car_id, m.dup_id);
      st.data.dupMarks = st.data.dupMarks.filter(x => x !== m);
      buildIndex(); drawDetail(true); toast(t("dup_split_done"));
    } catch (e) { fail(e); }
  }

  // ---------------- Aktionen ----------------
  async function rate(carId, rating) {
    const prev = myRating(carId);
    const uid = me().user_id;
    st.data.ratings = st.data.ratings.filter(r => !(r.car_id === carId && r.user_id === uid));
    if (rating != null) st.data.ratings.push({ car_id: carId, user_id: uid, rating, updated_at: new Date().toISOString() });
    buildIndex();
    try { await S.setRating(carId, rating); } catch (e) { fail(e); }
    return prev;
  }
  async function toggleLabel(carId, labelId, forceOn) {
    const has = (st.idx.carLabels[carId] || []).includes(labelId);
    const on = forceOn != null ? forceOn : !has;
    if (on === has) { drawDetail(true); return; }
    st.data.carLabels = st.data.carLabels.filter(x => !(x.car_id === carId && x.label_id === labelId));
    if (on) st.data.carLabels.push({ car_id: carId, label_id: labelId });
    buildIndex(); if (st.detail) drawDetail(true);
    try { await S.toggleCarLabel(carId, labelId, on); } catch (e) { fail(e); }
  }
  async function addComment(carId, body) {
    try { const c = await S.addComment(carId, body); st.data.comments.push(c); buildIndex(); drawDetail(true); } catch (e) { fail(e); }
  }
  async function delComment(id) {
    try { await S.deleteComment(id); st.data.comments = st.data.comments.filter(c => c.id !== id); buildIndex(); drawDetail(true); } catch (e) { fail(e); }
  }
  async function archive(carId, a) {
    st.idx.car[carId].archived = a;
    try { await S.setArchived(carId, a); toast(t("saved")); } catch (e) { fail(e); }
    drawDetail(true);
  }
  // Übersetzung für Label-Namen – kostenlos, ohne Konto/Schlüssel:
  // 1. Google Übersetzer (freie Web-Schnittstelle), 2. Ersatz: Maschinen-Übersetzung von MyMemory.
  // Nur ein Vorschlag – das zweite Feld bleibt editierbar und ist Pflicht.
  async function translate(text, from, to) {
    try {
      const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=${from}&tl=${to}&q=${encodeURIComponent(text)}`);
      const j = await r.json();
      const out = (j && j[0] || []).map(p => p[0]).join("").trim();
      if (out) return out;
    } catch (e) { /* weiter mit Ersatz */ }
    const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`);
    const j = await r.json();
    const mt = (j.matches || []).find(m => m["created-by"] === "MT!");   // menschliche Treffer dort sind oft unpassend
    return mt ? String(mt.translation || "").trim() : "";
  }
  function labelEditor(label, onDone) {
    let color = label ? label.color : LABEL_COLORS[st.data.labels.length % LABEL_COLORS.length];
    // Erst die eigene Sprache, darunter automatisch die andere
    const mine = st.lang === "ar" ? "ar" : "de", other = mine === "ar" ? "de" : "ar";
    const val = { de: label ? label.name : "", ar: label ? (label.name_ar || "") : "" };
    let touched = !!(label && label.name_ar);   // zweites Feld von Hand geändert -> nicht mehr überschreiben
    let timer = null, reqNo = 0;
    sheet("", (el, close) => {
      const field = (lang, primary) => `<label class="lab-field"><span>${esc(t(lang === "de" ? "label_de" : "label_ar"))}${primary ? "" : ` <i id="trst"></i>`}</span>
        <input class="input" id="ln-${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}" maxlength="30" value="${esc(val[lang])}"></label>`;
      const draw = () => {
        el.innerHTML = `<div class="grab"></div><h2>${esc(label ? t("rename") : t("new_label"))}</h2>
          ${field(mine, true)}${field(other, false)}
          <div class="swatches">${LABEL_COLORS.map(c => `<button class="swatch${c === color ? " on" : ""}" data-c="${c}" style="background:${c}"></button>`).join("")}</div>
          <div class="d-actions">${label ? `<button class="btn" id="ld" style="color:var(--bad)">${esc(t("delete"))}</button>` : `<button class="btn" id="lc">${esc(t("cancel"))}</button>`}
          <button class="btn btn-primary" id="ls">${esc(label ? t("save") : t("create"))}</button></div>`;
        const inMine = el.querySelector("#ln-" + mine), inOther = el.querySelector("#ln-" + other), status = el.querySelector("#trst");
        const sync = () => { val[mine] = inMine.value; val[other] = inOther.value; };
        inMine.oninput = () => {
          sync();
          if (touched) return;
          clearTimeout(timer);
          const text = inMine.value.trim();
          if (!text) { inOther.value = val[other] = ""; status.textContent = ""; return; }
          timer = setTimeout(async () => {
            const no = ++reqNo;
            status.textContent = t("translating");
            try {
              const tr = await translate(text, mine, other);
              if (no !== reqNo || touched) return;
              if (tr) { inOther.value = val[other] = tr; status.textContent = t("translated_auto"); }
              else status.textContent = t("translate_failed");
            } catch (e) { if (no === reqNo) status.textContent = t("translate_failed"); }
          }, 600);
        };
        inOther.oninput = () => { touched = inOther.value.trim() !== ""; sync(); status.textContent = ""; };
        el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { sync(); color = b.dataset.c; draw(); });
        const lc = el.querySelector("#lc"); if (lc) lc.onclick = close;
        const ld = el.querySelector("#ld"); if (ld) ld.onclick = async () => { try { await S.deleteLabel(label.id); st.data.labels = st.data.labels.filter(l => l.id !== label.id); st.data.carLabels = st.data.carLabels.filter(x => x.label_id !== label.id); buildIndex(); close(); render(); } catch (e) { fail(e); } };
        el.querySelector("#ls").onclick = async () => {
          sync();
          const name = val.de.trim(), name_ar = val.ar.trim();
          if (!name || !name_ar) { toast(t("label_both")); (name ? el.querySelector("#ln-ar") : el.querySelector("#ln-de")).focus(); return; }
          try {
            if (label) { await S.updateLabel(label.id, { name, name_ar, color }); Object.assign(label, { name, name_ar, color }); buildIndex(); close(); render(); }
            else { const l = await S.addLabel(name, color, name_ar); if (!l.name_ar) l.name_ar = name_ar; st.data.labels.push(l); buildIndex(); close(); if (onDone) onDone(l); }
          } catch (e) { fail(e); }
        };
        setTimeout(() => inMine.focus(), 50);
      };
      draw();
    });
  }

  function bodyClass(c) {
    const b = `${c.body || ""} ${c.title || ""}`.toLowerCase();
    if (/compact|kompakt|\b31[68]ti\b|\b325ti\b/.test(b)) return "compact";
    if (/touring|kombi|variant|avant|combi/.test(b)) return "touring";
    if (/cabrio/.test(b)) return "cabrio";
    if (/coup/.test(b)) return "coupe";
    if (/\b[35]\d{2}\s?c[id]\b/.test(`${b} ${String(c.variant || "").toLowerCase()}`)) return "coupe";   // 330ci, 320cd
    return "limo";
  }
  // Einmaliger Hinweis oben in "Für dich": Benachrichtigungen einrichten (weg mit ×, oder sobald eingeschaltet)
  const showPushHint = () => st.pushChecked && !st.pushSub && !st.prefs.push_hint && (pushEnv().supported || pushEnv().iosNeedsInstall);
  // Karten: kurz "Marktwert ↓/–/↑"; Detailansicht (long): mit Euro-Betrag
  function dealHtml(c, long) {
    if (c.deal_pct == null || !c.expected_price || c.price_eur == null) return "";
    const diff = c.expected_price - c.price_eur;
    const fair = Math.abs(c.deal_pct) < 0.08;
    if (!long) {
      const [cls, arrow] = fair ? ["neutral", "–"] : diff > 0 ? ["good", "↓"] : ["bad", "↑"];
      return `<span class="deal ${cls}">${esc(t("mv_short"))} <b>${arrow}</b></span>`;
    }
    if (fair) return `<span class="deal neutral">${esc(t("deal_fair"))}</span>`;
    return diff > 0 ? `<span class="deal good">${esc(t("deal_below", { n: fmtNum(diff) }))}</span>`
      : `<span class="deal bad">${esc(t("deal_above", { n: fmtNum(-diff) }))}</span>`;
  }
  // ---------------- Neuigkeiten ----------------
  // "Meine Suche": Ereignisse zu Autos, die zu meinem Suchfilter passen (auch gelöschte/verkaufte – die Meldung ist ja die Nachricht).
  // "Alle": alles außer "Nicht interessant". Bewertungen und Notizen der anderen erscheinen immer.
  const feedOk = (c) => {
    if (isHidden(c.id)) return false;
    if (st.feedAll) return !!(c.listed || c.eligible || c.manual);
    return matchSF(c, st.sf, { anyState: true });
  };
  function feedItems() {
    if (!st.data) return [];
    const items = [];
    const carOk = (id) => st.idx.car[id] && !st.idx.car[id].potential;   // Potenzial-Autos nicht in "Neu"
    st.data.events.forEach(e => { const c = st.idx.car[e.car_id]; if (c && !c.potential && e.kind !== "eligibility" && e.kind !== "title" && feedOk(c)) items.push({ at: e.at, type: "ev", e, car: c }); });
    st.data.ratings.forEach(r => { if (r.user_id !== me().user_id && carOk(r.car_id)) items.push({ at: r.updated_at, type: "rating", r, car: st.idx.car[r.car_id] }); });
    st.data.comments.forEach(c => { if (c.user_id !== me().user_id && carOk(c.car_id)) items.push({ at: c.created_at, type: "comment", c, car: st.idx.car[c.car_id] }); });
    return items.filter(i => i.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 250);
  }
  function renderFeed() {
    const view = document.getElementById("view");
    const items = feedItems();
    const nameOf = (uid) => (S.members.find(m => m.user_id === uid) || {}).name || "?";
    const icon = { new: "✦", price: "€", deleted: "⌫", reactivated: "↺", description: "✎", mileage: "⏲", hu: "✓", status: "•" };
    let html = "", lastDay = "", markerDone = !st.lastVisit;
    items.forEach(i => {
      if (!markerDone && i.at <= st.lastVisit) { html += `<div class="section-title" style="color:var(--accent)">— ${esc(t("since_last"))} ↑ —</div>`; markerDone = true; }
      const day = i.at.slice(0, 10);
      if (day !== lastDay) {
        const today = new Date().toISOString().slice(0, 10), y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
        html += `<div class="section-title">${esc(day === today ? t("today") : day === y ? t("yesterday") : fmtDate(i.at, true))}</div>`; lastDay = day;
      }
      const c = i.car, img = firstImg(c);
      let ic = "", line = "", color = "";
      if (i.type === "ev") {
        ic = icon[i.e.kind] || "•"; line = eventText(i.e);
        if (i.e.kind === "price") color = Number(i.e.new) < Number(i.e.old) ? "var(--good)" : "var(--bad)";
        if (i.e.kind === "deleted") color = "var(--muted)";
        if (i.e.kind === "new") color = "var(--accent)";
      } else if (i.type === "rating") { ic = "●"; color = RATING_COLOR[i.r.rating]; line = `${nameOf(i.r.user_id)} ${t("ev_rating")}: ${t("r" + i.r.rating)}`; }
      else { ic = "✎"; line = `${nameOf(i.c.user_id)} ${t("ev_comment")}: „${i.c.body.slice(0, 60)}“`; }
      html += `<div class="feed-item" data-id="${esc(c.id)}"><span class="ic" style="color:${color}">${esc(ic)}</span>
        ${img ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(img)}" alt="">` : `<div class="ph"></div>`}
        <div class="tx"><b>${c.star && !isGone(c) ? "⭐ " : ""}${esc(carTitle(c))} · <span class="num">${esc(fmtPrice(c.price_eur))}</span></b><span>${esc(line)}</span></div></div>`;
    });
    view.innerHTML = `<header class="top"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="seg feedseg"><button data-fa="0" class="${st.feedAll ? "" : "on"}">${esc(t("feed_mine"))}</button><button data-fa="1" class="${st.feedAll ? "on" : ""}">${esc(t("feed_all"))}</button></div></header>
      <main class="content feedc">${html || `<div class="empty-state">${esc(t("feed_empty"))}</div>`}</main>`;
    view.querySelectorAll(".feed-item").forEach(f => f.onclick = () => openDetail(f.dataset.id));
    view.querySelectorAll("[data-fa]").forEach(b => b.onclick = () => {
      st.feedAll = b.dataset.fa === "1"; localStorage.setItem("g2-feedall", st.feedAll ? "1" : "0"); render(); window.scrollTo(0, 0);
    });
  }
  // ---------------- Reiter "Playlists" ----------------
  // Eigene Playlists = Labels (für alle gemeinsam, mit Farbe, DE/AR) + automatische Listen. Filter gelten hier nicht:
  // eine Playlist zeigt immer alles, was drin ist (auch archivierte/gelöschte, unten).
  const plVisible = (c) => !c.potential && !(c.dup_of && st.idx.car[c.dup_of]);
  const plActive = (c) => plVisible(c) && !c.archived && !isGone(c) && (c.eligible || c.manual);
  function playlistDefs() {
    const D = [], cars = st.data.cars;
    st.data.labels.forEach(l => D.push({ key: "label:" + l.id, kind: "user", label: l, name: labelName(l), color: l.color,
      cars: cars.filter(c => (st.idx.carLabels[c.id] || []).includes(l.id)) }));
    D.push({ key: "fav", kind: "auto", name: "★ " + t("favorites"), color: "var(--r5)", hint: t("pl_fav_hint"),
      cars: cars.filter(c => plActive(c) && Object.values(st.idx.ratings[c.id] || {}).some(r => r.rating >= 4)) });
    if (canWrite()) D.push({ key: "unrated", kind: "auto", name: t("unrated"), color: "var(--muted)", hint: t("pl_unrated_hint"),
      cars: cars.filter(c => matchSF(c, st.sf) && !c.severe && myRating(c.id) == null) });   // Arbeitsliste: mit deinem Suchfilter
    D.push({ key: "problems", kind: "auto", name: t("problems"), color: "var(--bad)", hint: t("pl_problems_hint"),
      cars: cars.filter(c => plVisible(c) && c.severe && !c.archived && !isGone(c) && (c.eligible || c.manual)) });
    D.push({ key: "archive", kind: "auto", name: t("archive"), color: "var(--faint)", hint: t("pl_archive_hint"),
      cars: cars.filter(c => plVisible(c) && (c.archived || isGone(c))) });
    const eng = [];
    Object.keys(ENGINES).filter(engRec).forEach(g => { if (g === M57_VARIANTS[0]) eng.push("M57"); eng.push(g); });
    eng.forEach(g => {
      const list = cars.filter(c => plActive(c) && !c.severe && (c.engine_group === g || (GROUP_ALIAS[g] || []).includes(c.engine_group)));
      if (list.length) D.push({ key: g, kind: "engine", name: g === "M57" ? groupName(g) : engName(g), color: engColor(g), sub: engSub(g), cars: list });
    });
    return D;
  }
  function sortCars(list) {
    const by = {
      offer: (a, b) => (b.offer_score ?? b.score ?? 0) - (a.offer_score ?? a.score ?? 0),
      score: (a, b) => combinedScore(b) - combinedScore(a),
      new: (a, b) => (b.first_seen || "").localeCompare(a.first_seen || ""),
      price: (a, b) => (a.price_eur ?? 1e9) - (b.price_eur ?? 1e9),
      dist: (a, b) => (a.dist_km ?? 1e9) - (b.dist_km ?? 1e9),
      km: (a, b) => (a.mileage_km ?? 1e9) - (b.mileage_km ?? 1e9),
    }[st.sort] || (() => 0);
    const gone = (c) => c.archived || isGone(c) ? 1 : 0;
    return list.slice().sort((a, b) => gone(a) - gone(b) || by(a, b));
  }
  function renderPlaylists() {
    const view = document.getElementById("view");
    const segBar = savedSegHtml();
    const defs = playlistDefs();
    const def = st.pl && defs.find(d => d.key === st.pl);
    if (st.pl && !def) st.pl = null;
    const head = `<div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>`;
    if (def) {
      const gone = (c) => c.archived || isGone(c) ? 1 : 0;
      const cars = sortBy(def.cars, st.sort2).sort((a, b) => gone(a) - gone(b));
      view.innerHTML = `<header class="top">${head}
          <div class="pl-head"><button class="backlink" id="plback">‹ ${esc(t("tab_playlists"))}</button>
            <h2><i class="dot" style="background:${esc(def.color)}"></i>${esc(def.name)} <span class="cnt">${cars.length}</span>
              ${def.kind === "user" && canWrite() ? `<button class="linkbtn" id="pledit">✎ ${esc(t("rename"))}</button>` : ""}</h2>
            <p>${esc(def.hint || (def.sub ? def.sub + " · " : "") + t("pl_nofilter"))}</p></div></header>
        ${toolbarHtml(cars.length, st.sort2, false)}
        <main class="content"><div id="list">${listHtml(cars, def.kind === "user" ? "pl_empty" : "no_cars")}</div></main>`;
      view.querySelector("#plback").onclick = () => { st.pl = null; renderPlaylists(); window.scrollTo(0, 0); };
      view.querySelector("#tb-sort").onclick = () => openSort(st.sort2, (k) => { st.sort2 = k; localStorage.setItem("g2-sort3", k); renderPlaylists(); });
      const pe = view.querySelector("#pledit"); if (pe) pe.onclick = () => labelEditor(def.label);
      bindList(view, renderPlaylists);
      return;
    }
    const thumbs = (cars) => cars.filter(c => !c.archived && !isGone(c)).map(firstImg).filter(Boolean).slice(0, 3);
    const tile = (d) => { const im = thumbs(d.cars); return `<button class="pl-tile" data-pl="${esc(d.key)}" style="--pl:${esc(d.color)}">
        <div class="pl-imgs">${im.length ? im.map(u => `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(u)}" alt="">`).join("") : `<div class="pl-noimg">📂</div>`}</div>
        <div class="pl-name">${esc(d.name)}</div><div class="pl-n">${esc(t("cars_count", { n: d.cars.length }))}</div></button>`; };
    const row = (d) => `<button class="pl-row" data-pl="${esc(d.key)}"><i class="dot" style="background:${esc(d.color)}"></i>
        <span class="pl-rn">${esc(d.name)}${d.sub ? `<small><bdi dir="ltr">${esc(d.sub)}</bdi></small>` : ""}</span><span class="cnt">${d.cars.length}</span><b>›</b></button>`;
    const user = defs.filter(d => d.kind === "user"), auto = defs.filter(d => d.kind === "auto"), eng = defs.filter(d => d.kind === "engine");
    view.innerHTML = `<header class="top">${head}<div class="pl-head"><h2>♥ ${esc(t("tab_saved"))}</h2><p>${esc(t("pl_intro"))}</p></div>${segBar}</header>
      <main class="content">
        <div class="section-title">${esc(t("pl_yours"))}</div>
        <div class="pl-grid">${user.map(tile).join("")}${canWrite() ? `<button class="pl-tile pl-new" id="plnew"><div class="pl-imgs"><div class="pl-noimg">＋</div></div><div class="pl-name">${esc(t("new_label"))}</div><div class="pl-n">${esc(t("pl_new_hint"))}</div></button>` : ""}</div>
        ${!user.length && !canWrite() ? `<div class="empty-state">${esc(t("pl_none_yet"))}</div>` : ""}
        <div class="section-title">${esc(t("pl_auto"))}</div><div class="pl-rows">${auto.map(row).join("")}</div>
        <div class="section-title">${esc(t("pl_engines"))}</div><div class="pl-rows">${eng.map(row).join("")}</div>
      </main>`;
    bindSavedSeg(view);
    view.querySelectorAll("[data-pl]").forEach(b => b.onclick = () => { st.pl = b.dataset.pl; st.listN = 40; renderPlaylists(); window.scrollTo(0, 0); });
    const nb = view.querySelector("#plnew"); if (nb) nb.onclick = () => labelEditor(null, (l) => { st.pl = "label:" + l.id; renderPlaylists(); });
  }
  // Im Auto: "📂 Zur Playlist" – alle Playlists zum An-/Abhaken, neue direkt anlegen
  function playlistPicker(c) {
    sheet("", (el, close) => {
      const draw = () => {
        const mine = st.idx.carLabels[c.id] || [];
        el.innerHTML = `<div class="grab"></div><h2>📂 ${esc(t("pl_add"))}</h2><p class="sheet-hint">${esc(carTitle(c))}</p>
          <div class="pl-pick">${st.data.labels.map(l => { const on = mine.includes(l.id);
            const n = st.data.carLabels.filter(x => x.label_id === l.id).length;
            return `<button class="pl-pick-row${on ? " on" : ""}" data-l="${l.id}" ${canWrite() ? "" : "disabled"}><i class="dot" style="background:${esc(l.color)}"></i>
              <span>${esc(labelName(l))}</span><small>${n}</small><b>${on ? "✓" : "＋"}</b></button>`; }).join("") || `<p class="sheet-hint">${esc(t("pl_none_yet"))}</p>`}</div>
          ${canWrite() ? `<button class="btn btn-block" id="plnew2">＋ ${esc(t("new_label"))}</button>` : ""}
          <div class="d-actions"><button class="btn btn-primary btn-block" id="plok">${esc(t("close"))}</button></div>`;
        el.querySelectorAll("[data-l]").forEach(b => b.onclick = async () => { await toggleLabel(c.id, Number(b.dataset.l)); draw(); });
        const nb = el.querySelector("#plnew2"); if (nb) nb.onclick = () => labelEditor(null, async (l) => { await toggleLabel(c.id, l.id, true); playlistPicker(c); });
        el.querySelector("#plok").onclick = close;
      };
      draw();
    });
  }

  function markVisited() {
    const now = new Date().toISOString();
    setTimeout(() => { st.lastVisit = now; S.updateMe({ last_visit: now }).catch(() => { }); }, 4000);
  }

  // ---------------- Schnell hinzufügen: Link einfügen ----------------
  // Erkennt Kleinanzeigen-, mobile.de- und AutoScout24-Links (auch mitten in kopiertem Text)
  // und rechnet daraus dieselbe ID aus, die der Suchlauf vergibt.
  function parseListing(text) {
    const m = String(text || "").match(/https?:\/\/[^\s<>"']+/i);
    if (!m) return null;
    const url = m[0].replace(/[),.;!]+$/, "").replace(/^http:/i, "https:");
    let k;
    if (/kleinanzeigen\.de/i.test(url) && (k = url.match(/\/(\d{8,12})(?:-\d+-\d+)?(?:[\/?#]|$)/))) return { url, id: "ka:" + k[1] };
    if (/autoscout24\./i.test(url) && (k = url.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i))) return { url, id: "as:" + k[0].toLowerCase() };
    if (/mobile\.de/i.test(url) && (k = url.match(/[?&]id=(\d{5,})/) || url.match(/(\d{6,})\.html/))) return { url, id: "mde:" + k[1] };
    return { url, id: null };
  }
  function findExisting(id) {
    let c = st.idx.car[id];
    if (!c) { const raw = id.split(":")[1]; c = st.data.cars.find(x => (x.also_on || []).some(a => (a.url || "").includes(raw))); }
    if (c && c.dup_of && st.idx.car[c.dup_of]) c = st.idx.car[c.dup_of];
    return c || null;
  }
  async function subsHtml() {
    const subs = (await S.listSubmissions().catch(() => [])).filter(s => !s.created_by || s.created_by === me().user_id).slice(0, 6);
    if (!subs.length) return "";
    return `<div class="section-title" style="margin-top:14px">${esc(t("my_links"))}</div>` + subs.map(s => {
      const state = s.status === "pending" ? ["warn", "⏳ " + t("pending")] : s.status === "done" ? ["good", "✓ " + t("done")] : ["bad", "! " + t("error")];
      const car = s.car_id && findExisting(s.car_id);
      return `<div class="list-row"><div class="grow"><b class="qa-st ${state[0]}">${esc(state[1])}</b><small>${esc(car ? carTitle(car) : (s.result || s.url))}</small></div>${car ? `<button class="btn btn-sm" data-open="${esc(car.id)}">${esc(t("qa_open"))}</button>` : ""}</div>`;
    }).join("");
  }
  function quickAdd(prefill, potential) {
    let pot = !!potential;   // "Nur in Potenzial": nicht Teil der Suche
    sheet("", (el, close) => {
      let busy = false;
      const draw = async (msg, tone) => {
        el.innerHTML = `<div class="grab"></div><h2>${esc(t("qa_title"))}</h2>
          <button class="btn btn-primary btn-block qa-paste" id="qap">📋 ${esc(t("qa_paste"))}</button>
          <div class="qa-or">${esc(t("qa_or"))}</div>
          <form id="qaf" class="qa-row"><input class="input" id="qau" type="text" inputmode="url" autocomplete="off" autocapitalize="off" dir="ltr" placeholder="https://…">
            <button class="btn" type="submit">${esc(t("qa_go"))}</button></form>
          <div class="toggle-row qa-pot"><span>💡 ${esc(t("pot_switch"))}<small>${esc(t("pot_switch_hint"))}</small></span><button class="switch${pot ? " on" : ""}" id="qapot"></button></div>
          ${msg ? `<div class="qa-msg ${tone || ""}">${esc(msg)}</div>` : `<p class="qa-hint">${esc(t("qa_hint"))}</p>`}
          <div id="qasubs"></div>`;
        el.querySelector("#qapot").onclick = (e) => { pot = !pot; e.currentTarget.classList.toggle("on", pot); };
        const inp = el.querySelector("#qau");
        el.querySelector("#qaf").onsubmit = (e) => { e.preventDefault(); handle(inp.value); };
        inp.addEventListener("paste", () => setTimeout(() => handle(inp.value), 0));   // Einfügen reicht – kein Extra-Klick
        el.querySelector("#qap").onclick = async () => {
          try { const txt = await navigator.clipboard.readText(); inp.value = txt; handle(txt); }
          catch (e) { draw(t("qa_clip_denied"), "warn"); setTimeout(() => { const i = el.querySelector("#qau"); if (i) i.focus(); }, 50); }
        };
        const box = el.querySelector("#qasubs");
        box.innerHTML = await subsHtml();
        box.querySelectorAll("[data-open]").forEach(b => b.onclick = () => { close(); openDetail(b.dataset.open); });
      };
      async function handle(text) {
        if (busy) return;
        const p = parseListing(text);
        if (!p || !p.id) { if (String(text || "").trim()) draw(t("qa_invalid"), "bad"); return; }
        const hit = findExisting(p.id);
        if (hit && !(pot && !hit.potential)) { close(); openDetail(hit.id); toast(t("qa_exists")); return; }
        busy = true;
        try {
          const subs = await S.listSubmissions().catch(() => []);
          const waiting = subs.some(s => s.status === "pending" && (s.url === p.url || (parseListing(s.url) || {}).id === p.id));
          if (waiting) await draw(t("qa_pending"), "warn");
          else { await S.submitLink(p.url, null, pot); await draw(t(pot ? "pot_saved" : "qa_saved"), "good"); }
        } catch (e) { fail(e); } finally { busy = false; }
      }
      draw().then(() => { if (prefill) { el.querySelector("#qau").value = prefill; handle(prefill); } });
    });
  }

  // ---------------- Suchkriterien (Suchprofil) ----------------
  // Liegt in Supabase (settings/search). Der PC liest es alle 5 Minuten, sucht danach und bewertet alles neu.
  // Gleiche Standardwerte wie job/garage/profile.py
  const PROFILE_DEFAULTS = {
    version: 1, ideal_price: 2000, exclude_severe: true,
    bmw: { on: true, allow_5x: true, price_min: 800, price_max: 4000, radius: 300, km_max: 300000, year_min: 1993 },
    fav: { engines: ["M54B30"].concat(M57_VARIANTS), price_max: 5000, radius: 500, km_max: 350000 },
    vag: { on: true, automatic: true, price_min: 800, price_max: 4000, radius: 150, km_max: 250000, year_min: 2000 },
    engines: Object.fromEntries(GROUPS.map(g => [g, true])),
  };
  function currentProfile() {
    const s = st.data && st.data.settings && st.data.settings.search;
    const v = (s && s.value) || {};
    const p = JSON.parse(JSON.stringify(PROFILE_DEFAULTS));
    Object.keys(v).forEach(k => { if (v[k] && typeof v[k] === "object" && !Array.isArray(v[k]) && p[k]) Object.assign(p[k], v[k]); else p[k] = v[k]; });
    // ältere Profile: "M57" gilt für alle Varianten (wie job/garage/profile.py)
    const re = v.engines || {};
    Object.keys(GROUP_ALIAS).forEach(a => {
      if (!(a in p.engines)) return;
      const val = p.engines[a]; delete p.engines[a];
      GROUP_ALIAS[a].forEach(m => { if (!(m in re)) p.engines[m] = val; });
    });
    p.fav.engines = expandGroups(p.fav.engines);
    return p;
  }
  const kmT = (n) => Math.round(n / 1000) + " Tkm";
  function profileLines(p) {
    const gname = (g) => t("group_" + g) !== "group_" + g ? t("group_" + g) : g;
    const lim = (x) => [x.price_min ? `${fmtNum(x.price_min)}–${fmtNum(x.price_max)} €` : t("fc_price_to", { n: fmtNum(x.price_max) }),
      t("p_upto_km", { n: x.radius }), t("fc_km_to", { n: Math.round(x.km_max / 1000) }), x.year_min ? t("fc_year_from", { n: x.year_min }) : ""].filter(Boolean).join(" · ");
    const offB = BMW_GROUPS.filter(g => p.engines[g] === false).map(gname), offV = VAG_GROUPS.filter(g => p.engines[g] === false).map(gname);
    return [
      ["BMW", p.bmw.on ? lim(p.bmw) + (p.bmw.allow_5x ? " · " + t("p_5x_short") : "") + (offB.length ? " · " + t("p_without", { x: offB.join(", ") }) : "") : t("p_off")],
      [t("p_fav") + (p.fav.engines.length ? " (" + p.fav.engines.map(gname).join(", ") + ")" : ""),
        p.fav.engines.length ? [t("fc_price_to", { n: fmtNum(p.fav.price_max) }), t("p_upto_km", { n: p.fav.radius }), t("fc_km_to", { n: Math.round(p.fav.km_max / 1000) })].join(" · ") : "–"],
      [t("make_vag"), p.vag.on ? lim(p.vag) + (p.vag.automatic ? "" : " · " + t("fc_manual")) + (offV.length ? " · " + t("p_without", { x: offV.join(", ") }) : "") : t("p_off")],
      [t("p_general"), t("p_ideal", { n: fmtNum(p.ideal_price) }) + (p.exclude_severe ? " · " + t("p_no_severe_short") : "")],
    ];
  }
  function openProfile() {
    const p = currentProfile();
    const ro = !canWrite();
    const get = (path) => path.split(".").reduce((o, k) => o[k], p);
    const set = (path, v) => { const ks = path.split("."); ks.slice(0, -1).reduce((o, k) => o[k], p)[ks[ks.length - 1]] = v; };
    const fmt = {
      eur: (n) => fmtPrice(n), km: (n) => t("p_upto_km", { n }), tkm: (n) => kmT(n), year: (n) => String(n),
      eurmin: (n) => n > 0 ? fmtPrice(n) : t("any_value"),
    };
    const row = (label, path, min, max, step, f) => `<div class="prow"><div class="pl"><span>${esc(label)}</span><b class="num" data-out="${path}">${esc(fmt[f](get(path)))}</b></div>
      <input type="range" data-path="${path}" data-fmt="${f}" min="${min}" max="${max}" step="${step}" value="${get(path)}" ${ro ? "disabled" : ""}></div>`;
    const sw = (label, path, hint) => `<div class="toggle-row"><span>${esc(label)}${hint ? `<small>${esc(hint)}</small>` : ""}</span><button class="switch${get(path) ? " on" : ""}" data-swp="${path}" ${ro ? "disabled" : ""}></button></div>`;
    const engChips = (groups, mode) => `<div class="chips wrap">${groups.map(g => {
      const on = mode === "fav" ? p.fav.engines.includes(g) : p.engines[g] !== false;
      return `<button class="chip${on ? " on" : ""}" data-eng="${g}" data-mode="${mode}" ${ro ? "disabled" : ""}><i class="dot" style="background:${GROUP_COLOR[g]}"></i>${esc(t("group_" + g) !== "group_" + g ? t("group_" + g) : g)}</button>`;
    }).join("")}</div>`;
    const s = st.data.settings && st.data.settings.search;
    const who = s && s.updated_by ? (S.members.find(m => m.user_id === s.updated_by) || {}).name : null;
    sheet("", (el, close) => {
      const draw = () => {
        el.innerHTML = `<div class="grab"></div><h2>${esc(t("profile_title"))}</h2>
          <p class="qa-hint" style="margin:0 0 12px">${esc(t("profile_hint"))}</p>
          ${s && s.updated_at ? `<p class="p-meta">${esc(t("profile_changed", { t: ago(s.updated_at) }))}${who ? " · " + esc(who) : ""}</p>` : ""}
          <section class="pbox"><h3>BMW</h3>
            ${sw(t("p_search_bmw"), "bmw.on")}
            ${p.bmw.on ? `${row(t("p_price_min"), "bmw.price_min", 0, 3000, 100, "eurmin")}${row(t("p_price_max"), "bmw.price_max", 1500, 8000, 250, "eur")}
            ${row(t("p_radius"), "bmw.radius", 50, 600, 25, "km")}${row(t("p_km_max"), "bmw.km_max", 100000, 450000, 10000, "tkm")}
            ${row(t("p_year_min"), "bmw.year_min", 1990, 2010, 1, "year")}
            ${sw(t("p_allow_5x"), "bmw.allow_5x", t("p_allow_5x_hint"))}
            <div class="fl">${esc(t("p_engines"))}</div>${engChips(BMW_GROUPS, "on")}` : ""}
          </section>
          ${p.bmw.on ? `<section class="pbox"><h3>${esc(t("p_fav"))}</h3><p class="qa-hint" style="margin:0 0 8px">${esc(t("p_fav_hint"))}</p>
            ${engChips(BMW_GROUPS, "fav")}
            ${p.fav.engines.length ? `${row(t("p_price_max"), "fav.price_max", 1500, 10000, 250, "eur")}${row(t("p_radius"), "fav.radius", 50, 800, 25, "km")}${row(t("p_km_max"), "fav.km_max", 100000, 500000, 10000, "tkm")}` : ""}
          </section>` : ""}
          <section class="pbox"><h3>${esc(t("make_vag"))}</h3>
            ${sw(t("p_search_vag"), "vag.on")}
            ${p.vag.on ? `${row(t("p_price_min"), "vag.price_min", 0, 3000, 100, "eurmin")}${row(t("p_price_max"), "vag.price_max", 1500, 8000, 250, "eur")}
            ${row(t("p_radius"), "vag.radius", 50, 600, 25, "km")}${row(t("p_km_max"), "vag.km_max", 100000, 450000, 10000, "tkm")}
            ${row(t("p_year_min"), "vag.year_min", 1990, 2010, 1, "year")}
            ${sw(t("p_automatic"), "vag.automatic")}
            <div class="fl">${esc(t("p_engines"))}</div>${engChips(VAG_GROUPS, "on")}` : ""}
          </section>
          <section class="pbox"><h3>${esc(t("p_general"))}</h3>
            ${row(t("p_ideal_price"), "ideal_price", 1000, 5000, 250, "eur")}
            ${sw(t("p_no_severe"), "exclude_severe", t("p_no_severe_hint"))}
          </section>
          <div class="d-actions sticky">${ro ? `<button class="btn btn-block" id="pc">${esc(t("close"))}</button>` :
            `<button class="btn" id="pd">${esc(t("p_defaults"))}</button><button class="btn btn-primary" id="ps">${esc(t("save"))}</button>`}</div>`;
        el.querySelectorAll("input[data-path]").forEach(r => r.oninput = () => {
          set(r.dataset.path, Number(r.value));
          el.querySelector(`[data-out="${r.dataset.path}"]`).textContent = fmt[r.dataset.fmt](Number(r.value));
        });
        el.querySelectorAll("[data-swp]").forEach(b => b.onclick = () => { set(b.dataset.swp, !get(b.dataset.swp)); const y = el.scrollTop; draw(); el.scrollTop = y; });
        el.querySelectorAll("[data-eng]").forEach(b => b.onclick = () => {
          const g = b.dataset.eng;
          if (b.dataset.mode === "fav") p.fav.engines = p.fav.engines.includes(g) ? p.fav.engines.filter(x => x !== g) : p.fav.engines.concat([g]);
          else p.engines[g] = p.engines[g] === false;
          const y = el.scrollTop; draw(); el.scrollTop = y;
        });
        const pc = el.querySelector("#pc"); if (pc) pc.onclick = close;
        const pd = el.querySelector("#pd"); if (pd) pd.onclick = () => { Object.assign(p, JSON.parse(JSON.stringify(PROFILE_DEFAULTS))); draw(); };
        const ps = el.querySelector("#ps");
        if (ps) ps.onclick = async () => {
          if (p.bmw.price_min >= p.bmw.price_max || p.vag.price_min >= p.vag.price_max) { toast(t("p_err_price")); return; }
          ps.disabled = true;
          try {
            const row = await S.saveProfile(p);
            st.data.settings = st.data.settings || {};
            st.data.settings.search = row || { key: "search", value: p, updated_at: new Date().toISOString(), updated_by: me().user_id };
            close(); toast(t("profile_saved")); render();
          } catch (e) { ps.disabled = false; fail(e); }
        };
      };
      draw();
    });
  }

  // ---------------- Mehr ----------------
  async function renderMore() {
    const view = document.getElementById("view");
    const run = (st.data.runs || [])[0];
    const adv = isAdv();
    const chips = sfChips(st.sf);
    view.innerHTML = `<header class="top"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${esc(me().name)}${canWrite() ? "" : " · " + esc(t("read_only"))}</div></div></header>
      <main class="content morec">
        <section class="box"><h3>🔍 ${esc(t("my_search"))}</h3>
          <div class="plines"><div><b>${esc(t("qb_price_l"))}</b><span>${esc(st.sf.priceMax ? t("qb_price_long", { n: fmtNum(st.sf.priceMax) }) : t("wiz_price_all"))}</span></div>
            <div><b>${esc(t("qb_dist_l"))}</b><span>${esc(distLimit(st.sf) ? t("wiz_dist", { n: distLimit(st.sf) }) : t("wiz_dist_all"))}</span></div>
            ${chips.length ? `<div><b>${esc(t("filters"))}</b><span>${esc(chips.map(c => c[1]).join(" · "))}</span></div>` : ""}</div>
          <div class="d-actions" style="margin-top:10px"><button class="btn" id="wiz-again">✨ ${esc(t("wiz_again"))}</button><button class="btn btn-primary" id="sf-open">${esc(t("filters"))}</button></div></section>
        <section class="box"><h3>${esc(t("view_title"))}</h3>
          <div class="toggle-row"><span>${esc(t("view_adv"))}<small>${esc(t("view_adv_x"))}</small></span><button class="switch${adv ? " on" : ""}" id="adv-sw"></button></div></section>
        ${adv ? `<section class="box"><h3>${esc(t("profile_title"))}</h3>
          <div class="plines">${profileLines(currentProfile()).map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")}</div>
          <button class="btn btn-block" id="prof" style="margin-top:10px">${esc(canWrite() ? t("profile_edit") : t("profile_view"))}</button></section>` : ""}
        <section class="box" id="push-box"><h3>🔔 ${esc(t("push_title"))}</h3><p class="box-hint">${esc(t("push_box_hint"))}</p>
          <div class="push-state${st.pushSub ? " on" : ""}">${esc(st.pushSub ? t("push_on_here") : t("push_off_here"))}</div>
          <button class="btn btn-block${st.pushSub ? "" : " btn-primary"}" id="push-open">${esc(st.pushSub ? t("push_settings") : t("push_setup"))}</button></section>
        <section class="box"><h3>${esc(t("live_title"))}</h3>${(() => {
          const s = liveStatus();
          if (!s) return `<div style="font-size:14px;color:var(--muted)">${esc(t("live_never"))}</div>`;
          const td = s.v.today || {};
          return `<div style="font-size:14px">${liveHtml()}</div>
            <div class="stats3"><div><b class="num">${esc(td.day_new_eligible ?? 0)}</b><small>${esc(t("live_new"))}</small></div>
              <div><b class="num">${esc(td.day_checked ?? 0)}</b><small>${esc(t("live_checked"))}</small></div>
              <div><b class="num">${esc(td.day_deleted ?? 0)}</b><small>${esc(t("live_deleted"))}</small></div></div>
            <div style="font-size:12.5px;color:var(--muted)">${esc(t("live_hint", { n: s.v.tracked ?? "–" }))}</div>`;
        })()}</section>
        ${canWrite() ? `<section class="box"><h3>${esc(t("add_link"))}</h3>
          <p style="color:var(--muted);font-size:13.5px;margin:0 0 10px">${esc(t("qa_hint"))}</p>
          <button class="btn btn-primary btn-block" id="qa-open">＋ ${esc(t("qa_title"))}</button>
          <div id="subs" style="margin-top:8px"></div></section>` : ""}
        ${canWrite() && adv ? `<section class="box"><h3>${esc(t("manage_labels"))}</h3>
          ${st.data.labels.map(l => `<div class="list-row"><span class="tag custom" style="background:${esc(l.color)}">${esc(labelName(l))}</span><div class="grow"></div><span class="num" style="color:var(--muted);font-size:13px">${st.data.carLabels.filter(x => x.label_id === l.id).length}</span><button class="btn btn-sm" data-el="${l.id}">${esc(t("rename"))}</button></div>`).join("")}
          <button class="btn btn-block" id="addlab" style="margin-top:8px">＋ ${esc(t("new_label"))}</button></section>` : ""}
        <section class="box"><h3>${esc(t("language"))}</h3><div class="lang-switch"><button data-lang="de" class="${st.lang === "de" ? "on" : ""}">Deutsch</button><button data-lang="ar" class="${st.lang === "ar" ? "on" : ""}">العربية</button></div></section>
        <section class="box"><h3>${esc(t("last_run"))}</h3><div style="font-size:14px">${run ? `${esc(fmtDate(run.finished_at, true))} · ${esc(ago(run.finished_at))}` : esc(t("never"))}
          ${run && run.stats && run.stats.new_eligible != null ? `<div style="color:var(--muted);margin-top:4px">+${esc(run.stats.new_eligible)} neu · ${esc(run.stats.total_tracked ?? "")} aktiv</div>` : ""}</div></section>
        <section class="box"><h3>${esc(t("install"))}</h3><div style="font-size:14px;color:var(--muted)">${esc(t("install_hint"))}</div></section>
        ${S.mode === "demo" ? `<section class="box"><h3>Demo</h3>${S.members.map(m => `<a class="btn btn-sm" style="margin:0 6px 6px 0" href="?as=${esc(m.role)}">${esc(m.name)}</a>`).join("")}</section>` : ""}
        <button class="btn btn-block" id="logout" style="margin-top:16px;color:var(--bad)">${esc(t("logout"))}</button>
      </main>`;
    view.querySelectorAll("[data-lang]").forEach(b => b.onclick = async () => { st.lang = b.dataset.lang; await S.updateMe({ lang: st.lang }).catch(() => { }); render(); });
    const pr = view.querySelector("#prof"); if (pr) pr.onclick = openProfile;
    view.querySelector("#wiz-again").onclick = () => wizard();
    view.querySelector("#sf-open").onclick = () => { switchTab("search"); openFilters2(renderSearch); };
    view.querySelector("#adv-sw").onclick = () => { savePrefs({ adv: !isAdv() }, true); toast(t(isAdv() ? "view_adv_on" : "view_adv_off")); render(); };
    view.querySelector("#push-open").onclick = () => openPush();
    view.querySelector("#logout").onclick = async () => { await S.signOut(); location.reload(); };
    const qo = view.querySelector("#qa-open");
    if (qo) { qo.onclick = () => quickAdd(); drawSubs(); }
    view.querySelectorAll("[data-el]").forEach(b => b.onclick = () => labelEditor(st.idx.labels[Number(b.dataset.el)]));
    const al = view.querySelector("#addlab"); if (al) al.onclick = () => labelEditor(null, () => render());
    async function drawSubs() {
      const box = view.querySelector("#subs"); if (!box) return;
      box.innerHTML = await subsHtml();
      box.querySelectorAll("[data-open]").forEach(b => b.onclick = () => openDetail(b.dataset.open));
    }
  }

  // ---------------- Push-Benachrichtigungen ----------------
  // Jedes Gerät meldet sich mit einem Web-Push-Abo an (Supabase push_subs). Was gemeldet wird, steht je Person
  // in prefs.push (gilt für alle ihre Geräte). Verschickt wird von der Dauer-Suche auf dem PC (job/garage/push.py).
  const APP_VERSION = "g2-v29";   // gleich wie VERSION in sw.js – nur für die Diagnose-Zeile
  const PUSH_DEFAULTS = { new: true, engines: ["M54B30"].concat(M57_VARIANTS), price_max: 4000, radius: 150, km_max: 300000, good_deal: true, fav: true, quiet: true };
  const pushPrefs = () => { const p = Object.assign({}, PUSH_DEFAULTS, st.prefs.push || {}); p.engines = expandGroups(p.engines); return p; };
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () => window.navigator.standalone === true || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  function pushEnv() {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!(window.GARAGE_CONFIG || {}).vapidPublicKey;
    return { supported, iosNeedsInstall: !supported && isIOS() && !isStandalone(), perm: "Notification" in window ? Notification.permission : "default" };
  }
  const b64uToBytes = (s) => Uint8Array.from(atob((s + "===".slice((s.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  async function refreshPushSub() {
    st.pushSub = null;
    if (!pushEnv().supported) return;
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg && await reg.pushManager.getSubscription();
      st.pushSub = sub || null;
      // Abo bei jedem Start bestätigen (falls es in der Datenbank fehlt)
      if (sub && Notification.permission === "granted") S.savePushSub(sub.toJSON(), navigator.userAgent.slice(0, 160)).catch(() => { });
    } catch (e) { console.warn("push", e); }
  }
  async function enablePush() {
    const perm = await Notification.requestPermission();   // muss direkt im Tipp passieren (iPhone)
    if (perm !== "granted") { toast(t(perm === "denied" ? "push_blocked_short" : "push_denied")); return false; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(window.GARAGE_CONFIG.vapidPublicKey) });
    await S.savePushSub(sub.toJSON(), navigator.userAgent.slice(0, 160));
    st.pushSub = sub;
    return true;
  }
  async function disablePush() {
    const sub = st.pushSub;
    if (!sub) return;
    try { await sub.unsubscribe(); } catch (e) { }
    await S.deletePushSub(sub.endpoint).catch(() => { });
    st.pushSub = null;
  }
  // Gleiche Regeln wie im Job (push.match_new) – für die Vorschau "wären x Meldungen gewesen"
  function pushMatch(c, p) {
    if (!c.eligible || c.severe || c.dup_of || c.manual || c.potential) return false;
    if (p.engines.length && !p.engines.includes(c.engine_group)) return false;
    if (p.price_max && c.price_eur && c.price_eur > p.price_max) return false;
    if (p.radius && (c.dist_km == null || c.dist_km > p.radius)) return false;
    if (p.km_max && c.mileage_km && c.mileage_km > p.km_max) return false;
    if (p.good_deal && c.deal_pct != null && c.deal_pct < -0.08) return false;
    return true;
  }
  function openPush() {
    const p = pushPrefs();
    const preview = () => { const since = Date.now() - 7 * 864e5; return st.data.cars.filter(c => c.first_seen && new Date(c.first_seen).getTime() > since && pushMatch(c, p)).length; };
    const fmt = { price_max: (v) => fmtPrice(v), radius: (v) => v + " km", km_max: (v) => fmtNum(v) + " km" };
    const row = (label, id, min, max, step) => `<div class="prow"><div class="pl"><span>${esc(label)}</span><b class="num" id="v-${id}">${esc(fmt[id](p[id]))}</b></div>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${p[id]}"></div>`;
    const sw = (k, label, hint) => `<div class="toggle-row"><span>${esc(label)}<small>${esc(hint)}</small></span><button class="switch${p[k] ? " on" : ""}" data-sw="${k}"></button></div>`;
    const draw = (el) => {
      const env = pushEnv();
      const dev = st.pushSub ? `<div class="push-dev on"><b>${esc(t("push_on_here"))}</b>
            <div class="row"><button class="btn btn-sm" id="pu-test">${esc(t("push_test"))}</button><button class="btn btn-sm" id="pu-off">${esc(t("push_disable"))}</button></div></div>`
        : env.iosNeedsInstall ? `<div class="push-dev warn">${esc(t("push_ios"))}</div>`
        : !env.supported ? `<div class="push-dev warn">${esc(t("push_unsupported"))}</div>`
        : env.perm === "denied" ? `<div class="push-dev warn">${esc(t("push_blocked"))}</div>`
        : `<div class="push-dev"><button class="btn btn-primary btn-block" id="pu-on">${esc(t("push_enable"))}</button></div>`;
      el.innerHTML = `<div class="grab"></div><h2>🔔 ${esc(t("push_title"))}</h2>${dev}
        <div class="pbox">${sw("new", t("push_new"), t("push_new_sw"))}
          ${p.new ? `<div class="fl">${esc(t("push_engines"))} <small>${esc(p.engines.length ? t("tap_toggle") : t("push_all_engines"))}</small></div>
          <div class="tchips" id="pu-eng">${Object.keys(ENGINES).filter(engRec).map(g => { const on = p.engines.includes(g); return `<button class="tchip${on ? "" : " off"}" data-g="${g}">
            <i class="mk" ${on ? `style="background:${engColor(g)}"` : ""}>${on ? "✓" : "✕"}</i><span class="tl">${esc(engName(g))}${engSub(g) ? `<small><bdi dir="ltr">${esc(engSub(g))}</bdi></small>` : ""}</span></button>`; }).join("")}</div>
          ${row(t("push_price"), "price_max", 1000, 5000, 250)}${row(t("push_radius"), "radius", 25, 500, 25)}${row(t("push_km"), "km_max", 100000, 400000, 10000)}
          ${sw("good_deal", t("push_good"), t("push_good_hint"))}
          <div class="push-preview" id="pu-prev">${esc(t("push_preview", { n: preview() }))}</div>` : ""}</div>
        <div class="pbox">${sw("fav", t("push_fav"), t(canWrite() ? "push_fav_hint" : "push_fav_hint_ro"))}</div>
        <div class="pbox">${sw("quiet", t("push_quiet"), t("push_quiet_hint"))}</div>
        <p class="p-meta">${esc(t("push_note"))}</p>
        <p class="p-meta diag">${esc([APP_VERSION, "Home-Bildschirm: " + (isStandalone() ? "ja" : "nein"), "Push: " + (env.supported ? "ja" : "nein"),
          "Erlaubnis: " + env.perm, "Abo: " + (st.pushSub ? "ja" : "nein")].join(" · "))}</p>
        <div class="d-actions sticky"><button class="btn" id="pu-close">${esc(t("close"))}</button><button class="btn btn-primary" id="pu-save">${esc(t("save"))}</button></div>`;
      const redraw = () => { const y = el.scrollTop; draw(el); el.scrollTop = y; };
      el.querySelectorAll("[data-sw]").forEach(b => b.onclick = () => { p[b.dataset.sw] = !p[b.dataset.sw]; redraw(); });
      el.querySelectorAll("[data-g]").forEach(b => b.onclick = () => {
        const g = b.dataset.g; p.engines = p.engines.includes(g) ? p.engines.filter(x => x !== g) : p.engines.concat([g]); redraw();
      });
      ["price_max", "radius", "km_max"].forEach(k => {
        const r = el.querySelector("#" + k); if (!r) return;
        r.oninput = () => { p[k] = Number(r.value); el.querySelector("#v-" + k).textContent = fmt[k](p[k]); };
        r.onchange = () => { el.querySelector("#pu-prev").textContent = t("push_preview", { n: preview() }); };
      });
      const on = el.querySelector("#pu-on");
      if (on) on.onclick = async () => {
        on.disabled = true;
        try {
          if (await enablePush()) { savePrefs({ push: Object.assign({}, p) }, true); toast(t("push_enabled")); }
        } catch (e) { toast(t("push_err", { e: (e && e.message) || e })); }
        redraw();
      };
      const off = el.querySelector("#pu-off");
      if (off) off.onclick = async () => { await disablePush(); toast(t("push_disabled")); redraw(); };
      const tb = el.querySelector("#pu-test");
      if (tb) tb.onclick = () => { savePrefs({ push: Object.assign({}, p, { test_at: new Date().toISOString() }) }, true); toast(t("push_test_sent")); };
      el.querySelector("#pu-close").onclick = () => { $sheet.innerHTML = ""; if (st.tab === "more" || st.tab === "stars") render(); };
      el.querySelector("#pu-save").onclick = () => {
        savePrefs({ push: Object.assign({}, st.prefs.push || {}, p) }, true);
        $sheet.innerHTML = ""; toast(t("push_saved"));
        if (st.tab === "more" || st.tab === "stars") render();
      };
    };
    sheet("", draw);
  }
  // Aus einer Benachrichtigung (oder einem Link) kommen: ?car=<id> öffnet das Auto, ?tab=…&sort=… den Tab
  async function openLink(params) {
    const car = params.get("car"), tab = params.get("tab"), sort = params.get("sort");
    if (st.detail) closeDetail();
    $sheet.innerHTML = "";
    if (tab && (TABS.includes(tab) || OLD_TAB[tab])) {
      if (SORTS_OK(sort)) { st.sort2 = sort; localStorage.setItem("g2-sort3", sort); }
      if (tab === "potential") st.savedSeg = "potential";
      switchTab(tab);
    }
    if (car) {
      if (!st.idx.car[car]) { try { st.data = await S.loadAll(); buildIndex(); render(); } catch (e) { } }
      if (st.idx.car[car]) openDetail(car); else toast(t("push_car_missing"));
    }
  }

  // ---------------- Persönliche Einstellungen (im Konto: members.prefs) ----------------
  // search = Suchfilter (2.0), favs = ♥ gemerkt {id: Zeit}, hidden = "Nicht interessant" {id: Zeit}, adv = erweiterte Ansicht,
  // tour = Version des gesehenen Willkommens-Assistenten. Alt: filters / view (werden beim ersten Start in search übernommen).
  let prefsTimer = null;
  function savePrefs(patch, now) {
    st.prefs = Object.assign({}, st.prefs, patch);
    const uid = me() ? me().user_id : "x";
    try { localStorage.setItem("g2-prefs-" + uid, JSON.stringify(st.prefs)); } catch (e) { }
    const send = () => { if (S.savePrefs && me()) S.savePrefs(st.prefs).catch(e => console.warn("prefs", e)); };
    clearTimeout(prefsTimer);
    if (now) send();                       // wichtig (Meine Ansicht, Tour): sofort
    else prefsTimer = setTimeout(send, 2000);   // Filter-Klicks: gesammelt
  }
  function loadPrefs(m) {
    let local = {};
    try { local = JSON.parse(localStorage.getItem("g2-prefs-" + m.user_id) || "{}") || {}; } catch (e) { }
    st.prefs = Object.assign({}, local, m.prefs || {});   // Konto gewinnt
    st.sf = loadSF();
    st.spf = normSF(jget("g2-spf", null) || SP_DEFAULT);
    if (!SP_SORTS.includes(st.spSort)) st.spSort = "rank";
  }

  // ---------------- Login ----------------
  function renderLogin(msg) {
    document.documentElement.dir = st.lang === "ar" ? "rtl" : "ltr";
    $app.innerHTML = `<div class="login"><h1>GARAGE<span>/</span>02</h1><p>${esc(t("login_title"))}</p>
      <form id="lg"><label class="field"><span>${esc(t("email"))}</span><input class="input" id="em" type="email" autocomplete="username" required></label>
      <label class="field"><span>${esc(t("password"))}</span><input class="input" id="pw" type="password" autocomplete="current-password" required></label>
      <div class="err">${esc(msg || "")}</div><button class="btn btn-primary btn-block" type="submit">${esc(t("login"))}</button></form>
      <div style="margin-top:22px;text-align:center"><div class="lang-switch"><button data-lang="de" class="${st.lang === "de" ? "on" : ""}">Deutsch</button><button data-lang="ar" class="${st.lang === "ar" ? "on" : ""}">العربية</button></div></div></div>`;
    $app.querySelectorAll("[data-lang]").forEach(b => b.onclick = () => { st.lang = b.dataset.lang; localStorage.setItem("g2-lang", st.lang); renderLogin(); });
    $app.querySelector("#lg").onsubmit = async (e) => {
      e.preventDefault();
      try { await S.signIn($app.querySelector("#em").value.trim(), $app.querySelector("#pw").value); boot(); }
      catch (er) { renderLogin(t("login_error")); }
    };
  }

  // ---------------- Start ----------------
  let reloadTimer = null;
  function scheduleReload(delay = 900) {
    if (reloadTimer && delay > 900) return;   // ein Nachladen ist schon geplant
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(async () => {
      try {
        st.data = await S.loadAll(); buildIndex();
        if (st.readyCar && st.idx.car[st.readyCar]) { toast(t("qa_ready") + " · " + carTitle(st.idx.car[st.readyCar])); st.readyCar = null; }
        if (st.detail) drawDetail(true);
        else if (!$sheet.innerHTML && !document.getElementById("wiz")) { const y = window.scrollY; render(); window.scrollTo(0, y); }
      } catch (e) { console.warn(e); }
      reloadTimer = null;
    }, delay);
  }
  async function boot() {
    st.lang = localStorage.getItem("g2-lang") || "de";
    try {
      const session = await S.session();
      if (!session) return renderLogin();
      const m = await S.loadMembers();
      if (!m) { await S.signOut(); return renderLogin(t("not_member")); }
      st.lang = m.lang || st.lang; localStorage.setItem("g2-lang", st.lang);
      st.lastVisit = m.last_visit || null;
      loadPrefs(m);
      // Sofort zeichnen aus dem Zwischenspeicher (Autos in IndexedDB, Rest in localStorage), dann im Hintergrund abgleichen
      const cached = S.cached && S.cached();
      const cachedCars = S.cachedCars ? await S.cachedCars().catch(() => null) : null;
      if (cached && cached.res && cachedCars && cachedCars.length) { st.data = Object.assign({}, cached.res, { cars: cachedCars }); buildIndex(); render(); }
      try { st.data = await S.loadAll(); }
      catch (e) { if (!st.data) throw e; toast(t("offline")); }
      buildIndex();
      render();
      S.subscribe((table, p) => {
        if (table === "submissions") {
          // eigener Link wurde vom Suchlauf eingelesen -> Meldung, sobald die Daten neu geladen sind
          const n = p && p.new;
          if (n && n.status === "done" && n.created_by === me().user_id && n.car_id) { st.readyCar = n.car_id; scheduleReload(); }
          return;
        }
        if (table === "settings") {
          // Status der Dauer-Suche / geändertes Suchprofil: nur diese Zeile übernehmen, nicht alles neu laden
          const n = p && p.new;
          if (n && n.key) { st.data.settings = st.data.settings || {}; st.data.settings[n.key] = n; }
          const meta = document.querySelector(".top-meta");
          if (meta && n && n.key === "status" && st.tab !== "more") meta.innerHTML = liveHtml();
          return;
        }
        // Änderungen der Dauer-Suche kommen alle paar Minuten -> gesammelt nachladen
        scheduleReload(table === "cars" || table === "events" ? 20000 : 900);
      });
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") scheduleReload(); });
      // Push: Abo dieses Geräts prüfen (danach Hinweis/Status neu zeichnen); Antippen einer Nachricht bei offener App
      refreshPushSub().then(() => {
        st.pushChecked = true;
        if (["stars", "more"].includes(st.tab) && !st.detail && !$sheet.innerHTML && !document.getElementById("wiz")) { const y = window.scrollY; render(); window.scrollTo(0, y); }
      });
      if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => {
        if (e.data && e.data.type === "open") { try { openLink(new URL(e.data.url).searchParams); } catch (x) { } }
      });
      // ?add=<Link> (z. B. aus einem iPhone-Kurzbefehl im Teilen-Menü), ?car=<id> / ?tab=… (aus einer Benachrichtigung)
      const qs = new URLSearchParams(location.search);
      const add = qs.get("add");
      if (add && canWrite()) { history.replaceState(null, "", location.pathname); quickAdd(add); }
      else if (qs.get("car") || qs.get("tab")) {
        const keep = new URLSearchParams(location.search);
        ["car", "tab", "sort"].forEach(k => keep.delete(k));
        history.replaceState(null, "", location.pathname + (keep.toString() ? "?" + keep : ""));
        openLink(qs);
      }
      else maybeWizard();
    } catch (e) {
      console.error(e);
      $app.innerHTML = `<div class="login"><h1>GARAGE<span>/</span>02</h1><p class="err">${esc(e.message || e)}</p><button class="btn" onclick="location.reload()">↻</button></div>`;
    }
  }
  // Fenster über eine Desktop-Grenze gezogen (1024 / 1280 px) → passend neu zeichnen
  const onLayout = () => {
    if (!st.data || !st.idx || document.getElementById("wiz")) return;
    if (st.detail) drawDetail(true);
    else if (!$sheet.innerHTML) { const y = window.scrollY; render(); window.scrollTo(0, y); }
  };
  [DESK_MQ, PANEL_MQ].forEach(m => m.addEventListener ? m.addEventListener("change", onLayout) : m.addListener(onLayout));
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => { });
  boot();
})();
