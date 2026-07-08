# Global Overview

A spinning 3D "digital globe" — dark sphere, solid glowing continents, a cyan wireframe
grid — that shows live regional news as pulsing "pings," or (toggle the "Weather" key)
live temperature by city. Drag to rotate, scroll or pinch to zoom in Google Earth-style,
and click a glowing region to see its latest headlines.

No install or build step is required — it's plain HTML, CSS, and JavaScript, and the
3D globe library ([globe.gl](https://github.com/vasturiano/globe.gl)) is loaded straight
from a CDN in `index.html`.

## Running it locally

Opening `index.html` directly by double-clicking it can be blocked by browser security
rules, so serve it with a tiny local web server instead. From inside this folder:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) in your browser.

## How it works

- **The globe** — `app.js` creates a `Globe()` instance from globe.gl and mounts it into
  the `#globeViz` div. Dragging to rotate and zooming are built into the library's
  controls; `autoRotate` is turned on so it keeps spinning gently on its own.
- **The regions** — `REGIONS` in `app.js` is a plain list of continents/areas, each with
  approximate coordinates and a public BBC regional RSS feed URL.
- **The pings** — every region is drawn as a point (`pointsData`); regions with at least
  one story published this week (Monday through today) also get an expanding pulsing ring
  (`ringsData`), which is what gives the "data ping" effect.
- **The news** — browsers block a webpage from directly fetching another website's RSS
  feed (a security rule called CORS). To get around that without running our own server,
  the app sends each feed URL through [rss2json.com](https://rss2json.com), a free
  service that converts RSS to CORS-friendly JSON.
- **The side panel** — clicking a region's ping calls `showRegionArticles()`, which fills
  the sliding panel on the right with that region's latest headlines (each one links to
  the original article).
- News auto-refreshes every 10 minutes, and there's also a manual "Refresh news" button.
- **The solid landmasses** — countries are drawn with three-globe's `polygons` layer using
  a public countries boundary file, filled as a flat solid color so nothing competes
  visually with the city/landmark/news markers on top of it.
- **The wireframe grid** — a set of latitude/longitude circles is generated in
  `buildGraticule()` and drawn with the `paths` layer as thin glowing lines over the sphere.
- **Zooming in (Google Earth-style)** — scrolling/pinching moves the camera closer via
  globe.gl's built-in zoom controls. An `onZoom` handler calls `updateVisibleEntities()`,
  which swaps in more `labelsData` (and, in weather mode, more weather points) the closer
  you get, via `visibleTier()`: a dozen major world cities are always visible; every
  country's capital appears next; notable non-capital cities and all 50 US state capitals
  appear at medium zoom; and famous landmarks appear once you're zoomed in close. This is
  a stylized data globe rather than satellite photography, so "zooming in" reveals more
  labels/detail rather than higher-resolution imagery.
- **Weather mode** — clicking the "Weather" key calls `setMode('weather')`, fetching live
  conditions from the free, key-free [Open-Meteo](https://open-meteo.com) API for every
  city/capital/state-capital (`WEATHER_POINTS`, chunked into batches of 100 per request so
  the request URL doesn't get too long). Each marker is colored by temperature, and its
  tooltip shows temperature (°C/°F), precipitation (mm), wind speed (kph/mph), and a
  condition label derived from the WMO weather code Open-Meteo returns. Countries' fill
  color also switches to a temperature heatmap — each country is colored using its
  *capital city's* current temperature as a stand-in for the whole country (see
  `countryTempColor()`); for large countries this is a rough approximation, not a true
  area-weighted average. A "global average" stat shows the mean across all capitals, in
  both °C and °F.
- **Extreme weather indicators** — any point whose WMO weather code indicates heavy
  rain/snow, freezing rain, violent showers, or a thunderstorm gets a pulsing ring
  (orange for "warning," red for "severe" — see `weatherInfo()`/`SEVERE_CODES`/
  `WARNING_CODES`). These are *derived from current conditions*, not official
  government severe-weather alerts (which aren't available for free, globally, without
  per-country integrations).

## Customizing

- **Add/change a region** — edit the `REGIONS` array in `app.js`. Each entry needs a
  `name`, `lat`/`lng`, and a `feed` (any public RSS feed URL works).
- **Change how many headlines show per region** — edit `MAX_ARTICLES_PER_REGION`.
- **Change the refresh interval** — edit `AUTO_REFRESH_MINUTES`.
- **Change the "active" story window** — edit `getStartOfWeek()`; it currently defines
  "this week" as Monday through today.
- **Change how fast the globe spins on its own** — edit `autoRotateSpeed` (lower is
  slower); it's set low by default so pings stay easy to click.
- **Add/remove cities, capitals, or landmarks** — edit the `CITIES_MAJOR`, `CAPITALS`,
  `NOTABLE_CITIES`, `US_STATE_CAPITALS`, or `LANDMARKS` arrays in `app.js`. Anything in
  `CAPITALS` needs a `country` field (used to color that country's polygon in weather mode).
- **Change when more labels/weather points appear while zooming** — edit the altitude
  thresholds inside `visibleTier()`.
- **Change the color theme** — the cyan/amber/pink/gold/sky-blue palette is set both in
  `app.js` (globe layer colors) and `style.css` (UI accent colors).
- **Change the temperature color scale** — edit the `stops` array inside `tempToColor()`.
- **Change which weather codes count as "extreme"** — edit `SEVERE_CODES`/`WARNING_CODES`.

## Known limits

- rss2json's free tier has a shared rate limit across all its users. If headlines stop
  loading, it's usually this — get a free API key at [rss2json.com](https://rss2json.com)
  and append `&api_key=YOUR_KEY` to `RSS2JSON_ENDPOINT` in `app.js` for a private quota.
- BBC's regional feeds are used as a reliable free default; swap in any other public RSS
  feed you like per region.
- Country polygon coloring in weather mode depends on matching each capital's `country`
  name to the boundary dataset's country name (see `countryKey()`/`COUNTRY_KEY_ALIASES`).
  This is best-effort — a handful of countries with unusual name variants may not match
  and will show a neutral gray fill instead of a temperature color.
- "Extreme weather" rings are derived from current weather codes, not official
  meteorological warnings/alerts (see above).

## Deploying

This project has no build step, so it can be hosted for free on **GitHub Pages** later:
push this folder to a GitHub repo, then enable Pages in the repo's Settings, pointing at
the root of the main branch.
