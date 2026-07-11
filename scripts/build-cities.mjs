#!/usr/bin/env node
/**
 * The Frost Almanac — city-page builder.
 * Computes frost statistics for well-known gardening cities from the
 * Open-Meteo archive and writes cities/<slug>.html + sitemap.xml.
 * No API keys. Run yearly by .github/workflows/refresh-data.yml.
 */
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://kennethmacfadyen-globemaker.github.io/frost-almanac";
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

const CITIES = [
  { slug: "london", name: "London", country: "United Kingdom", lat: 51.5074, lon: -0.1278 },
  { slug: "manchester", name: "Manchester", country: "United Kingdom", lat: 53.4808, lon: -2.2426 },
  { slug: "edinburgh", name: "Edinburgh", country: "United Kingdom", lat: 55.9533, lon: -3.1883 },
  { slug: "bristol", name: "Bristol", country: "United Kingdom", lat: 51.4545, lon: -2.5879 },
  { slug: "cardiff", name: "Cardiff", country: "United Kingdom", lat: 51.4816, lon: -3.1791 },
  { slug: "dublin", name: "Dublin", country: "Ireland", lat: 53.3498, lon: -6.2603 },
  { slug: "new-york", name: "New York", country: "United States", lat: 40.7128, lon: -74.006 },
  { slug: "chicago", name: "Chicago", country: "United States", lat: 41.8781, lon: -87.6298 },
  { slug: "denver", name: "Denver", country: "United States", lat: 39.7392, lon: -104.9903 },
  { slug: "seattle", name: "Seattle", country: "United States", lat: 47.6062, lon: -122.3321 },
  { slug: "toronto", name: "Toronto", country: "Canada", lat: 43.6532, lon: -79.3832 },
  { slug: "vancouver", name: "Vancouver", country: "Canada", lat: 49.2827, lon: -123.1207 },
  { slug: "melbourne", name: "Melbourne", country: "Australia", lat: -37.8136, lon: 144.9631 },
  { slug: "christchurch", name: "Christchurch", country: "New Zealand", lat: -43.532, lon: 172.6362 }
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url) {
  const r = await fetch(url, { headers: { "User-Agent": "FrostAlmanac-builder/1.0" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

/* --- frost stats (mirror of app.js logic) --- */
const parseISO = (s) => new Date(s + "T12:00:00Z");
const doy = (d) => Math.round((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000);
const fromDoy = (y, n) => new Date(Date.UTC(y, 0, n, 12));
const fmt = (d) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const std = (a) => a.length < 2 ? 0 : Math.sqrt(a.reduce((s, v) => s + (v - mean(a)) ** 2, 0) / (a.length - 1));

function frostStats(times, tmins, lat) {
  const south = lat < 0;
  const years = {};
  for (let i = 0; i < times.length; i++) {
    const t = tmins[i];
    if (t === null || t === undefined || t > 0) continue;
    const d = parseISO(times[i]);
    const y = d.getUTCFullYear(), m = d.getUTCMonth();
    let seasonYear, phase;
    if (!south) { seasonYear = y; phase = m < 6 ? "spring" : "autumn"; }
    else if (m >= 6) { seasonYear = y; phase = "spring"; }
    else { seasonYear = y - 1; phase = "autumn"; }
    const rec = years[seasonYear] ||= {};
    if (phase === "spring") { if (!rec.last || d > rec.last) rec.last = d; }
    else { if (!rec.first || d < rec.first) rec.first = d; }
  }
  const startYear = parseISO(times[0]).getUTCFullYear();
  const endYear = parseISO(times[times.length - 1]).getUTCFullYear();
  const lastDoys = [], firstDoys = [];
  for (const y of Object.keys(years)) {
    if (south && (+y < startYear || +y >= endYear)) continue;
    if (years[y].last) lastDoys.push(doy(years[y].last));
    if (years[y].first) firstDoys.push(doy(years[y].first));
  }
  const refYear = new Date().getUTCFullYear();
  const pack = (doys, sign) => doys.length < 3 ? null : {
    mean: fromDoy(refYear, Math.round(mean(doys))),
    cautious: fromDoy(refYear, Math.round(mean(doys) + sign * std(doys))),
    sd: Math.round(std(doys)), years: doys.length
  };
  return {
    last: pack(lastDoys, +1), first: pack(firstDoys, -1),
    frostYears: Math.max(lastDoys.length, firstDoys.length),
    totalYears: endYear - startYear + (south ? 0 : 1), south
  };
}

function cityHTML(city, s, allCities) {
  const L = s.last, F = s.first;
  const frosty = L && F;
  const seasonDays = frosty ? (() => { let d = Math.round((F.mean - L.mean) / 86400000); return d < 0 ? d + 365 : d; })() : null;
  const others = allCities.filter((c) => c.slug !== city.slug)
    .map((c) => `<a href="${c.slug}.html">${c.name}</a>`).join(" · ");
  const lastLine = L ? `${fmt(L.mean)} <em>on average</em> — cautious gardeners wait until <strong>${fmt(L.cautious)}</strong> (± ${L.sd} days across ${L.years} years)` : "so rare that no reliable average exists";
  const firstLine = F ? `${fmt(F.mean)} <em>on average</em> — plan tender harvests before <strong>${fmt(F.cautious)}</strong> to be safe` : "so rare that no reliable average exists";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Last frost date in ${city.name} — computed from ten years of records | The Frost Almanac</title>
<meta name="description" content="${city.name}'s average last spring frost is ${L ? fmt(L.mean) : "vanishingly rare"}${F ? `; the first autumn frost arrives around ${fmt(F.mean)}` : ""}. Computed from a decade of nightly temperature records, not folklore. Get the full sowing calendar free.">
<link rel="canonical" href="${BASE}/cities/${city.slug}.html">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600&family=Newsreader:ital,opsz,wght@0,6..72,300..600;1,6..72,300..500&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../style.css">
</head>
<body>
<header class="masthead"><div class="masthead-inner">
  <span class="masthead-date">City Papers</span>
  <a class="masthead-title" href="../">The Frost Almanac</a>
  <nav class="masthead-nav"><a href="../#method">Method</a><a href="../">Consult your garden</a></nav>
</div></header>
<main class="result" style="max-width:820px">
  <div class="rule-label"><span>${city.name}, ${city.country}</span></div>
  <section class="dates-panel" style="margin-top:8px">
    <div class="dates-head"><h2>When does frost leave ${city.name}?</h2>
    <p class="muted">Computed from ${s.totalYears} years of nightly minimum temperatures over the city — not from folklore, hardiness zones, or somebody's uncle.</p></div>
    <div class="dates-grid">
      <div class="date-card"><p class="date-kicker">Last spring frost</p><p class="date-big">${L ? fmt(L.mean) : "Rare"}</p><p class="date-sub">${L ? "wait until " + fmt(L.cautious) + " to be safe" : "fewer than 3 frosty years in 10"}</p></div>
      <div class="date-card"><p class="date-kicker">First autumn frost</p><p class="date-big">${F ? fmt(F.mean) : "Rare"}</p><p class="date-sub">${F ? "harvest tender crops by " + fmt(F.cautious) : "fewer than 3 frosty years in 10"}</p></div>
      <div class="date-card"><p class="date-kicker">Growing season</p><p class="date-big">${seasonDays ? seasonDays + " days" : "Long"}</p><p class="date-sub">${seasonDays ? "between average frosts" : "frost is an occasional visitor"}</p></div>
    </div>
    <p class="dates-note">The last spring frost in ${city.name} falls ${lastLine}. The first autumn frost is ${firstLine}.</p>
  </section>
  <section class="cal-lock" style="margin-top:30px">
    <div class="lock-rule"></div>
    <h3>City averages are a start. Your garden is the point.</h3>
    <p class="muted">A mile from the river, fifty metres up a hill, out of the urban warmth — your frost dates shift. The Almanac computes them for <em>your exact spot</em>, free, and keys a 29-crop sowing calendar to the result.</p>
    <a class="btn-ink" href="../?q=${encodeURIComponent(city.name)}">Consult the Almanac for your garden — free</a>
  </section>
  <section class="colophon-inner" style="padding-top:36px">
    <p class="small muted">Other city papers: ${others}</p>
  </section>
</main>
<footer class="colophon"><div class="colophon-inner">
  <p class="colophon-mark">❧</p>
  <p class="small">Weather data by <a href="https://open-meteo.com/">Open-Meteo</a> (CC-BY 4.0, ERA5 © Copernicus/ECMWF). Regenerated automatically each January. Guidance, not gospel.</p>
</div></footer>
</body>
</html>
`;
}

async function main() {
  const y = new Date().getUTCFullYear();
  await mkdir(join(ROOT, "cities"), { recursive: true });
  const built = [];
  for (const city of CITIES) {
    try {
      const d = await getJSON(`https://archive-api.open-meteo.com/v1/archive?latitude=${city.lat}&longitude=${city.lon}&start_date=${y - 10}-01-01&end_date=${y - 1}-12-31&daily=temperature_2m_min&timezone=auto`);
      const s = frostStats(d.daily.time, d.daily.temperature_2m_min, city.lat);
      await writeFile(join(ROOT, "cities", `${city.slug}.html`), cityHTML(city, s, CITIES));
      built.push(city);
      console.log(`✓ ${city.name}: last ${s.last ? fmt(s.last.mean) : "rare"}, first ${s.first ? fmt(s.first.mean) : "rare"}`);
    } catch (e) {
      console.error(`✗ ${city.name}: ${e.message} (keeping previous page if any)`);
    }
    await sleep(800); // be polite to the archive
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = [`${BASE}/`, ...built.map((c) => `${BASE}/cities/${c.slug}.html`)];
  await writeFile(join(ROOT, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n") + "\n</urlset>\n");
  console.log(`✓ sitemap.xml (${urls.length} urls)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
