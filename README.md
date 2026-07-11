# ❧ The Frost Almanac

**Your garden's two most important dates, computed from ten years of real weather.**

Enter any town on Earth and get: your average last spring frost and first autumn frost (with honest error bars), a 16-day frost outlook, and a sowing calendar for 29 crops keyed to *your* dates — not your country's.

**Live:** https://kennethmacfadyen-globemaker.github.io/frost-almanac/

## How it works

- **No server, no keys, no tracking.** The browser talks directly to [Open-Meteo](https://open-meteo.com): the historical archive (ERA5 reanalysis — ten years of nightly minimums for your coordinates), the 16-day forecast, and the geocoder.
- **Hemisphere-aware.** Southern gardens get their seasons the right way round; frost-free climates are recognised and told so.
- **Business model:** frost dates and a six-crop starter calendar are free; the full 29-crop almanac, monthly job list and printable year planner are a £5 one-time honour-system unlock via [Buy Me a Coffee](https://www.buymeacoffee.com/globemaker).
- **Automation:** `scripts/build-cities.mjs` recomputes the 14 "city papers" (last-frost-date SEO pages) and the sitemap; a GitHub Action runs it every 5 January when the previous year's records are complete.

## Honesty notes

An air frost is a night at or below 0 °C at two metres; ground frost can strike a degree or two sooner. Averages carry a ± spread and the pages say so. Timings are guidance, not gospel.

Weather data by Open-Meteo (CC-BY 4.0), ERA5 © Copernicus/ECMWF.
