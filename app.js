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
    octavia: { fam: "vag" }, leon: { fam: "vag" }, vag_other: { fam: "vag" },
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
    ext: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  };

  // ---------------- Zustand ----------------
  const st = {
    tab: "foryou", lang: "de", data: null, idx: null,
    playlist: localStorage.getItem("g2-playlist") || "all",
    sort: localStorage.getItem("g2-sort2") || "offer",
    rateWho: "me", rateVal: "all",
    radius: ({ near: "near", r300: "r300", b: "r300", c: "all", all: "all" })[localStorage.getItem("g2-radius")] || "near",   // near | r300 | all
    fySeed: (Math.random() * 1e9) | 0, fyCount: 20, skipped: new Set(),
    q: "", filters: null, localFilters: false, prefs: {},
    feedAll: localStorage.getItem("g2-feedall") === "1",
    detail: null, swipeQueue: null, undo: [], lastVisit: null, listScroll: 0,
  };
  { const lf = loadFilters(); st.filters = lf || normFilters(null); st.localFilters = !!lf; }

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
    const idx = { car: {}, ratings: {}, labels: {}, carLabels: {}, comments: {}, events: {}, imp: {} };
    d.impressions = d.impressions || [];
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
  const zoneOf = (c) => c.zone || "B";   // ohne Entfernung: wie 150–300 behandeln
  // Umkreis gilt streng (g2-v15). Weit entfernte Autos mit sehr hohem Passt-Score stehen getrennt unter der Liste.
  function inRadius(c, mode = st.radius) {
    const z = zoneOf(c);
    if (mode === "near") return z === "A";
    if (mode === "r300") return z !== "C";
    return true;
  }
  const isFarPick = (c) => st.radius === "near" && zoneOf(c) !== "A" && !c.severe &&
    ((zoneOf(c) === "B" && (c.score ?? 0) >= st.idx.tB) || (zoneOf(c) === "C" && (c.score ?? 0) >= st.idx.tC));
  // Erfüllen alle Filter außer dem Umkreis und sind weit weg, aber sehr gut
  const farPicks = (extra) => st.radius !== "near" ? [] : st.data.cars
    .filter(c => isFarPick(c) && inBase(c, "all", "all") && (!extra || extra(c))).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  function farSectionHtml(list) {
    if (!list.length) return "";
    return `<div class="section-title far-title">${esc(t("far_section"))} <span class="cnt">${list.length}</span></div>
      <p class="far-hint">${esc(t("far_hint"))}</p>${list.map(c => cardHtml(c)).join("")}`;
  }
  const farTag = (c) => isFarPick(c) ? `<span class="tag far">↗ ${esc(t("far_pick"))}</span>` : "";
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
  const famOf = (c) => String(c.make || "").toUpperCase() === "BMW" || BMW_GROUPS.includes(c.engine_group) ? "bmw" : "vag";
  // Baureihe (BMW, aus dem Suchlauf) bzw. Modell (VW-Konzern, aus Modell + Titel; Golf-Generation notfalls übers Baujahr)
  function modelOf(c) {
    if (c._m) return c._m;
    let m;
    if (famOf(c) === "bmw") {
      const s = String(c.series || "").toUpperCase();
      m = ["E36", "E46", "E39", "E83", "E53"].includes(s) ? s : /^E9[0-3]$/.test(s) ? "E9x" : /^E6[01]$/.test(s) ? "E6x" : "bmw_other";
    } else {
      const mk = String(c.make || "").toLowerCase(), model = String(c.model || "").toLowerCase();
      const x = `${model} ${c.title || ""}`.toLowerCase();
      if (/audi/.test(mk)) m = /\ba3\b/.test(x) ? "a3" : /\ba4\b/.test(x) ? "a4" : "vag_other";
      else if (/skoda|škoda/.test(mk)) m = /octavia/.test(x) ? "octavia" : "vag_other";
      else if (/seat/.test(mk)) m = /leon/.test(x) ? "leon" : "vag_other";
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
  function inBase(c, playlist, radius = st.radius, f = st.filters) {
    if (c.potential) return false;   // Potenzial-Autos gibt es nur im Reiter "Potenzial"
    if (c.dup_of && st.idx.car[c.dup_of]) return false;
    if (playlist === "archive") return c.archived || isGone(c) || (!c.eligible && !c.manual);
    if (c.archived || isGone(c)) return false;
    if (!c.eligible && !c.manual) return false;
    if (playlist === "problems") return !!c.severe;
    if (c.severe && !f.severe) return false;
    if (radius && !inRadius(c, radius)) return false;
    if (f.make !== "all" && famOf(c) !== f.make) return false;
    if (f.hideEngines.length && f.hideEngines.includes(c.engine_group || "none")) return false;
    if (f.hideModels.length && f.hideModels.includes(modelOf(c))) return false;
    if (f.bodies.length && !f.bodies.includes(bodyClass(c))) return false;
    if (f.priceMin > 0 && c.price_eur != null && c.price_eur < f.priceMin) return false;
    if (f.priceMax < PRICE_TOP && c.price_eur != null && c.price_eur > f.priceMax) return false;
    if (f.kmMax < KM_TOP && c.mileage_km != null && c.mileage_km > f.kmMax) return false;
    if (f.yearMin > YEAR_LOW && c.year && c.year < f.yearMin) return false;
    if (f.minScore > 0 && (c.score ?? 0) < f.minScore) return false;
    // "nicht abgelaufen": Inserate ohne TÜV-Angabe bleiben drin (Label "TÜV ?"); "mind. 12 Monate" verlangt eine Angabe
    if (f.tuv !== "any") { const l = huLeft(c); if (l == null ? f.tuv === "12" : l < (f.tuv === "12" ? 12 : 0)) return false; }
    if (f.seller !== "all" && sellerClass(c) !== f.seller) return false;
    if (f.manualOnly && c.transmission === "automatik") return false;
    if (f.source !== "all" && c.source !== f.source) return false;
    if (!f.showNo && canWrite() && myRating(c.id) === 1 && playlist !== "unrated") return false;
    return true;
  }
  function inPlaylist(c, p) {
    if (p === "all" || p === "archive" || p === "problems") return true;
    if (p === "fav") { const rs = st.idx.ratings[c.id] || {}; return Object.values(rs).some(r => r.rating >= 4); }
    if (p === "unrated") return myRating(c.id) == null;
    if (p.startsWith("label:")) return (st.idx.carLabels[c.id] || []).includes(Number(p.slice(6)));
    return c.engine_group === p || (GROUP_ALIAS[p] || []).includes(c.engine_group);
  }
  function matchQuery(c, q) {
    if (!q) return true;
    const hay = [c.title, c.series, c.variant, c.engine_code, c.engine_group, c.location_text, c.zip, c.body, c.make, c.model].join(" ").toLowerCase();
    return q.toLowerCase().split(/\s+/).every(w => hay.includes(w));
  }
  function rateOk(c) {
    if (st.rateVal === "all") return true;
    const uid = st.rateWho === "me" ? me().user_id : st.rateWho;
    const r = ratingOf(c.id, uid);
    return st.rateVal === "none" ? r == null : r === Number(st.rateVal);
  }
  function visibleCars(playlist = st.playlist, withRate = true) {
    const list = st.data.cars.filter(c => inBase(c, playlist) && inPlaylist(c, playlist) && matchQuery(c, st.q) && (!withRate || rateOk(c)));
    const by = {
      offer: (a, b) => (b.offer_score ?? b.score ?? 0) - (a.offer_score ?? a.score ?? 0),
      score: (a, b) => combinedScore(b) - combinedScore(a),
      new: (a, b) => (b.first_seen || "").localeCompare(a.first_seen || ""),
      price: (a, b) => (a.price_eur ?? 1e9) - (b.price_eur ?? 1e9),
      dist: (a, b) => (a.dist_km ?? 1e9) - (b.dist_km ?? 1e9),
      km: (a, b) => (a.mileage_km ?? 1e9) - (b.mileage_km ?? 1e9),
    }[st.sort] || ((a, b) => 0);
    return list.sort(by);
  }
  const sameVal = (a, b) => Array.isArray(a) ? (Array.isArray(b) && a.length === b.length && a.every(x => b.includes(x))) : a === b;
  const sameFilters = (a, b) => !!a && !!b && Object.keys(DEFAULT_FILTERS).every(k => sameVal(a[k], b[k]));
  const famList = (make, bmw, vag) => make === "bmw" ? bmw : make === "vag" ? vag : bmw.concat(vag);
  function saveFilters() {
    localStorage.setItem("g2-filters4", JSON.stringify(st.filters));
    st.localFilters = true;
    savePrefs({ filters: st.filters });   // auch im Konto merken (neues Gerät startet mit denselben Filtern)
  }
  // "ohne M47, M43" bzw. "nur E46" – je nachdem, was kürzer ist
  function hideText(hidden, all, nameFn) {
    const h = hidden.filter(x => all.includes(x));
    if (!h.length) return "";
    const shown = all.filter(x => !h.includes(x));
    const list = (arr) => arr.slice(0, 3).map(nameFn).join(", ") + (arr.length > 3 ? ` +${arr.length - 3}` : "");
    if (!shown.length) return t("fc_none");
    return shown.length < h.length ? t("fc_only", { x: list(shown) }) : t("fc_without", { x: list(h) });
  }

  // Aktive Filter als Chips mit × (sofort sichtbar, was gerade ausgeblendet wird)
  function activeChips() {
    const f = st.filters, out = [];
    const he = hideText(f.hideEngines, engToggles(f.make), groupName);
    if (he) out.push(["hideEngines", he]);
    const hm = hideText(f.hideModels, famList(f.make, BMW_MODELS, VAG_MODELS), modelShort);
    if (hm) out.push(["hideModels", hm]);
    if (f.bodies.length) out.push(["bodies", f.bodies.map(b => t("body_" + b)).join(", ")]);
    if (f.priceMin > 0) out.push(["priceMin", t("fc_price_from", { n: fmtNum(f.priceMin) })]);
    if (f.priceMax < PRICE_TOP) out.push(["priceMax", t("fc_price_to", { n: fmtNum(f.priceMax) })]);
    if (f.kmMax < KM_TOP) out.push(["kmMax", t("fc_km_to", { n: Math.round(f.kmMax / 1000) })]);
    if (f.yearMin > YEAR_LOW) out.push(["yearMin", t("fc_year_from", { n: f.yearMin })]);
    if (f.minScore > 0) out.push(["minScore", t("fc_score", { n: f.minScore })]);
    if (f.tuv !== "any") out.push(["tuv", f.tuv === "12" ? t("tuv_12") : t("fc_tuv_valid")]);
    if (f.seller !== "all") out.push(["seller", t("seller_" + f.seller)]);
    if (f.manualOnly) out.push(["manualOnly", t("fc_manual")]);
    if (f.source !== "all") out.push(["source", f.source]);
    if (f.severe) out.push(["severe", t("fc_severe")]);
    if (f.showNo) out.push(["showNo", t("fc_show_no")]);
    return out;
  }
  // Zähler am Filter-Knopf: alles außer der Marke (die steht als eigener Umschalter sichtbar oben)
  const activeFilterCount = () => activeChips().length;
  const myView = () => st.prefs && st.prefs.view ? normFilters(st.prefs.view) : null;
  const inMyView = () => sameFilters(st.filters, myView());
  // Marken-Umschalter + Filter-Knopf + aktive Filter: oben in Für dich, Top und Eindruck
  function filterBarHtml(countFn, radCountFn) {
    const makes = [["bmw", "BMW"], ["vag", t("make_vag_seg")], ["all", t("all")]];
    const nf = activeFilterCount();
    const chips = activeChips();
    const mv = myView(), mvOn = mv && inMyView();
    return `<div class="fbar"><div class="seg make-seg">${makes.map(([k, l]) => {
        const n = countFn ? countFn(Object.assign({}, st.filters, { make: k })) : null;
        return `<button data-make="${k}" class="${st.filters.make === k ? "on" : ""}">${esc(l)}${n != null ? ` <span class="cnt">${n}</span>` : ""}</button>`;
      }).join("")}</div>
      <button class="btn btn-sm fbtn${nf ? " on" : ""}" id="filterbtn">${ICON.filter}<span>${esc(t("filters"))}</span>${nf ? `<span class="badge">${nf}</span>` : ""}</button></div>
      <div class="fchips">${radSelectHtml(radCountFn)}${mv ? `<button class="fchip view${mvOn ? " on" : ""}" id="myview">${mvOn ? "★" : "☆"} ${esc(t("myview"))}</button>` : ""}
        ${chips.map(([k, l]) => `<button class="fchip" data-clear="${k}">${esc(l)} <b>×</b></button>`).join("")}
        ${chips.length > 1 ? `<button class="fchip clear" data-clear="*">${esc(t("clear_all"))}</button>` : ""}</div>`;
  }
  function bindFilterBar(view, rerender) {
    view.querySelectorAll("[data-make]").forEach(b => b.onclick = () => {
      st.filters.make = b.dataset.make;
      const pl = st.playlist, plFam = VAG_GROUPS.includes(pl) ? "vag" : (BMW_GROUPS.includes(pl) || GROUP_ALIAS[pl]) ? "bmw" : null;
      if (plFam && b.dataset.make !== "all" && b.dataset.make !== plFam) st.playlist = "all";
      saveFilters(); st.swipeQueue = null; st.fyCount = 20; rerender(); window.scrollTo(0, 0);
    });
    view.querySelectorAll("[data-clear]").forEach(b => b.onclick = () => {
      const k = b.dataset.clear;
      if (k === "*") { const make = st.filters.make; st.filters = normFilters({ make }); }
      else if (k === "hideEngines" || k === "hideModels") {
        // nur die zur gewählten Marke gehörenden wieder einblenden
        const rel = k === "hideEngines" ? engToggles(st.filters.make) : famList(st.filters.make, BMW_MODELS, VAG_MODELS);
        st.filters[k] = st.filters[k].filter(x => !rel.includes(x));
      }
      else st.filters[k] = Array.isArray(DEFAULT_FILTERS[k]) ? [] : DEFAULT_FILTERS[k];
      saveFilters(); st.swipeQueue = null; rerender();
    });
    const mvb = view.querySelector("#myview");
    if (mvb) mvb.onclick = () => {
      if (inMyView()) return openFilters(rerender);
      st.filters = myView(); saveFilters(); st.swipeQueue = null; st.fyCount = 20;
      rerender(); window.scrollTo(0, 0); toast(t("myview_loaded"));
    };
    const fb = view.querySelector("#filterbtn"); if (fb) fb.onclick = () => openFilters(rerender);
  }

  // ---------------- Bausteine ----------------
  function engineChip(c) {
    if (!c.engine_group) return `<span class="engine none">${esc(c.engine_code || t("group_none"))}</span>`;
    const name = t("group_" + c.engine_group) !== "group_" + c.engine_group ? t("group_" + c.engine_group) : c.engine_group;
    const unsure = c.engine_confidence !== "sicher" ? " unsure" : "";
    return `<span class="engine${unsure}" style="background:${GROUP_COLOR[c.engine_group] || "#ccc"}">${esc(name)}</span>`;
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
  function tagsHtml(c, max) {
    const out = [];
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
      .forEach(l => out.push(`<span class="tag ${esc(l.tone)}">${esc(autoLabelText(l))}</span>`));
    return out.slice(0, max || 99).join("");
  }
  function raterDots(c) {
    return raters().map(m => {
      const r = ratingOf(c.id, m.user_id);
      return r ? `<span class="rdot" style="background:${RATING_COLOR[r]};border-color:transparent" title="${esc(m.name)}">${esc(short(m))}</span>` : "";
    }).join("");
  }
  const firstImg = (c) => safeUrl((c.images || [])[0]);

  function cardHtml(c, i) {
    const rank = (typeof i === "number" && st.sort === "offer") ? `<span class="rank num">${i + 1}</span>` : "";
    const img = firstImg(c);
    const d = priceDelta(c);
    const gone = isGone(c);
    const stamp = gone ? t("st_deleted") : c.status === "reserved" ? t("st_reserved") : c.archived ? t("st_archived") : "";
    return `<article class="card${gone ? " is-gone" : ""}" data-id="${esc(c.id)}">
      <div class="thumb">${img ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(img)}" alt="">` : `<div class="noimg">—</div>`}
        <div class="raters">${raterDots(c)}</div>${rank}${stamp ? `<div class="stamp">${esc(stamp)}</div>` : ""}</div>
      <div class="c-body">
        <div class="c-head"><div class="c-title">${esc(carTitle(c))}</div>
          <div class="c-price num">${esc(fmtPrice(c.price_eur))}${d ? `<small class="${d < 0 ? "down" : "up"}">${d < 0 ? "↓ " : "↑ "}${esc(fmtNum(Math.abs(d)))} €</small>` : ""}</div></div>
        <div class="c-facts">${engineChip(c)}<span class="num"><b>${esc(fmtKm(c.mileage_km))}</b></span><span class="num">· ${esc(c.year || "–")}</span>
          <span class="num">· ${c.dist_km != null ? esc(c.dist_km + " km") : "? km"}</span></div>
        <div class="tags">${farTag(c)}${dealHtml(c)}${tagsHtml(c, 6)}</div>
      </div></article>`;
  }

  // ---------------- Render: Rahmen ----------------
  function render() {
    document.documentElement.lang = st.lang;
    document.documentElement.dir = st.lang === "ar" ? "rtl" : "ltr";
    // g2-v15: "Eindruck" (Swipen) ist ein Knopf in "Für dich"; dafür gibt es den Reiter "Playlists"
    const tabs = [["foryou", ICON.spark, t("tab_foryou")], ["cars", ICON.trophy, t("tab_top")], ["playlists", ICON.list, t("tab_playlists")],
      ["feed", ICON.bell, t("tab_feed")], ["potential", ICON.bulb, t("tab_potential")], ["more", ICON.more, t("tab_more")]];
    const activeTab = st.tab === "swipe" ? "foryou" : st.tab;
    const unread = feedItems().filter(i => st.lastVisit && i.at > st.lastVisit).length;
    $app.innerHTML = `<div id="view"></div>
      <nav class="tabbar">${tabs.map(([k, ic, lab]) => `<button data-tab="${k}" class="${activeTab === k ? "on" : ""}">${ic}<span>${esc(lab)}</span>${k === "feed" && unread ? `<span class="badge">${unread > 99 ? "99+" : unread}</span>` : ""}</button>`).join("")}</nav>`;
    // Immer sichtbarer Knopf zum Link-Einfügen (nur wer schreiben darf, nicht beim Swipen)
    if (canWrite() && ["foryou", "cars", "feed", "potential"].includes(st.tab)) {
      $app.insertAdjacentHTML("beforeend", `<button class="fab" id="fab" aria-label="${esc(t("qa_title"))}"><span>＋</span>${esc(t("qa_fab"))}</button>`);
      $app.querySelector("#fab").onclick = () => quickAdd(null, st.tab === "potential");
    }
    $app.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
    ({ foryou: renderForYou, cars: renderCars, swipe: renderSwipe, feed: renderFeed, potential: renderPotential, playlists: renderPlaylists, more: renderMore })[st.tab]();
  }
  function switchTab(tab) {
    if (st.tab === "cars") st.listScroll = window.scrollY;
    if (tab === "playlists" && st.tab === "playlists") st.pl = null;   // nochmal antippen = zurück zur Übersicht
    st.tab = tab;
    if (tab === "swipe") st.swipeQueue = null;
    render();
    window.scrollTo(0, tab === "cars" ? st.listScroll : 0);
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

  // ---------------- Umkreis-Umschalter (oben in Für dich / Top / Eindruck) ----------------
  // "Nah" = bis 150 km + die besten Angebote von weiter weg (markiert mit ↗)
  const RADIUS_MODES = [["near", "rad_near"], ["r300", "rad_300"], ["all", "rad_all"]];
  function radSelectHtml(countFn) {
    return `<label class="radsel"><span aria-hidden="true">📍</span><select id="radsel" aria-label="${esc(t("f_radius"))}">${RADIUS_MODES.map(([k, key]) => {
      const n = countFn ? countFn(k) : null;
      return `<option value="${k}"${st.radius === k ? " selected" : ""}>${esc(t(key))}${n != null ? ` · ${n}` : ""}</option>`;
    }).join("")}</select></label>`;
  }
  function bindRadius(view, rerender) {
    const sel = view.querySelector("#radsel");
    if (sel) sel.onchange = () => {
      st.radius = sel.value; localStorage.setItem("g2-radius", st.radius);
      st.swipeQueue = null; st.fyCount = 20;
      rerender(); window.scrollTo(0, 0);
    };
  }


  // ---------------- Render: Top-Liste ----------------
  // Bewertungs-Filter: wessen Bewertung (ich / der andere) und welche Stufe
  function rateSelectHtml() {
    const rs = raters();
    if (!rs.length) return "";
    const who = canWrite() ? [["me", t("rated_me")]].concat(rs.filter(m => m.user_id !== me().user_id).map(m => [m.user_id, m.name]))
      : rs.map(m => [m.user_id, m.name]);
    const vals = [["5", t("r5")], ["4", t("r4")], ["3", t("r3")], ["2", t("r2")], ["1", t("r1")], ["none", t("not_rated_short")]];
    const cur = st.rateVal === "all" ? "all" : `${st.rateWho}|${st.rateVal}`;
    return `<select id="ratesel" class="${cur === "all" ? "" : "on"}" aria-label="${esc(t("f_rating"))}"><option value="all">${esc(t("rate_all"))}</option>${who.map(([k, n]) =>
      `<optgroup label="${esc(n)}">${vals.map(([v, l]) => `<option value="${esc(k)}|${v}"${cur === k + "|" + v ? " selected" : ""}>${esc(n)}: ${esc(l)}</option>`).join("")}</optgroup>`).join("")}</select>`;
  }

  function renderCars() {
    if (!canWrite() && st.rateWho === "me" && raters()[0]) st.rateWho = raters()[0].user_id;
    st.playlist = "all";   // Playlists haben seit g2-v15 einen eigenen Reiter
    const view = document.getElementById("view");
    const listHtml = () => {
      const cars = visibleCars();
      const far = farPicks(c => matchQuery(c, st.q) && rateOk(c) && (canWrite() ? myRating(c.id) !== 1 || st.filters.showNo : true));
      return { n: cars.length, html: (cars.length ? cars.map((c, i) => cardHtml(c, i)).join("") : `<div class="empty-state">${esc(t("no_cars"))}</div>`) + farSectionHtml(far) };
    };
    const L = listHtml();
    const sorts = [["offer", t("sort_offer")], ["score", t("sort_score")], ["new", t("sort_new")], ["price", t("sort_price")], ["dist", t("sort_dist")], ["km", t("sort_km")]];
    view.innerHTML = `<header class="top">
        <div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="searchbar"><input class="input" id="q" type="search" placeholder="${esc(t("search"))}" value="${esc(st.q)}"></div>
        ${filterBarHtml((f) => st.data.cars.filter(c => inBase(c, "all", st.radius, f) && matchQuery(c, st.q)).length,
          (m) => st.data.cars.filter(c => inBase(c, "all", m) && matchQuery(c, st.q) && rateOk(c)).length)}
        <div class="sortrow"><span id="ncars">${esc(t("cars_count", { n: L.n }))}</span>
          <div class="sortsel">${rateSelectHtml()}<select id="sort" aria-label="${esc(t("sort"))}">${sorts.map(([k, l]) => `<option value="${k}"${st.sort === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></div></div>
      </header>
      <main class="content">${S.mode === "demo" ? `<div class="demo-banner">${esc(t("demo_mode"))} · ${esc(me().name)}</div>` : ""}
        <div id="list">${L.html}</div></main>`;
    const q = view.querySelector("#q");
    q.oninput = () => { st.q = q.value; const l = listHtml(); view.querySelector("#list").innerHTML = l.html; view.querySelector("#ncars").textContent = t("cars_count", { n: l.n }); };
    view.querySelector("#sort").onchange = (e) => { st.sort = e.target.value; localStorage.setItem("g2-sort2", st.sort); renderCars(); };
    const rsel = view.querySelector("#ratesel");
    if (rsel) rsel.onchange = () => {
      if (rsel.value === "all") { st.rateVal = "all"; } else { const [w, v] = rsel.value.split("|"); st.rateWho = w; st.rateVal = v; }
      renderCars();
    };
    bindFilterBar(view, renderCars);
    bindRadius(view, renderCars);
    view.querySelector("#list").onclick = (e) => { const a = e.target.closest(".card"); if (a) openDetail(a.dataset.id); };
  }

  // ---------------- Filter-Sheet ----------------
  function sheet(html, onMount) {
    $sheet.innerHTML = `<div class="sheet-bg"></div><div class="sheet"><div class="grab"></div>${html}</div>`;
    const close = () => { $sheet.innerHTML = ""; };
    $sheet.querySelector(".sheet-bg").onclick = close;
    if (onMount) onMount($sheet.querySelector(".sheet"), close);
    return close;
  }
  // Filter-Fenster: alles auf einer Seite, Auswahl per Antippen, unten "123 Autos anzeigen" mit Live-Zahl
  function openFilters(after) {
    const f = normFilters(JSON.parse(JSON.stringify(st.filters)));
    const count = () => st.data.cars.filter(c => inBase(c, "all", st.radius, f)).length;
    // Zahlen an Motor-/Baureihen-Schaltern: wie viele Autos (mit allen anderen Filtern) diesen Motor / diese Baureihe haben
    const countBy = (key, fn) => {
      const ff = Object.assign({}, f, { [key]: [] }), n = {};
      st.data.cars.forEach(c => { if (inBase(c, "all", st.radius, ff)) { const k = fn(c); n[k] = (n[k] || 0) + 1; } });
      return n;
    };
    // An/Aus-Schalter: angehakt = wird angezeigt, antippen = ausblenden (durchgestrichen)
    const toggles = (key, items) => `<div class="tchips" data-hide="${key}">${items.map(([v, l, sub, col, n]) => {
      const off = f[key].includes(v);
      return `<button class="tchip${off ? " off" : ""}${!n && !off ? " zero" : ""}" data-v="${esc(v)}" aria-pressed="${!off}">
        <i class="mk" ${col ? `style="background:${col}"` : ""}>${off ? "✕" : "✓"}</i><span class="tl">${esc(l)}${sub ? `<small><bdi dir="ltr">${esc(sub)}</bdi></small>` : ""}</span><span class="cnt">${n || 0}</span></button>`;
    }).join("")}</div>`;
    const allNone = (key, fam) => `<span class="acts"><button data-all="${key}" data-fam="${fam}">${esc(t("all_on"))}</button><button data-none="${key}" data-fam="${fam}">${esc(t("all_off"))}</button></span>`;
    const famItems = (key, fam) => key === "hideEngines" ? (fam === "bmw" ? BMW_GROUPS.concat(["none"]) : VAG_GROUPS) : (fam === "bmw" ? BMW_MODELS : VAG_MODELS);
    const multi =(key, opts) => `<div class="chips wrap" data-multi="${key}">${opts.map(([v, l, col]) =>
      `<button class="chip${f[key].includes(v) ? " on" : ""}" data-v="${esc(v)}">${col ? `<i class="dot" style="background:${col}"></i>` : ""}${esc(l)}</button>`).join("")}</div>`;
    const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${esc(v)}" class="${String(f[key]) === String(v) ? "on" : ""}">${esc(l)}</button>`).join("")}</div>`;
    const range = (id, min, max, step, val) => `<div class="range-row"><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
    const txt = {
      priceMin: () => f.priceMin > 0 ? fmtPrice(f.priceMin) : t("any_value"),
      priceMax: () => f.priceMax < PRICE_TOP ? fmtPrice(f.priceMax) : t("any_value"),
      kmMax: () => f.kmMax < KM_TOP ? fmtNum(f.kmMax) + " km" : t("any_value"),
      yearMin: () => f.yearMin > YEAR_LOW ? String(f.yearMin) : t("any_value"),
    };
    const draw = (el) => {
      const nEng = countBy("hideEngines", c => c.engine_group || "none"), nMod = countBy("hideModels", modelOf);
      const groups = engToggles(f.make).filter(g => g !== "none" || nEng.none || f.hideEngines.includes("none"));
      const fams = f.make === "all" ? ["bmw", "vag"] : [f.make];
      const mv = myView(), mvSame = sameFilters(f, mv);
      const modelBlock = (fam) => {
        const items = (fam === "bmw" ? BMW_MODELS : VAG_MODELS).filter(m => nMod[m] || f.hideModels.includes(m))
          .map(m => [m, modelName(m), MODEL_INFO[m].years || "", "", nMod[m]]);
        return `${fams.length > 1 ? `<div class="fsub">${esc(fam === "bmw" ? "BMW" : t("make_vag"))}</div>` : ""}${items.length ? toggles("hideModels", items) : `<div class="fsub">–</div>`}`;
      };
      el.innerHTML = `<div class="grab"></div><h2>${esc(t("filters"))}</h2>
        <div class="myview-bar"><div class="mvt"><b>★ ${esc(t("myview"))}</b><small>${esc(mv ? (mvSame ? t("myview_active") : t("myview_differs")) : t("myview_hint"))}</small></div>
          ${mv && !mvSame ? `<button class="btn btn-sm" id="fload">${esc(t("myview_load"))}</button>` : ""}
          <button class="btn btn-sm${mv && mvSame ? "" : " btn-primary"}" id="fsave" ${mv && mvSame ? "disabled" : ""}>${esc(mv ? t("myview_update") : t("myview_save"))}</button></div>
        <div class="fsec"><div class="fl">${esc(t("f_make"))}</div>${seg("make", [["bmw", "BMW"], ["vag", t("make_vag")], ["all", t("all")]])}</div>
        <div class="fsec" id="fs-engines"><div class="fl">${esc(t("f_engine"))} <small>${esc(t("tap_hide"))}</small>${allNone("hideEngines", f.make)}</div>
          <div class="fsub">${esc(t("f_counts_hint", { r: t((RADIUS_MODES.find(m => m[0] === st.radius) || RADIUS_MODES[0])[1]) }))}</div>
          ${toggles("hideEngines", groups.map(g => [g, groupName(g), GROUP_SUB[g] || "", GROUP_COLOR[g], nEng[g]]))}</div>
        <div class="fsec" id="fs-models"><div class="fl">${esc(t("f_model"))} <small>${esc(t("tap_hide"))}</small>${allNone("hideModels", f.make)}</div>
          ${fams.map(modelBlock).join("")}</div>
        <div class="fsec"><div class="fl">${esc(t("f_body"))}</div>${multi("bodies", [["limo", t("body_limo")], ["touring", t("body_touring")], ["coupe", t("body_coupe")], ["cabrio", t("body_cabrio")]])}</div>
        <div class="fsec"><div class="fl">${esc(t("f_price"))}</div>
          <div class="two"><div><small>${esc(t("from"))} <b class="num" id="v-priceMin">${esc(txt.priceMin())}</b></small>${range("priceMin", 0, 4000, 250, f.priceMin)}</div>
          <div><small>${esc(t("to"))} <b class="num" id="v-priceMax">${esc(txt.priceMax())}</b></small>${range("priceMax", 1000, PRICE_TOP, 250, f.priceMax)}</div></div></div>
        <div class="fsec"><div class="fl">${esc(t("f_km"))} <b class="num" id="v-kmMax">${esc(txt.kmMax())}</b></div>${range("kmMax", 100000, KM_TOP, 10000, f.kmMax)}</div>
        <div class="fsec"><div class="fl">${esc(t("f_year"))} <b class="num" id="v-yearMin">${esc(txt.yearMin())}</b></div>${range("yearMin", YEAR_LOW, 2012, 1, f.yearMin)}</div>
        <div class="fsec"><div class="fl">${esc(t("f_score"))} <small>${esc(t("f_score_hint"))}</small></div>${seg("minScore", [[0, t("score_any")], [60, "≥ 60"], [70, "≥ 70"], [80, "≥ 80"]])}</div>
        <div class="fsec"><div class="fl">${esc(t("tuv"))}</div>${seg("tuv", [["any", t("tuv_any")], ["valid", t("tuv_valid")], ["12", t("tuv_12")]])}</div>
        <div class="fsec"><div class="fl">${esc(t("f_seller"))}</div>${seg("seller", [["all", t("all")], ["privat", t("seller_privat")], ["haendler", t("seller_haendler")]])}</div>
        <div class="fsec"><div class="fl">${esc(t("source"))}</div>${seg("source", [["all", t("all")], ["kleinanzeigen", "Kleinanz."], ["mobile.de", "mobile"], ["autoscout24", "Scout24"]])}</div>
        <div class="toggle-row"><span>${esc(t("fc_manual"))}</span><button class="switch${f.manualOnly ? " on" : ""}" data-sw="manualOnly"></button></div>
        <div class="toggle-row"><span>${esc(t("show_severe"))}</span><button class="switch${f.severe ? " on" : ""}" data-sw="severe"></button></div>
        ${canWrite() ? `<div class="toggle-row"><span>${esc(t("show_no"))}</span><button class="switch${f.showNo ? " on" : ""}" data-sw="showNo"></button></div>` : ""}
        <div class="d-actions sticky"><button class="btn" id="fr">${esc(t("reset"))}</button><button class="btn btn-primary" id="fa">${esc(t("show_n", { n: count() }))}</button></div>`;
      const upd = () => { el.querySelector("#fa").textContent = t("show_n", { n: count() }); };
      el.querySelectorAll("[data-k]").forEach(s => s.querySelectorAll("button").forEach(b => b.onclick = () => {
        f[s.dataset.k] = s.dataset.k === "minScore" ? Number(b.dataset.v) : b.dataset.v;
        redraw();
      }));
      const redraw = () => { const y = el.scrollTop; draw(el); el.scrollTop = y; };
      el.querySelectorAll("[data-hide]").forEach(s => s.querySelectorAll("button").forEach(b => b.onclick = () => {
        const k = s.dataset.hide, v = b.dataset.v;
        f[k] = f[k].includes(v) ? f[k].filter(x => x !== v) : f[k].concat([v]);
        redraw();
      }));
      el.querySelectorAll("[data-all]").forEach(b => b.onclick = () => {
        const k = b.dataset.all, items = famList(b.dataset.fam, famItems(k, "bmw"), famItems(k, "vag"));
        f[k] = f[k].filter(x => !items.includes(x)); redraw();
      });
      el.querySelectorAll("[data-none]").forEach(b => b.onclick = () => {
        const k = b.dataset.none, items = famList(b.dataset.fam, famItems(k, "bmw"), famItems(k, "vag"));
        f[k] = f[k].filter(x => !items.includes(x)).concat(items); redraw();
      });
      const fl = el.querySelector("#fload");
      if (fl) fl.onclick = () => { Object.assign(f, myView()); redraw(); };
      const fsv = el.querySelector("#fsave");
      if (fsv) fsv.onclick = () => {
        savePrefs({ view: normFilters(f) }, true);
        st.filters = normFilters(f); saveFilters(); st.swipeQueue = null; st.fyCount = 20; $sheet.innerHTML = "";
        (after || render)(); window.scrollTo(0, 0);
        toast(t("myview_saved"));
      };
      el.querySelectorAll("[data-multi]").forEach(s => s.querySelectorAll("button").forEach(b => b.onclick = () => {
        const arr = f[s.dataset.multi], v = b.dataset.v;
        f[s.dataset.multi] = arr.includes(v) ? arr.filter(x => x !== v) : arr.concat([v]);
        redraw();
      }));
      el.querySelectorAll("[data-sw]").forEach(b => b.onclick = () => { f[b.dataset.sw] = !f[b.dataset.sw]; redraw(); });
      ["priceMin", "priceMax", "kmMax", "yearMin"].forEach(k => {
        const r = el.querySelector("#" + k);
        r.onchange = redraw;   // beim Loslassen: Zahlen an den Schaltern + "Meine Ansicht" aktualisieren
        r.oninput = () => {
          f[k] = Number(r.value);
          if (k === "priceMin" && f.priceMax < PRICE_TOP && f.priceMin >= f.priceMax) { f.priceMax = Math.min(PRICE_TOP, f.priceMin + 250); el.querySelector("#priceMax").value = f.priceMax; el.querySelector("#v-priceMax").textContent = txt.priceMax(); }
          if (k === "priceMax" && f.priceMin >= f.priceMax) { f.priceMin = Math.max(0, f.priceMax - 250); el.querySelector("#priceMin").value = f.priceMin; el.querySelector("#v-priceMin").textContent = txt.priceMin(); }
          el.querySelector("#v-" + k).textContent = txt[k](); upd();
        };
      });
      el.querySelector("#fr").onclick = () => { Object.assign(f, normFilters(null)); redraw(); };
      el.querySelector("#fa").onclick = () => {
        st.filters = normFilters(f); saveFilters(); st.swipeQueue = null; st.fyCount = 20; $sheet.innerHTML = "";
        if (f.hideEngines.includes(st.playlist)) st.playlist = "all";
        (after || render)(); window.scrollTo(0, 0);
      };
    };
    sheet("", (el) => draw(el));
  }

  // ---------------- Detail ----------------
  const HL = [
    ["bad", /(rost(?!frei)\w*|durchgerostet|unfall(?!frei)\w*|defekt\w*|motorschaden|getriebeschaden|kopfdichtung|ölverlust|undicht\w*|kaputt|ausgefallen|abgemeldet|ohne t[üu]v|kein(en)? t[üu]v|bastler|export|leuchtet|fehlermeldung|beschädigt|delle\w*|kratzer)/gi],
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
    if (st.tab === "cars") renderCars(); else if (st.tab === "feed") renderFeed(); else if (st.tab === "foryou") { const y = window.scrollY; renderForYou(); window.scrollTo(0, y); }
    else if (st.tab === "potential") { const y = window.scrollY; renderPotential(); window.scrollTo(0, y); }
    else if (st.tab === "playlists") { const y = window.scrollY; renderPlaylists(); window.scrollTo(0, y); }
  }
  window.addEventListener("popstate", () => { if (st.detail) closeDetail(true); });

  function drawDetail(keepScroll) {
    const c = st.idx.car[st.detail.id];
    if (!c) return;
    let el = document.querySelector(".detail");
    const scroll = el && keepScroll ? el.scrollTop : 0;
    if (!el) { el = document.createElement("div"); el.className = "detail"; document.body.appendChild(el); }
    const x = st.detail.extra || {};
    const imgs = (c.images || []).map(safeUrl).filter(Boolean);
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
    el.innerHTML = `
      <div class="d-bar"><button class="icon-btn" id="dback" aria-label="zurück">${ICON.back}</button>
        <div class="t">${esc(carTitle(c))}</div>
        ${url ? `<a class="d-open" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(t("open_listing"))} ${ICON.ext}</a>` : ""}</div>
      <div class="g-count"><div class="gallery" id="gal">${imgs.length ? imgs.map((u, i) => `<img src="${esc(u)}" referrerpolicy="no-referrer" ${i > 1 ? 'loading="lazy"' : ""} alt="">`).join("") : `<div class="noimg">—</div>`}</div>
        ${imgs.length > 1 ? `<span id="gc">1 / ${imgs.length}</span>` : ""}</div>
      <div class="d-main">
        <div class="tags" style="margin-bottom:8px">${engineChip(c)}</div>
        <div class="d-title">${esc(c.title || carTitle(c))}</div>
        <div class="d-pricerow"><div class="d-price num">${esc(fmtPrice(c.price_eur))}${c.price_type === "VB" ? ' <small style="font-size:15px;color:var(--muted)">VB</small>' : ""}</div>
          ${d ? `<div class="d-pricehist ${d < 0 ? "down" : "up"}">${d < 0 ? "↓" : "↑"} ${esc(fmtNum(Math.abs(d)))} € · ${esc(ph.map(p => fmtNum(p[1])).join(" → "))}</div>` : ""}</div>
        ${isGone(c) ? `<div class="d-status">${esc(t("st_deleted"))}${c.deleted_at ? " · " + esc(fmtDate(c.deleted_at, true)) : ""}</div>` : c.status === "reserved" ? `<div class="d-status" style="color:var(--warn);background:rgba(251,191,36,.12)">${esc(t("st_reserved"))}</div>` : ""}
        ${sameCarHtml(c)}
        ${c.potential ? `<div class="pot-badge">💡 ${esc(t("pot_badge"))}</div>` : ""}
        ${!c.potential && !c.eligible && (c.exclude_reasons || []).length ? `<div class="excluded">${esc(t("excluded"))}: ${esc(c.exclude_reasons.join(", "))}</div>` : ""}
        ${c.expected_price ? `<div class="market"><div><small>${esc(t("market_value"))}</small><b class="num">≈ ${esc(fmtPrice(c.expected_price))}</b></div>
          <div>${dealHtml(c, true)}</div><div><small>${esc(t("offer_score"))}</small><b class="num">${esc(c.offer_score ?? "–")}</b></div></div>` : ""}
        <div class="tags" style="margin-top:10px">${tagsHtml(c)}</div>
        ${canWrite() ? `<button class="linkbtn dupbtn" id="dupbtn">⧉ ${esc(t("dup_report"))}</button>` : ""}
        ${canWrite() && myImpression(c.id) != null ? `<div class="imp-line">${esc(t("your_impression"))}: <b>${esc(t({ "-1": "imp_no", "1": "imp_yes", "2": "imp_top" }[myImpression(c.id)]))}</b>
          <button class="linkbtn" id="impclear" style="margin:0 0 0 8px;font-size:13px">${esc(t("reset"))}</button></div>` : ""}

        <section class="box"><h3>${esc(canWrite() ? t("my_rating") : t("ratings"))}</h3>
          ${canWrite() ? `<div class="rate-row">${[5, 4, 3, 2, 1].map(r => `<button class="rate-btn${myR === r ? " on" : ""}" data-rate="${r}" style="${myR === r ? "color:" + RATING_COLOR[r] : ""}"><i style="background:${RATING_COLOR[r]}"></i>${esc(t("r" + r))}</button>`).join("")}</div>` : ""}
          ${(canWrite() ? others : raters()).map(m => { const r = ratingOf(c.id, m.user_id); return `<div class="other-rating"><b>${esc(m.name)}:</b> ${r ? `<span class="pill" style="background:${RATING_COLOR[r]}">${esc(t("r" + r))}</span>` : esc(t("not_rated"))}</div>`; }).join("")}
        </section>

        ${canWrite() || myLabels.length ? `<button class="btn btn-block pl-btn" id="plbtn">📂 ${esc(myLabels.length ? t("pl_in", { n: myLabels.length }) : t("pl_add"))}</button>` : ""}
        <section class="box"><h3>${esc(t("facts"))}</h3><div class="facts">
          <div><small>${esc(t("f_engine"))}</small><b>${esc(c.engine_code || "–")}</b>${conf ? `<small style="margin-top:2px">${esc(conf)}${c.engine_note ? " · " + esc(c.engine_note) : ""}</small>` : ""}</div>
          <div><small>${esc(t("f_power"))}</small><b class="num">${c.power_hp ? esc(c.power_hp + " PS") : "–"}</b></div>
          <div><small>${esc(t("f_reg"))}</small><b class="num">${esc(c.first_reg ? c.first_reg.split("-").reverse().join("/") : "–")}</b></div>
          <div><small>${esc(t("f_km"))}</small><b class="num">${esc(c.mileage_km != null ? fmtNum(c.mileage_km) + " km" : "–")}</b></div>
          <div><small>${esc(t("f_hu"))}</small><b class="num">${esc(c.hu === "neu" ? t("lbl_hu_new") : c.hu === "abgelaufen" ? t("lbl_hu_exp") : c.hu ? c.hu.split("-").reverse().join("/") : "–")}</b></div>
          <div><small>${esc(t("f_trans"))}</small><b>${esc(c.transmission === "manuell" ? t("manual") : c.transmission === "automatik" ? t("automatic") : "–")}</b></div>
          <div><small>${esc(t("f_body"))}</small><b>${esc(c.body || "–")}</b></div>
          <div><small>${esc(t("f_fuel"))}</small><b>${esc(c.fuel || "–")}</b></div>
          <div class="wide"><small>${esc(t("f_location"))}</small><b>${esc([c.zip, c.location_text].filter(Boolean).join(" ") || "–")}</b>
            <small style="margin-top:2px">${c.dist_km != null ? esc(t("km_away", { n: c.dist_km })) : esc(t("unknown"))}</small></div>
          <div><small>${esc(t("f_seller"))}</small><b>${esc(c.seller_type === "privat" ? t("private") : c.seller_type ? t("dealer") : "–")}</b></div>
          <div><small>${esc(t("f_source"))}</small><b>${esc(c.source || "–")}</b></div>
          <div><small>${esc(t("f_seen"))}</small><b class="num">${esc(fmtDate(c.first_seen, true))}</b></div>
          <div><small>${esc(t("f_checked"))}</small><b class="num">${esc(c.last_checked ? ago(c.last_checked) : "–")}</b></div>
          <div><small>${esc(t("f_score"))}</small><b class="num">${esc(c.score ?? "–")}</b></div>
        </div></section>

        <section class="box"><h3>${esc(t("labels"))}</h3><div class="label-edit">
          ${st.data.labels.map(l => { const on = myLabels.includes(l.id); return `<button class="label-toggle${on ? " on" : ""}" data-lab="${l.id}" style="${on ? `background:${esc(l.color)};border-color:${esc(l.color)}` : ""}" ${canWrite() ? "" : "disabled"}>${esc(labelName(l))}</button>`; }).join("")}
          ${canWrite() ? `<button class="label-toggle" id="newlab">＋ ${esc(t("new_label"))}</button>` : ""}</div></section>

        <section class="box"><h3>${esc(t("notes"))}</h3>
          ${comments.map(cm => `<div class="comment"><small>${esc(nameOf(cm.user_id))} · ${esc(fmtDate(cm.created_at, true))}${cm.user_id === me().user_id ? ` · <button class="linkbtn" style="margin:0;font-size:12px" data-delc="${cm.id}">${esc(t("delete"))}</button>` : ""}</small>${esc(cm.body)}</div>`).join("") || ""}
          ${canWrite() ? `<form class="comment-form" id="cform"><input class="input" id="ctext" placeholder="${esc(t("add_note"))}" maxlength="2000"><button class="btn btn-primary" type="submit">${esc(t("send"))}</button></form>` : ""}</section>

        <section class="box"><h3>${esc(t("description"))}</h3>
          ${x.description == null ? `<div class="desc" style="color:var(--muted)">…</div>` :
            `<div class="desc${st.detail.descOpen ? "" : " clamp"}" id="desc">${highlight(x.description || "–")}</div>
             <button class="linkbtn" id="dmore" hidden>${esc(st.detail.descOpen ? t("show_less") : t("show_more"))}</button>`}
        </section>

        ${legacy ? `<section class="box"><h3>${esc(t("legacy"))}</h3><div class="desc">${esc([legacy.known_issues, legacy.notes, legacy.open_questions, legacy.research_assessment].filter(Boolean).join("\n\n"))}</div></section>` : ""}

        ${evs.length ? `<section class="box"><h3>${esc(t("history"))}</h3><ul class="timeline">${evs.map(e => `<li><time class="num">${esc(fmtDate(e.at, true))}</time><span>${esc(eventText(e))}</span></li>`).join("")}</ul></section>` : ""}

        ${c.potential ? "" : `<button class="btn btn-block hidesim" id="hidesim">🚫 ${esc(t("hide_similar"))}</button>`}
        <div class="d-actions">
          ${canWrite() ? `<button class="btn" id="arch">${esc(c.archived ? t("unarchive_car") : t("archive_car"))}</button>` : ""}
          ${navigator.share && url ? `<button class="btn" id="share">${esc(t("share"))}</button>` : ""}
        </div>
      </div>`;
    el.scrollTop = scroll;
    el.querySelector("#dback").onclick = () => closeDetail();
    const gal = el.querySelector("#gal"), gc = el.querySelector("#gc");
    if (gal && gc) gal.onscroll = () => { gc.textContent = `${Math.round(Math.abs(gal.scrollLeft) / gal.clientWidth) + 1} / ${imgs.length}`; };
    el.querySelectorAll("[data-rate]").forEach(b => b.onclick = () => rate(c.id, Number(b.dataset.rate) === myR ? null : Number(b.dataset.rate)).then(() => drawDetail(true)));
    el.querySelectorAll("[data-lab]").forEach(b => b.onclick = () => toggleLabel(c.id, Number(b.dataset.lab)));
    const nl = el.querySelector("#newlab"); if (nl) nl.onclick = () => labelEditor(null, (l) => toggleLabel(c.id, l.id, true));
    const plb = el.querySelector("#plbtn"); if (plb) plb.onclick = () => playlistPicker(c);
    const cf = el.querySelector("#cform"); if (cf) cf.onsubmit = (e) => { e.preventDefault(); const v = el.querySelector("#ctext").value.trim(); if (v) addComment(c.id, v); };
    el.querySelectorAll("[data-delc]").forEach(b => b.onclick = () => delComment(Number(b.dataset.delc)));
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
    const ic = el.querySelector("#impclear"); if (ic) ic.onclick = () => impress(c.id, null).then(() => drawDetail(true));
    const ar = el.querySelector("#arch"); if (ar) ar.onclick = () => archive(c.id, !c.archived);
    const hs = el.querySelector("#hidesim"); if (hs) hs.onclick = () => hideSimilar(c);
    const sh = el.querySelector("#share"); if (sh) sh.onclick = () => navigator.share({ title: carTitle(c), url }).catch(() => { });
  }

  // ---------------- "Solche Autos ausblenden" (aus der Detailansicht) ----------------
  // Ein Tipp blendet alle Autos mit diesem Motor bzw. dieser Baureihe aus – mit "Rückgängig".
  // Steht man gerade in "Meine Ansicht", wird die gespeicherte Ansicht gleich mit angepasst.
  function hideSimilar(c) {
    const opts = [];
    const visible = (pred) => st.data.cars.filter(x => inBase(x, "all") && pred(x)).length;
    if (c.engine_group) opts.push(["hideEngines", c.engine_group, t("hide_engine", { x: groupName(c.engine_group) }), visible(x => x.engine_group === c.engine_group), groupName(c.engine_group)]);
    const bg = baseGroup(c.engine_group);
    if (bg !== c.engine_group) opts.push(["hideEngines", bg, t("hide_engine", { x: t("all_of", { x: bg }) }), visible(x => baseGroup(x.engine_group) === bg), t("all_of", { x: bg })]);
    const m = modelOf(c);
    if (!/_other$/.test(m)) opts.push(["hideModels", m, t("hide_model", { x: modelName(m) }), visible(x => modelOf(x) === m), modelName(m)]);
    if (st.filters.make === "all") {
      const fam = famOf(c);
      opts.push(["make", fam === "bmw" ? "vag" : "bmw", t(fam === "bmw" ? "hide_make_bmw" : "hide_make_vag"), visible(x => famOf(x) === fam), fam === "bmw" ? "BMW" : t("make_vag")]);
    }
    sheet(`<h2>${esc(t("hide_title"))}</h2><p class="sheet-hint">${esc(t("hide_hint"))}</p>
      <div class="hide-opts">${opts.map(([, , label, n], i) => `<button class="btn btn-block hide-opt" data-i="${i}"><span>${esc(label)}</span><small>${esc(t("cars_count", { n }))}</small></button>`).join("")}</div>
      <div class="d-actions"><button class="btn" id="hc">${esc(t("cancel"))}</button></div>`, (el, close) => {
      el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
        const [k, v, , , label] = opts[Number(b.dataset.i)];
        const before = normFilters(st.filters), wasView = inMyView(), viewBefore = st.prefs.view || null;
        if (k === "make") st.filters.make = v;
        else if (!st.filters[k].includes(v)) st.filters[k] = k === "hideEngines" ? expandGroups(st.filters[k].concat([v])) : st.filters[k].concat([v]);
        if (k === "hideEngines" && (st.playlist === v || expandGroups([v]).includes(st.playlist))) { st.playlist = "all"; localStorage.setItem("g2-playlist", "all"); }
        saveFilters();
        if (wasView) savePrefs({ view: normFilters(st.filters) }, true);
        close(); closeDetail(); st.swipeQueue = null; render();
        toast(t("hidden_done", { x: label }), {
          label: t("undo"), fn: () => {
            st.filters = before; saveFilters();
            if (wasView) savePrefs({ view: viewBefore }, true);
            st.swipeQueue = null; render();
          },
        });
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
          ${safeUrl(a.url) ? `<a class="btn btn-sm" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">${esc(t("open_short"))} ↗</a>` : ""}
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

  // ---------------- Geschmacks-Modell ("Für dich") ----------------
  // Lernt aus Eindrücken (Swipen) und Bewertungen, welche Merkmale dir gefallen.
  // Merkmale: Motor, Baureihe, Karosserie, Preisband, km-Band, Umkreis, Marke, Zustand-Labels.
  const IMP_WEIGHT = { "-1": -1, "1": 1, "2": 2 };
  const PRIOR = { M54B30: 0.35, M57D30O1: 0.29, M57D30O0: 0.25, M57D30O2: 0.23, M57D30U2: 0.23, M57D25O1: 0.17, M57D25O0: 0.15, M43: 0.18, M54B25: 0.14, M54B22: 0.05, M47: -0.02, VW16: -0.08, VW18T: -0.04 };
  const RATE_WEIGHT = { 5: 2.5, 4: 1.5, 3: 0.3, 2: -1, 1: -2 };
  function bodyClass(c) {
    const b = `${c.body || ""} ${c.title || ""}`.toLowerCase();
    if (/compact|kompakt|\b31[68]ti\b|\b325ti\b/.test(b)) return "compact";
    if (/touring|kombi|variant|avant|combi/.test(b)) return "touring";
    if (/cabrio/.test(b)) return "cabrio";
    if (/coup/.test(b)) return "coupe";
    if (/\b[35]\d{2}\s?c[id]\b/.test(`${b} ${String(c.variant || "").toLowerCase()}`)) return "coupe";   // 330ci, 320cd
    return "limo";
  }
  function features(c) {
    const f = [];
    if (c.engine_group) { f.push("g:" + c.engine_group); if (baseGroup(c.engine_group) !== c.engine_group) f.push("g:" + baseGroup(c.engine_group)); }
    if (c.series) f.push("s:" + c.series);
    f.push("b:" + bodyClass(c));
    const p = c.price_eur;
    if (p != null) f.push("p:" + (p <= 2000 ? "lo" : p <= 3000 ? "mid" : p <= 4000 ? "hi" : "xhi"));
    const km = c.mileage_km;
    if (km != null) f.push("k:" + (km < 180000 ? "lo" : km < 260000 ? "mid" : "hi"));
    if (c.zone) f.push("z:" + c.zone);
    if (c.make) f.push("m:" + c.make.toLowerCase());
    (c.auto_labels || []).forEach(l => { if (l.tone === "bad" || l.tone === "good" || l.key === "abgemeldet") f.push("l:" + l.key + ":" + l.tone); });
    return f;
  }
  function prefModel(uid) {
    const signal = {};
    const add = (id, v) => { signal[id] = (signal[id] || 0) + v; };
    st.data.impressions.forEach(i => { if (i.user_id === uid) add(i.car_id, IMP_WEIGHT[i.value] || 0); });
    st.data.ratings.forEach(r => add(r.car_id, (RATE_WEIGHT[r.rating] || 0) * (r.user_id === uid ? 1 : 0.3)));
    const sum = {}, n = {};
    for (const id in signal) {
      const c = st.idx.car[id]; if (!c) continue;
      features(c).forEach(k => { sum[k] = (sum[k] || 0) + signal[id]; n[k] = (n[k] || 0) + 1; });
    }
    const w = {};
    for (const k in sum) w[k] = sum[k] / (n[k] + 3);   // geglättet: wenige Signale zählen wenig
    return { w, count: Object.keys(signal).length };
  }
  function affinity(c, model) {
    let a = 0; const parts = [];
    features(c).forEach(k => { const v = model.w[k] || 0; a += v; if (v > 0.15) parts.push([k, v]); });
    parts.sort((x, y) => y[1] - x[1]);
    return { a, top: parts.slice(0, 2).map(p => p[0]) };
  }
  const offerOf = (c) => c.offer_score ?? c.score ?? 50;
  function reasonText(c, top) {
    const out = [];
    top.forEach(k => {
      const [kind, val] = k.split(":");
      if (kind === "g") out.push(t("why_engine", { x: t("group_" + val) !== "group_" + val ? t("group_" + val) : val }));
      else if (kind === "s") out.push(val);
      else if (kind === "b") out.push(t("body_" + val));
      else if (kind === "p") out.push(t("why_price_" + val));
      else if (kind === "z") out.push(val === "A" ? t("why_near") : "");
      else if (kind === "m") out.push(val.toUpperCase() === "BMW" ? "BMW" : val);
    });
    const r = out.filter(Boolean);
    return r.slice(0, 3).join(" · ");
  }
  function rng(seed) { // Mulberry32: reproduzierbarer Zufall je "Mischung"
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }
  function forYouList() {
    const uid = me().user_id;
    const model = prefModel(uid);
    const rand = rng(st.fySeed);
    const learned = Math.min(1, model.count / 25);            // je mehr Signale, desto mehr zählt der Geschmack
    const out = [];
    st.data.cars.forEach(c => {
      if (!inBase(c, "all") || c.severe) return;
      const myR = myRating(c.id), imp = myImpression(c.id);
      if (myR != null && myR <= 2) return;
      const af = affinity(c, model);
      // Vorwissen: deine Motor-Prioritäten zählen, solange noch wenig gelernt ist
      const prior = PRIOR[c.engine_group] ?? -0.1;
      let w = offerOf(c) / 100 + (1 - learned * 0.6) * prior + learned * 0.55 * Math.tanh(af.a) + (isNew(c) ? 0.12 : 0);
      if (myR != null && myR >= 4) w -= 0.25;                   // kennst du schon
      if (imp === -1) w -= 0.35;
      if (imp === 2) w += 0.15;
      const u = Math.max(1e-9, rand());
      const key = w + 0.13 * -Math.log(-Math.log(u));          // Gumbel-Rauschen = gewichteter Zufall
      out.push({ c, key, why: reasonText(c, af.top) });
    });
    return out.sort((a, b) => b.key - a.key);
  }
  function renderForYou() {
    const view = document.getElementById("view");
    const list = forYouList();
    const shown = list.slice(0, st.fyCount);
    const model = canWrite() ? prefModel(me().user_id) : { count: 0 };
    view.innerHTML = `<header class="top"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div>
        <div class="top-meta">${liveHtml()}</div>
        <button class="icon-btn" id="shuffle" style="margin-inline-start:8px;width:38px;height:38px;font-size:18px" aria-label="${esc(t("reshuffle"))}" title="${esc(t("reshuffle"))}">↻</button></div>
        <div class="fy-sub">${esc(canWrite() ? (model.count < 10 ? t("fy_learning", { n: model.count }) : t("fy_learned", { n: model.count })) : t("fy_readonly"))}</div>
        ${canWrite() ? `<button class="btn btn-sm fy-swipe" id="fy-swipe">👆 ${esc(t("imp_go"))} <span class="cnt">${st.data.cars.filter(c => inBase(c, "unrated") && myRating(c.id) == null && myImpression(c.id) == null).length}</span></button>` : ""}
        ${filterBarHtml((f) => st.data.cars.filter(c => inBase(c, "all", st.radius, f) && !c.severe).length,
          (m) => st.data.cars.filter(c => inBase(c, "all", m) && !c.severe).length)}</header>
      <main class="content">
        ${showPushHint() ? `<div class="push-hint"><div class="ph-ic">🔔</div><div class="ph-tx"><b>${esc(t("push_hint_t"))}</b><span>${esc(t("push_hint_x"))}</span></div>
          <button class="btn btn-sm btn-primary" id="ph-go">${esc(t("push_setup"))}</button><button class="ph-x" id="ph-x" aria-label="${esc(t("close"))}">×</button></div>` : ""}
        ${shown.map(({ c, why }) => fyCardHtml(c, why)).join("") || `<div class="empty-state">—</div>`}
        ${list.length > shown.length ? `<button class="btn btn-block" id="fymore">${esc(t("show_more"))}</button>` : ""}
        ${farSectionHtml(farPicks(c => myRating(c.id) == null || myRating(c.id) >= 3).slice(0, 8))}
      </main>`;
    bindRadius(view, renderForYou);
    bindFilterBar(view, renderForYou);
    view.querySelector("#shuffle").onclick = () => { st.fySeed = (Math.random() * 1e9) | 0; st.fyCount = 20; renderForYou(); window.scrollTo(0, 0); };
    const more = view.querySelector("#fymore"); if (more) more.onclick = () => { st.fyCount += 20; const y = window.scrollY; renderForYou(); window.scrollTo(0, y); };
    view.querySelectorAll(".fy-card, .card").forEach(el => el.onclick = () => openDetail(el.dataset.id));
    const fsw = view.querySelector("#fy-swipe"); if (fsw) fsw.onclick = () => switchTab("swipe");
    const phg = view.querySelector("#ph-go"); if (phg) phg.onclick = () => openPush();
    const phx = view.querySelector("#ph-x"); if (phx) phx.onclick = () => { savePrefs({ push_hint: 1 }, true); renderForYou(); };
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
  function fyCardHtml(c, why) {
    const imgs = (c.images || []).map(safeUrl).filter(Boolean);
    return `<article class="fy-card" data-id="${esc(c.id)}">
      <div class="fy-photo">${imgs[0] ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(imgs[0])}" alt="">` : ""}
        <div class="raters">${raterDots(c)}</div>
        <div class="fy-grad"></div>
        <div class="fy-info"><h3>${esc(carTitle(c))}</h3>
          <div class="row"><b class="num">${esc(fmtPrice(c.price_eur))}</b>${engineChip(c)}<span class="num">${esc(fmtKm(c.mileage_km))}</span><span class="num">${esc(c.year || "")}</span><span class="num">${c.dist_km != null ? esc(c.dist_km + " km") : ""}</span></div></div></div>
      <div class="fy-bottom">${why ? `<div class="fy-why">✦ ${esc(why)}</div>` : ""}
        <div class="tags">${farTag(c)}${dealHtml(c)}${tagsHtml(c, 5)}</div></div></article>`;
  }

  // ---------------- Eindruck (Swipen) ----------------
  // Kein Urteil, nur ein erster Eindruck – trainiert "Für dich". Bewerten bleibt in der Detailansicht.
  const myImpression = (id) => { const r = (st.idx.imp[id] || {})[me().user_id]; return r ? r.value : null; };
  function buildSwipeQueue() {
    const model = prefModel(me().user_id);
    const rand = rng((Math.random() * 1e9) | 0);
    st.swipeQueue = st.data.cars.filter(c => inBase(c, "unrated") && myRating(c.id) == null && myImpression(c.id) == null)
      .map(c => ({ id: c.id, k: offerOf(c) / 100 + (PRIOR[c.engine_group] ?? -0.1) + 0.4 * Math.tanh(affinity(c, model).a) + 0.25 * -Math.log(-Math.log(Math.max(1e-9, rand()))) }))
      .sort((a, b) => b.k - a.k).map(x => x.id);
  }
  function pendingSwipe() { return st.swipeQueue.filter(id => myRating(id) == null && myImpression(id) == null && !st.skipped.has(id)); }
  function renderSwipe() {
    if (!st.swipeQueue) buildSwipeQueue();
    const view = document.getElementById("view");
    const ids = pendingSwipe().slice(0, 2);
    const done = st.data.impressions.filter(i => i.user_id === me().user_id).length;
    view.innerHTML = `<header class="top"><div class="top-row"><button class="backlink" id="swback">‹ ${esc(t("tab_foryou"))}</button>
        <div class="top-meta">${esc(t("imp_count", { n: done }))}</div></div>
        <div class="fy-sub">${esc(t("imp_hint"))}</div>
        ${filterBarHtml((f) => st.data.cars.filter(c => inBase(c, "unrated", st.radius, f) && myRating(c.id) == null && myImpression(c.id) == null).length,
          (m) => st.data.cars.filter(c => inBase(c, "unrated", m) && myRating(c.id) == null && myImpression(c.id) == null).length)}</header>
      <main class="content" style="padding-bottom:0">
        ${ids.length ? `<div class="swipe-wrap">${ids.slice().reverse().map((id, i) => swipeCardHtml(st.idx.car[id], i === 0 && ids.length > 1)).join("")}</div>
        <div class="swipe-buttons">
          <button class="sbtn" data-v="-1" style="color:var(--r1)" aria-label="${esc(t("imp_no"))}">👎</button>
          <button class="sbtn small" data-v="skip" style="color:var(--muted)" aria-label="${esc(t("imp_skip"))}">⏭</button>
          <button class="sbtn" data-v="1" style="color:var(--r4)" aria-label="${esc(t("imp_yes"))}">👍</button>
          <button class="sbtn small" data-v="2" style="color:var(--r5)" aria-label="${esc(t("imp_top"))}">🔥</button>
          <button class="sbtn small" id="undo" style="color:var(--muted)" ${st.undo.length ? "" : "disabled"} aria-label="${esc(t("undo"))}">↶</button>
        </div><div class="swipe-hint">${esc(t("swipe_hint"))}</div>` : `<div class="empty-state">${esc(t("swipe_empty"))}</div>`}
      </main>`;
    bindRadius(view, renderSwipe);
    bindFilterBar(view, renderSwipe);
    view.querySelector("#swback").onclick = () => switchTab("foryou");
    if (!ids.length) return;
    const top = view.querySelector(".swipe-card:last-child");
    attachSwipe(top, ids[0]);
    view.querySelectorAll("[data-v]").forEach(b => b.onclick = () => commitSwipe(ids[0], b.dataset.v === "skip" ? "skip" : Number(b.dataset.v), top));
    view.querySelector("#undo").onclick = async () => {
      const u = st.undo.pop(); if (!u) return;
      if (u.skip) st.skipped.delete(u.id); else await impress(u.id, u.prev);
      st.swipeQueue = st.swipeQueue.filter(x => x !== u.id); st.swipeQueue.unshift(u.id);
      renderSwipe();
    };
  }
  function swipeCardHtml(c, behind) {
    const imgs = (c.images || []).map(safeUrl).filter(Boolean).slice(0, 8);
    const d = priceDelta(c);
    return `<div class="swipe-card${behind ? " behind" : ""}" data-id="${esc(c.id)}" data-img="0">
      <div class="swipe-photo">${imgs.length ? `<img src="${esc(imgs[0])}" referrerpolicy="no-referrer" alt="">` : ""}
        ${imgs.length > 1 ? `<div class="bars">${imgs.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>` : ""}
        <div class="grad"></div>
        <div class="info"><h2>${esc(carTitle(c))}</h2>
          <div class="row"><b class="num" style="font-size:19px">${esc(fmtPrice(c.price_eur))}</b>${d < 0 ? `<span class="down num">↓ ${esc(fmtNum(-d))} €</span>` : ""}
            ${engineChip(c)}<span class="num">${esc(fmtKm(c.mileage_km))}</span><span class="num">${esc(c.year || "")}</span><span class="num">${c.dist_km != null ? esc(c.dist_km + " km") : ""}</span></div></div>
        <div class="stamp-big yes">${esc(t("imp_yes"))}</div><div class="stamp-big no">${esc(t("imp_no"))}</div><div class="stamp-big top">${esc(t("imp_top"))}</div>
      </div>
      <div class="swipe-bottom"><div class="tags">${farTag(c)}${dealHtml(c)}${tagsHtml(c, 6)}</div>
        <div class="snip">${esc((c.title || "").slice(0, 140))}</div></div></div>`;
  }
  function attachSwipe(card, id) {
    const c = st.idx.car[id];
    const imgs = (c.images || []).map(safeUrl).filter(Boolean).slice(0, 8);
    let sx = 0, sy = 0, dx = 0, dy = 0, dragging = false, moved = false;
    const yes = card.querySelector(".stamp-big.yes"), no = card.querySelector(".stamp-big.no"), topS = card.querySelector(".stamp-big.top");
    const rtl = document.documentElement.dir === "rtl";
    card.addEventListener("pointerdown", (e) => { dragging = true; moved = false; sx = e.clientX; sy = e.clientY; card.setPointerCapture(e.pointerId); card.style.transition = "none"; });
    card.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      dx = e.clientX - sx; dy = e.clientY - sy;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
      const ddx = rtl ? -dx : dx;
      yes.style.opacity = Math.max(0, Math.min(1, ddx / 110));
      no.style.opacity = Math.max(0, Math.min(1, -ddx / 110));
      topS.style.opacity = Math.max(0, Math.min(1, -dy / 120)) * (Math.abs(dx) < 80 ? 1 : 0);
    });
    const end = (e) => {
      if (!dragging) return; dragging = false;
      card.style.transition = "transform .25s ease";
      const ddx = rtl ? -dx : dx;
      if (!moved) {
        const r = card.getBoundingClientRect();
        if (e.clientY - r.top > r.height * 0.68) { openDetail(id); }
        else if (imgs.length > 1) {
          let i = Number(card.dataset.img);
          i = (e.clientX - r.left > r.width / 2) ? Math.min(imgs.length - 1, i + 1) : Math.max(0, i - 1);
          card.dataset.img = i;
          card.querySelector(".swipe-photo img").src = imgs[i];
          card.querySelectorAll(".bars i").forEach((b, j) => b.classList.toggle("on", j === i));
        }
        card.style.transform = ""; return;
      }
      if (ddx > 110) commitSwipe(id, 1, card);
      else if (ddx < -110) commitSwipe(id, -1, card);
      else if (dy < -120 && Math.abs(dx) < 80) commitSwipe(id, 2, card);
      else { card.style.transform = ""; yes.style.opacity = no.style.opacity = topS.style.opacity = 0; }
      dx = dy = 0;
    };
    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
  }
  async function impress(carId, value) {
    const uid = me().user_id;
    const prev = myImpression(carId);
    st.data.impressions = st.data.impressions.filter(i => !(i.car_id === carId && i.user_id === uid));
    if (value != null) st.data.impressions.push({ car_id: carId, user_id: uid, value, at: new Date().toISOString() });
    buildIndex();
    try { await S.setImpression(carId, value); } catch (e) { fail(e); }
    return prev;
  }
  async function commitSwipe(id, v, card) {
    const rtl = document.documentElement.dir === "rtl";
    if (card) {
      card.style.transition = "transform .28s ease, opacity .28s";
      const dir = v === "skip" ? 0 : v > 0 ? 1 : -1;
      card.style.transform = v === 2 ? "translateY(-120%)" : dir ? `translateX(${(rtl ? -dir : dir) * 140}%) rotate(${dir * 18}deg)` : "scale(.85)";
      card.style.opacity = "0";
    }
    if (v === "skip") { st.skipped.add(id); st.undo.push({ id, skip: true }); }
    else { const prev = await impress(id, v); st.undo.push({ id, prev }); }
    if (st.undo.length > 30) st.undo.shift();
    setTimeout(renderSwipe, 240);
  }

  // ---------------- Neuigkeiten ----------------
  // Neuigkeiten passend zu den eigenen Filtern: Marke, ausgeblendete Motoren und Baureihen
  // (Bewertungen und Notizen der anderen erscheinen immer)
  const feedOk = (c) => {
    if (st.feedAll) return true;
    const f = st.filters;
    return (f.make === "all" || famOf(c) === f.make) && !f.hideEngines.includes(c.engine_group || "none") && !f.hideModels.includes(modelOf(c));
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
        <div class="tx"><b>${esc(carTitle(c))} · <span class="num">${esc(fmtPrice(c.price_eur))}</span></b><span>${esc(line)}</span></div></div>`;
    });
    view.innerHTML = `<header class="top"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="seg feedseg"><button data-fa="0" class="${st.feedAll ? "" : "on"}">${esc(t("feed_mine"))}</button><button data-fa="1" class="${st.feedAll ? "on" : ""}">${esc(t("feed_all"))}</button></div></header>
      <main class="content">${html || `<div class="empty-state">${esc(t("feed_empty"))}</div>`}</main>`;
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
      cars: cars.filter(c => inBase(c, "unrated") && !c.severe && myRating(c.id) == null) });   // Arbeitsliste: mit deinen Filtern
    D.push({ key: "problems", kind: "auto", name: t("problems"), color: "var(--bad)", hint: t("pl_problems_hint"),
      cars: cars.filter(c => plVisible(c) && c.severe && !c.archived && !isGone(c) && (c.eligible || c.manual)) });
    D.push({ key: "archive", kind: "auto", name: t("archive"), color: "var(--faint)", hint: t("pl_archive_hint"),
      cars: cars.filter(c => plVisible(c) && (c.archived || isGone(c))) });
    const eng = [];
    GROUPS.forEach(g => { if (g === M57_VARIANTS[0]) eng.push("M57"); eng.push(g); });
    eng.forEach(g => {
      const list = cars.filter(c => plActive(c) && !c.severe && (c.engine_group === g || (GROUP_ALIAS[g] || []).includes(c.engine_group)));
      if (list.length) D.push({ key: g, kind: "engine", name: groupName(g), color: GROUP_COLOR[g], sub: GROUP_SUB[g] || "", cars: list });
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
    const defs = playlistDefs();
    const def = st.pl && defs.find(d => d.key === st.pl);
    if (st.pl && !def) st.pl = null;
    const head = `<div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>`;
    if (def) {
      const cars = sortCars(def.cars);
      const sorts = [["offer", t("sort_offer")], ["score", t("sort_score")], ["new", t("sort_new")], ["price", t("sort_price")], ["dist", t("sort_dist")], ["km", t("sort_km")]];
      view.innerHTML = `<header class="top">${head}
          <div class="pl-head"><button class="backlink" id="plback">‹ ${esc(t("tab_playlists"))}</button>
            <h2><i class="dot" style="background:${esc(def.color)}"></i>${esc(def.name)} <span class="cnt">${cars.length}</span>
              ${def.kind === "user" && canWrite() ? `<button class="linkbtn" id="pledit">✎ ${esc(t("rename"))}</button>` : ""}</h2>
            <p>${esc(def.hint || (def.sub ? def.sub + " · " : "") + t("pl_nofilter"))}</p></div>
          <div class="sortrow"><span>${esc(t("cars_count", { n: cars.length }))}</span>
            <select id="plsort" aria-label="${esc(t("sort"))}">${sorts.map(([k, l]) => `<option value="${k}"${st.sort === k ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></div></header>
        <main class="content"><div id="list">${cars.length ? cars.map(c => cardHtml(c)).join("") : `<div class="empty-state">${esc(t(def.kind === "user" ? "pl_empty" : "no_cars"))}</div>`}</div></main>`;
      view.querySelector("#plback").onclick = () => { st.pl = null; renderPlaylists(); window.scrollTo(0, 0); };
      view.querySelector("#plsort").onchange = (e) => { st.sort = e.target.value; localStorage.setItem("g2-sort2", st.sort); renderPlaylists(); };
      const pe = view.querySelector("#pledit"); if (pe) pe.onclick = () => labelEditor(def.label);
      view.querySelector("#list").onclick = (e) => { const a = e.target.closest(".card"); if (a) openDetail(a.dataset.id); };
      return;
    }
    const thumbs = (cars) => cars.filter(c => !c.archived && !isGone(c)).map(firstImg).filter(Boolean).slice(0, 3);
    const tile = (d) => { const im = thumbs(d.cars); return `<button class="pl-tile" data-pl="${esc(d.key)}" style="--pl:${esc(d.color)}">
        <div class="pl-imgs">${im.length ? im.map(u => `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(u)}" alt="">`).join("") : `<div class="pl-noimg">📂</div>`}</div>
        <div class="pl-name">${esc(d.name)}</div><div class="pl-n">${esc(t("cars_count", { n: d.cars.length }))}</div></button>`; };
    const row = (d) => `<button class="pl-row" data-pl="${esc(d.key)}"><i class="dot" style="background:${esc(d.color)}"></i>
        <span class="pl-rn">${esc(d.name)}${d.sub ? `<small><bdi dir="ltr">${esc(d.sub)}</bdi></small>` : ""}</span><span class="cnt">${d.cars.length}</span><b>›</b></button>`;
    const user = defs.filter(d => d.kind === "user"), auto = defs.filter(d => d.kind === "auto"), eng = defs.filter(d => d.kind === "engine");
    view.innerHTML = `<header class="top">${head}<div class="pl-head"><h2>📂 ${esc(t("tab_playlists"))}</h2><p>${esc(t("pl_intro"))}</p></div></header>
      <main class="content">
        <div class="section-title">${esc(t("pl_yours"))}</div>
        <div class="pl-grid">${user.map(tile).join("")}${canWrite() ? `<button class="pl-tile pl-new" id="plnew"><div class="pl-imgs"><div class="pl-noimg">＋</div></div><div class="pl-name">${esc(t("new_label"))}</div><div class="pl-n">${esc(t("pl_new_hint"))}</div></button>` : ""}</div>
        ${!user.length && !canWrite() ? `<div class="empty-state">${esc(t("pl_none_yet"))}</div>` : ""}
        <div class="section-title">${esc(t("pl_auto"))}</div><div class="pl-rows">${auto.map(row).join("")}</div>
        <div class="section-title">${esc(t("pl_engines"))}</div><div class="pl-rows">${eng.map(row).join("")}</div>
      </main>`;
    view.querySelectorAll("[data-pl]").forEach(b => b.onclick = () => { st.pl = b.dataset.pl; renderPlaylists(); window.scrollTo(0, 0); });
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

  // ---------------- Reiter "Potenzial" ----------------
  // Elmasrys Ideen außerhalb der Suchkriterien: eingereichte Links mit "Nur in Potenzial".
  // Diese Autos erscheinen nur hier (nicht in Für dich, Top, Eindruck, Neu, Archiv, Push).
  function renderPotential() {
    const view = document.getElementById("view");
    const nameOf = (uid) => (S.members.find(m => m.user_id === uid) || {}).name || "";
    const all = st.data.cars.filter(c => c.potential).sort((a, b) => (b.first_seen || "").localeCompare(a.first_seen || ""));
    const act = all.filter(c => !c.archived && !isGone(c)), old = all.filter(c => c.archived || isGone(c));
    const card = (c) => {
      const by = nameOf(c.submitted_by);
      const meta = [by ? t("pot_by", { n: by }) : "", c.first_seen ? fmtDate(c.first_seen, true) : ""].filter(Boolean).join(" · ");
      return cardHtml(c).replace('<div class="tags">', `<div class="pot-by">💡 ${esc(meta)}</div><div class="tags">`);
    };
    view.innerHTML = `<header class="top"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${liveHtml()}</div></div>
        <div class="pot-head"><h2>💡 ${esc(t("pot_title"))} <span class="cnt">${act.length}</span></h2><p>${esc(t("pot_hint"))}</p></div></header>
      <main class="content"><div id="list">${act.length ? act.map(card).join("") : `<div class="empty-state">${esc(t(canWrite() ? "pot_empty" : "pot_empty_ro"))}</div>`}</div>
        ${old.length ? `<details class="pot-old"><summary>${esc(t("pot_old", { n: old.length }))}</summary><div class="list">${old.map(card).join("")}</div></details>` : ""}</main>`;
    view.querySelectorAll(".card").forEach(a => a.onclick = () => openDetail(a.dataset.id));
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
    view.innerHTML = `<header class="top"><div class="top-row"><div class="brand">GARAGE<span>/</span>02</div><div class="top-meta">${esc(me().name)}${canWrite() ? "" : " · " + esc(t("read_only"))}</div></div></header>
      <main class="content">
        <section class="box"><h3>${esc(t("profile_title"))}</h3>
          <div class="plines">${profileLines(currentProfile()).map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")}</div>
          <button class="btn ${canWrite() ? "btn-primary" : ""} btn-block" id="prof" style="margin-top:10px">${esc(canWrite() ? t("profile_edit") : t("profile_view"))}</button></section>
        <section class="box" id="push-box"><h3>🔔 ${esc(t("push_title"))}</h3><p class="box-hint">${esc(t("push_box_hint"))}</p>
          <div class="push-state${st.pushSub ? " on" : ""}">${esc(st.pushSub ? t("push_on_here") : t("push_off_here"))}</div>
          <button class="btn btn-block${st.pushSub ? "" : " btn-primary"}" id="push-open">${esc(st.pushSub ? t("push_settings") : t("push_setup"))}</button></section>
        <section class="box"><h3>★ ${esc(t("myview"))}</h3>${(() => {
          const mv = myView();
          if (!mv) return `<p class="box-hint">${esc(t("myview_none"))}</p><button class="btn btn-block" id="mv-open">${esc(t("myview_setup"))}</button>`;
          const saved = st.filters; st.filters = mv; const chips = activeChips(); st.filters = saved;
          const make = mv.make === "bmw" ? "BMW" : mv.make === "vag" ? t("make_vag") : t("all");
          return `<div class="plines"><div><b>${esc(t("f_make"))}</b><span>${esc(make)}</span></div>
            ${chips.length ? `<div><b>${esc(t("filters"))}</b><span>${esc(chips.map(c => c[1]).join(" · "))}</span></div>` : ""}</div>
            <div class="d-actions" style="margin-top:10px"><button class="btn" id="mv-del">${esc(t("delete"))}</button>
              <button class="btn btn-primary" id="mv-load">${esc(inMyView() ? t("myview_edit") : t("myview_load"))}</button></div>`;
        })()}</section>
        <section class="box"><h3>${esc(t("help"))}</h3><p class="box-hint">${esc(t("tour_again_hint"))}</p>
          <button class="btn btn-block" id="tour-again">▶ ${esc(t("tour_again"))}</button></section>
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
        ${canWrite() ? `<section class="box"><h3>${esc(t("manage_labels"))}</h3>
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
    view.querySelector("#prof").onclick = openProfile;
    view.querySelector("#tour-again").onclick = () => startTour();
    view.querySelector("#push-open").onclick = () => openPush();
    const goFilter = () => { switchTab("foryou"); openFilters(); };
    const mvo = view.querySelector("#mv-open"); if (mvo) mvo.onclick = goFilter;
    const mvl = view.querySelector("#mv-load");
    if (mvl) mvl.onclick = () => {
      if (inMyView()) return goFilter();
      st.filters = myView(); saveFilters(); st.swipeQueue = null; switchTab("foryou"); toast(t("myview_loaded"));
    };
    const mvd = view.querySelector("#mv-del");
    if (mvd) mvd.onclick = () => { if (confirm(t("myview_del_q"))) { savePrefs({ view: null }, true); renderMore(); } };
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
  const APP_VERSION = "g2-v20";   // gleich wie VERSION in sw.js – nur für die Diagnose-Zeile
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
          <div class="tchips" id="pu-eng">${GROUPS.map(g => { const on = p.engines.includes(g); return `<button class="tchip${on ? "" : " off"}" data-g="${g}">
            <i class="mk" ${on ? `style="background:${GROUP_COLOR[g]}"` : ""}>${on ? "✓" : "✕"}</i><span class="tl">${esc(groupName(g))}${GROUP_SUB[g] ? `<small><bdi dir="ltr">${esc(GROUP_SUB[g])}</bdi></small>` : ""}</span></button>`; }).join("")}</div>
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
      el.querySelector("#pu-close").onclick = () => { $sheet.innerHTML = ""; if (st.tab === "more" || st.tab === "foryou") render(); };
      el.querySelector("#pu-save").onclick = () => {
        savePrefs({ push: Object.assign({}, st.prefs.push || {}, p) }, true);
        $sheet.innerHTML = ""; toast(t("push_saved"));
        if (st.tab === "more" || st.tab === "foryou") render();
      };
    };
    sheet("", draw);
  }
  // Aus einer Benachrichtigung (oder einem Link) kommen: ?car=<id> öffnet das Auto, ?tab=…&sort=… den Tab
  async function openLink(params) {
    const car = params.get("car"), tab = params.get("tab"), sort = params.get("sort");
    if (st.detail) closeDetail();
    $sheet.innerHTML = "";
    if (tab && ["foryou", "cars", "feed", "potential", "playlists", "more"].includes(tab)) {
      if (sort && ["offer", "score", "new", "price", "dist", "km"].includes(sort)) { st.sort = sort; st.playlist = "all"; }
      switchTab(tab);
    }
    if (car) {
      if (!st.idx.car[car]) { try { st.data = await S.loadAll(); buildIndex(); render(); } catch (e) { } }
      if (st.idx.car[car]) openDetail(car); else toast(t("push_car_missing"));
    }
  }

  // ---------------- Persönliche Einstellungen (im Konto: members.prefs) ----------------
  // filters = zuletzt benutzte Filter, view = "Meine Ansicht", tour = Version der gesehenen Tour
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
    if (!st.localFilters && (st.prefs.filters || st.prefs.view)) st.filters = normFilters(st.prefs.filters || st.prefs.view);
  }

  // ---------------- Einführung: Tour zum Durchklicken (einmal je Person) ----------------
  // Zeigt die echten Bedienelemente mit einem Lichtkegel; wechselt dafür selbst Tabs, öffnet Filter und ein Auto.
  // Gilt als gesehen, sobald sie startet (Stand im Konto) – wiederholen unter Mehr → Hilfe.
  const TOUR_VERSION = 1;
  function tourSteps() {
    const w = canWrite();
    const s = [
      { k: "welcome", tab: "foryou" },
      { k: "foryou", tab: "foryou", sel: '.tabbar [data-tab="foryou"]' },
      { k: "make", tab: "foryou", sel: ".make-seg" },
      { k: "filter", tab: "foryou", sel: "#filterbtn" },
      { k: "engines", tab: "foryou", sheet: true, sel: "#fs-engines" },
      { k: "models", tab: "foryou", sheet: true, sel: "#fs-models" },
      { k: "myview", tab: "foryou", sheet: true, sel: ".myview-bar" },
      { k: "radius", tab: "foryou", sel: ".radsel" },
      { k: "card", tab: "foryou", sel: ".fy-card" },
      { k: "rate", tab: "foryou", detail: true, sel: ".detail section.box" },
      { k: "hide", tab: "foryou", detail: true, sel: "#hidesim" },
      { k: "top", tab: "cars", sel: '.tabbar [data-tab="cars"]' },
      { k: "playlists", tab: "playlists", sel: '.tabbar [data-tab="playlists"]' },
    ];
    if (w) s.push({ k: "swipe", tab: "foryou", sel: "#fy-swipe" });
    s.push({ k: "feed", tab: "feed", sel: '.tabbar [data-tab="feed"]' });
    if (w) s.push({ k: "fab", tab: "feed", sel: "#fab" });
    s.push({ k: "more", tab: "more", sel: '.tabbar [data-tab="more"]' }, { k: "push", tab: "more", sel: "#push-box" }, { k: "done", tab: "foryou" });
    return s;
  }
  function tourText(k, part) {
    const base = `tour_${k}_${part}`;
    const key = !canWrite() && (I18N[st.lang] || {})[base + "_ro"] ? base + "_ro" : base;
    return t(key, { name: me().name });
  }
  function maybeTour() {
    let local = 0;
    try { local = Number(localStorage.getItem("g2-tour-" + me().user_id)) || 0; } catch (e) { }
    if (Math.max(Number(st.prefs.tour) || 0, local) >= TOUR_VERSION) return;
    setTimeout(() => { if (!st.detail && !$sheet.innerHTML && !document.getElementById("tour")) startTour(); }, 900);
  }
  function startTour() {
    if (document.getElementById("tour") || !st.data) return;
    savePrefs({ tour: TOUR_VERSION }, true);
    try { localStorage.setItem("g2-tour-" + me().user_id, String(TOUR_VERSION)); } catch (e) { }
    const steps = tourSteps();
    const root = document.createElement("div");
    root.id = "tour"; root.className = "tour";
    root.innerHTML = `<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-live="polite"></div>`;
    document.body.appendChild(root);
    const hole = root.querySelector(".tour-hole"), card = root.querySelector(".tour-card");
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    let i = 0, target = null, token = 0;
    const place = () => {
      const W = window.innerWidth, H = window.innerHeight, pad = 6, cw = Math.min(380, W - 24);
      card.style.width = cw + "px";
      const ch = card.offsetHeight;
      if (!target) {
        hole.className = "tour-hole none";
        hole.style.cssText = `left:${W / 2}px;top:${H / 2}px;width:0;height:0`;
        card.style.left = (W - cw) / 2 + "px"; card.style.top = Math.max(12, (H - ch) / 2) + "px";
        return;
      }
      hole.className = "tour-hole";
      const r = target.getBoundingClientRect();
      const top = Math.max(4, r.top - pad), bottom = Math.min(H - 4, r.bottom + pad);
      const left = Math.max(4, r.left - pad), right = Math.min(W - 4, r.right + pad);
      hole.style.cssText = `left:${left}px;top:${top}px;width:${right - left}px;height:${bottom - top}px`;
      let y;
      if (bottom + 12 + ch < H - 8) y = bottom + 12;
      else if (top - 12 - ch > 8) y = top - 12 - ch;
      else y = Math.max(8, H - ch - 12);   // großes Ziel: Karte unten darüberlegen
      const x = Math.max(12, Math.min(W - cw - 12, (left + right) / 2 - cw / 2));
      card.style.left = x + "px"; card.style.top = y + "px";
    };
    const fmt = (s) => esc(s).replace(/\n/g, "<br>");
    const show = async (n) => {
      const my = ++token;
      i = Math.max(0, Math.min(steps.length - 1, n));
      const s = steps[i], last = i === steps.length - 1;
      card.classList.remove("in");
      // Umgebung herstellen: Filter-Fenster / Detailansicht nur, wenn der Schritt sie braucht
      if (!s.sheet && $sheet.innerHTML) $sheet.innerHTML = "";
      if (!s.detail && st.detail) closeDetail();
      if (s.tab && st.tab !== s.tab) switchTab(s.tab);
      if (s.sheet && !$sheet.querySelector(".sheet")) { window.scrollTo(0, 0); openFilters(); }
      if (s.detail && !st.detail) { const fc = document.querySelector(".fy-card"); if (fc) openDetail(fc.dataset.id); }
      card.innerHTML = `<div class="tour-prog"><i style="width:${((i + 1) / steps.length) * 100}%"></i></div>
        <div class="tour-n num">${i + 1} / ${steps.length}</div>
        <h3>${fmt(tourText(s.k, "t"))}</h3><p>${fmt(tourText(s.k, "x"))}</p>
        <div class="tour-btns">${last ? "" : `<button class="linkbtn" id="tskip">${esc(t("tour_skip"))}</button>`}<div class="grow"></div>
          ${i > 0 ? `<button class="btn" id="tprev">${esc(t("back"))}</button>` : ""}
          <button class="btn btn-primary" id="tnext">${esc(last ? t("tour_finish") : i === 0 ? t("tour_start") : t("tour_next"))}</button></div>`;
      card.querySelector("#tnext").onclick = () => last ? end() : show(i + 1);
      const pv = card.querySelector("#tprev"); if (pv) pv.onclick = () => show(i - 1);
      const sk = card.querySelector("#tskip"); if (sk) sk.onclick = end;
      await wait(s.sheet || s.detail ? 300 : 80);
      if (my !== token) return;
      target = s.sel ? document.querySelector(s.sel) : null;
      if (target) {
        const r = target.getBoundingClientRect();
        if (s.sheet || s.detail || r.top < 0 || r.bottom > window.innerHeight) { target.scrollIntoView({ block: "center" }); await wait(60); }
      }
      if (my !== token) return;
      place(); card.classList.add("in");
      const nb = card.querySelector("#tnext"); if (nb) nb.focus({ preventScroll: true });
      // Filter-Fenster / Detail fahren noch ein (und rechnen beim ersten Öffnen etwas): Lichtkegel kurz nachführen
      const until = performance.now() + 900;
      const follow = () => { if (my !== token) return; place(); if (performance.now() < until) requestAnimationFrame(follow); };
      requestAnimationFrame(follow);
    };
    const onResize = () => place();
    const onKey = (e) => {
      if (e.key === "Escape") end();
      else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); i === steps.length - 1 ? end() : show(i + 1); }
      else if (e.key === "ArrowLeft") show(i - 1);
    };
    function end() {
      token++;
      window.removeEventListener("resize", onResize); document.removeEventListener("keydown", onKey);
      document.removeEventListener("scroll", onResize, true);
      root.remove();
      if ($sheet.innerHTML) $sheet.innerHTML = "";
      if (st.detail) closeDetail();
      if (st.tab !== "foryou") switchTab("foryou"); else render();
      window.scrollTo(0, 0);
    }
    window.addEventListener("resize", onResize); document.addEventListener("keydown", onKey);
    document.addEventListener("scroll", onResize, true);
    show(0);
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
        else if (st.tab !== "swipe" && !$sheet.innerHTML && !document.getElementById("tour")) { const y = window.scrollY; render(); window.scrollTo(0, y); }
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
      const cached = S.cached && S.cached();
      if (cached && cached.res) { st.data = cached.res; buildIndex(); render(); }
      try { st.data = await S.loadAll(); }
      catch (e) { if (!st.data) throw e; toast(t("offline")); }
      buildIndex();
      if (!canWrite() && st.tab === "swipe") st.tab = "cars";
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
        if (["foryou", "more"].includes(st.tab) && !st.detail && !$sheet.innerHTML && !document.getElementById("tour")) { const y = window.scrollY; render(); window.scrollTo(0, y); }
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
      else maybeTour();
    } catch (e) {
      console.error(e);
      $app.innerHTML = `<div class="login"><h1>GARAGE<span>/</span>02</h1><p class="err">${esc(e.message || e)}</p><button class="btn" onclick="location.reload()">↻</button></div>`;
    }
  }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => { });
  boot();
})();
