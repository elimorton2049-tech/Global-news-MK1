// ---- Regions: each one is a point on the globe + a public news feed for that area ----
// Coordinates are rough centroids, just enough to place a marker in the right part of the world.
// rss2json.com turns any RSS feed into JSON and adds the CORS headers browsers require,
// so this page can fetch news directly without needing our own backend server.
const RSS2JSON_ENDPOINT = 'https://api.rss2json.com/v1/api.json?rss_url=';
const COUNTRIES_GEOJSON_URL = 'https://unpkg.com/globe.gl/example/datasets/ne_110m_admin_0_countries.geojson';
const WEATHER_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

const REGIONS = [
  { name: 'North America', lat: 45, lng: -100, feed: 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml' },
  { name: 'Latin America', lat: -15, lng: -60, feed: 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml' },
  { name: 'Europe', lat: 50, lng: 15, feed: 'https://feeds.bbci.co.uk/news/world/europe/rss.xml' },
  { name: 'Middle East', lat: 27, lng: 45, feed: 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml' },
  { name: 'Africa', lat: 2, lng: 20, feed: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml' },
  { name: 'Asia', lat: 30, lng: 100, feed: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml' },
  { name: 'Australia & Oceania', lat: -25, lng: 135, feed: 'https://feeds.bbci.co.uk/news/world/australia/rss.xml' },
];

// Google Earth-style progressive reveal: major cities show at any zoom, more detail appears as you zoom in.
const CITIES_MAJOR = [
  { name: 'New York', lat: 40.7128, lng: -74.0060 }, { name: 'London', lat: 51.5074, lng: -0.1278 },
  { name: 'Tokyo', lat: 35.6762, lng: 139.6503 }, { name: 'Beijing', lat: 39.9042, lng: 116.4074 },
  { name: 'Delhi', lat: 28.6139, lng: 77.2090 }, { name: 'Cairo', lat: 30.0444, lng: 31.2357 },
  { name: 'Moscow', lat: 55.7558, lng: 37.6173 }, { name: 'Sydney', lat: -33.8688, lng: 151.2093 },
  { name: 'São Paulo', lat: -23.5505, lng: -46.6333 }, { name: 'Lagos', lat: 6.5244, lng: 3.3792 },
  { name: 'Dubai', lat: 25.2048, lng: 55.2708 }, { name: 'Los Angeles', lat: 34.0522, lng: -118.2437 },
];
const CITIES_SECONDARY = [
  { name: 'Paris', lat: 48.8566, lng: 2.3522 }, { name: 'Berlin', lat: 52.5200, lng: 13.4050 },
  { name: 'Toronto', lat: 43.6532, lng: -79.3832 }, { name: 'Mexico City', lat: 19.4326, lng: -99.1332 },
  { name: 'Buenos Aires', lat: -34.6037, lng: -58.3816 }, { name: 'Johannesburg', lat: -26.2041, lng: 28.0473 },
  { name: 'Nairobi', lat: -1.2921, lng: 36.8219 }, { name: 'Istanbul', lat: 41.0082, lng: 28.9784 },
  { name: 'Seoul', lat: 37.5665, lng: 126.9780 }, { name: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { name: 'Jakarta', lat: -6.2088, lng: 106.8456 }, { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
  { name: 'Bangkok', lat: 13.7563, lng: 100.5018 }, { name: 'Madrid', lat: 40.4168, lng: -3.7038 },
  { name: 'Rome', lat: 41.9028, lng: 12.4964 }, { name: 'Chicago', lat: 41.8781, lng: -87.6298 },
  { name: 'Vancouver', lat: 49.2827, lng: -123.1207 }, { name: 'Lima', lat: -12.0464, lng: -77.0428 },
  { name: 'Bogotá', lat: 4.7110, lng: -74.0721 }, { name: 'Santiago', lat: -33.4489, lng: -70.6693 },
  { name: 'Casablanca', lat: 33.5731, lng: -7.5898 }, { name: 'Addis Ababa', lat: 9.0300, lng: 38.7400 },
  { name: 'Accra', lat: 5.6037, lng: -0.1870 }, { name: 'Riyadh', lat: 24.7136, lng: 46.6753 },
  { name: 'Tehran', lat: 35.6892, lng: 51.3890 }, { name: 'Baghdad', lat: 33.3152, lng: 44.3661 },
  { name: 'Karachi', lat: 24.8607, lng: 67.0011 }, { name: 'Dhaka', lat: 23.8103, lng: 90.4125 },
  { name: 'Hanoi', lat: 21.0278, lng: 105.8342 }, { name: 'Manila', lat: 14.5995, lng: 120.9842 },
  { name: 'Kuala Lumpur', lat: 3.1390, lng: 101.6869 }, { name: 'Shanghai', lat: 31.2304, lng: 121.4737 },
  { name: 'Auckland', lat: -36.8485, lng: 174.7633 }, { name: 'Warsaw', lat: 52.2297, lng: 21.0122 },
  { name: 'Amsterdam', lat: 52.3676, lng: 4.9041 },
].map(d => ({ ...d, kind: 'city' }));
CITIES_MAJOR.forEach(d => (d.kind = 'city'));

const LANDMARKS = [
  { name: 'Eiffel Tower', lat: 48.8584, lng: 2.2945 }, { name: 'Statue of Liberty', lat: 40.6892, lng: -74.0445 },
  { name: 'Great Pyramid of Giza', lat: 29.9792, lng: 31.1342 }, { name: 'Great Wall of China', lat: 40.3584, lng: 116.0176 },
  { name: 'Christ the Redeemer', lat: -22.9519, lng: -43.2105 }, { name: 'Sydney Opera House', lat: -33.8568, lng: 151.2153 },
  { name: 'Taj Mahal', lat: 27.1751, lng: 78.0421 }, { name: 'Colosseum', lat: 41.8902, lng: 12.4922 },
  { name: 'Big Ben', lat: 51.5007, lng: -0.1246 }, { name: 'Golden Gate Bridge', lat: 37.8199, lng: -122.4783 },
  { name: 'Machu Picchu', lat: -13.1631, lng: -72.5450 }, { name: 'Mount Fuji', lat: 35.3606, lng: 138.7274 },
].map(d => ({ ...d, kind: 'landmark' }));

// All cities double as weather stations when Weather mode is active.
const WEATHER_CITIES = [...CITIES_MAJOR, ...CITIES_SECONDARY];

const MAX_ARTICLES_PER_REGION = 5;
const AUTO_REFRESH_MINUTES = 10;

// "Active" stories are ones published in the current week (Monday through today).
function getStartOfWeek() {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday ... 6 = Saturday
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

// ---- A flat dark "ocean" texture, generated on the fly so no image asset is needed ----
function makeOceanTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, 2, 2);
  return canvas.toDataURL();
}

// ---- A latitude/longitude wireframe, drawn as glowing paths over the sphere ----
function buildGraticule() {
  const paths = [];
  for (let lng = -150; lng <= 180; lng += 30) {
    const coords = [];
    for (let lat = -80; lat <= 80; lat += 10) coords.push([lat, lng]);
    paths.push({ coords });
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const coords = [];
    for (let lng = -180; lng <= 180; lng += 10) coords.push([lat, lng]);
    paths.push({ coords });
  }
  return paths;
}

// Blue (cold) -> cyan -> teal -> yellow -> orange -> red (hot), for the weather layer.
function tempToColor(tempC) {
  const stops = [
    { t: -20, c: [96, 165, 250] }, { t: 0, c: [34, 211, 238] }, { t: 15, c: [45, 212, 191] },
    { t: 25, c: [250, 204, 21] }, { t: 35, c: [251, 146, 60] }, { t: 45, c: [239, 68, 68] },
  ];
  if (typeof tempC !== 'number') return '#64748b';
  const clamped = Math.max(stops[0].t, Math.min(stops[stops.length - 1].t, tempC));
  let lower = stops[0], upper = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (clamped >= stops[i].t && clamped <= stops[i + 1].t) { lower = stops[i]; upper = stops[i + 1]; break; }
  }
  const ratio = (clamped - lower.t) / (upper.t - lower.t || 1);
  const rgb = lower.c.map((v, i) => Math.round(v + (upper.c[i] - v) * ratio));
  return `rgb(${rgb.join(',')})`;
}

// ---- Set up the globe ----
const world = Globe()
  .globeImageUrl(makeOceanTexture())
  .showAtmosphere(true)
  .atmosphereColor('#22d3ee')
  .atmosphereAltitude(0.22)
  .polygonsData([])
  .polygonCapColor(() => 'rgba(45, 212, 191, 0.45)')
  .polygonSideColor(() => 'rgba(45, 212, 191, 0.12)')
  .polygonStrokeColor(() => 'rgba(34, 211, 238, 0.55)')
  .polygonAltitude(0.006)
  .polygonsTransitionDuration(0)
  .pathsData(buildGraticule())
  .pathPoints('coords')
  .pathPointLat(p => p[0])
  .pathPointLng(p => p[1])
  .pathColor(() => 'rgba(56, 189, 248, 0.28)')
  .pathStroke(0.35)
  .pathDashLength(0.4)
  .pathDashGap(0.15)
  .pathDashAnimateTime(15000)
  .labelsData([])
  .labelLat('lat')
  .labelLng('lng')
  .labelText('name')
  .labelSize(d => (d.kind === 'landmark' ? 0.55 : 0.45))
  .labelDotRadius(d => (d.kind === 'landmark' ? 0.35 : 0.25))
  .labelColor(d => (d.kind === 'landmark' ? '#f472b6' : '#e2e8f0'))
  .labelResolution(2)
  .labelAltitude(0.012)
  .labelLabel(d => `<div style="color:#fff;font-weight:600">${d.name}</div><div style="color:#94a3b8;font-size:12px">${d.kind === 'landmark' ? 'Landmark' : 'City'}</div>`)
  .pointLat('lat')
  .pointLng('lng')
  (document.getElementById('globeViz'));

world.onZoom(({ altitude }) => updateZoomLabels(altitude));

// Free spin: drag to rotate is built into globe.gl's controls; auto-rotate keeps it spinning when idle,
// kept slow so a moving target is easier to click, and paused entirely while hovering a point.
world.controls().autoRotate = true;
world.controls().autoRotateSpeed = 0.2;
world.controls().minDistance = 101; // lets the camera get close to the surface, Google Earth-style
world.controls().maxDistance = 1000;
world.pointOfView({ lat: 20, lng: 0, altitude: 2.2 }, 0); // instant, so it doesn't race the initial onZoom label update

// Each region starts with no articles until the first fetch resolves.
REGIONS.forEach(region => (region.articles = []));
updateZoomLabels(2.2);

fetch(COUNTRIES_GEOJSON_URL)
  .then(res => res.json())
  .then(countries => world.polygonsData(countries.features))
  .catch(() => {}); // globe still works fine without the solid landmasses if this fails

// ---- Zoom-based label reveal (more detail the closer you get) ----
function updateZoomLabels(altitude) {
  let labels = CITIES_MAJOR;
  if (altitude <= 0.9) labels = labels.concat(CITIES_SECONDARY);
  if (altitude <= 0.5) labels = labels.concat(LANDMARKS);
  world.labelsData(labels);
}

// ---- Mode switching: Live news pings vs. live weather/temperature ----
let mode = 'news';
let weatherLoaded = false;

function applyNewsLayer() {
  world
    .pointColor(() => '#fbbf24')
    .pointAltitude(0.02)
    .pointRadius(0.7)
    .pointLabel(d => `<div style="color:#fff;font-weight:600">${d.name}</div><div style="color:#94a3b8;font-size:12px">${d.articles.length} headlines this week — click to read</div>`)
    .ringColor(() => t => `rgba(251, 191, 36, ${1 - t})`)
    .ringMaxRadius(4)
    .ringPropagationSpeed(2)
    .ringRepeatPeriod(2200)
    .onPointClick(showRegionArticles)
    .pointsData([...REGIONS])
    .ringsData(REGIONS.filter(region => region.articles.length > 0));
}

function applyWeatherLayer() {
  world
    .pointColor(d => tempToColor(d.tempC))
    .pointAltitude(0.015)
    .pointRadius(0.55)
    .pointLabel(d => `<div style="color:#fff;font-weight:600">${d.name}</div><div style="color:#94a3b8;font-size:12px">${typeof d.tempC === 'number' ? d.tempC.toFixed(1) + '°C' : 'No data'}</div>`)
    .onPointClick(() => {})
    .ringsData([])
    .pointsData([...WEATHER_CITIES]);
}

async function loadWeather() {
  const lastUpdated = document.getElementById('lastUpdated');
  lastUpdated.textContent = 'Loading weather…';
  const lats = WEATHER_CITIES.map(c => c.lat).join(',');
  const lngs = WEATHER_CITIES.map(c => c.lng).join(',');
  try {
    const res = await fetch(`${WEATHER_ENDPOINT}?latitude=${lats}&longitude=${lngs}&current=temperature_2m`);
    const data = await res.json();
    data.forEach((entry, i) => { WEATHER_CITIES[i].tempC = entry?.current?.temperature_2m ?? null; });
    weatherLoaded = true;
  } catch (e) {
    lastUpdated.textContent = 'Weather unavailable';
    return;
  }
  applyWeatherLayer();
  updateGlobalTempStat();
  lastUpdated.textContent = `Updated ${new Date().toLocaleTimeString()}`;
}

function updateGlobalTempStat() {
  const valid = WEATHER_CITIES.filter(c => typeof c.tempC === 'number');
  const stat = document.getElementById('globalTempStat');
  if (!valid.length) { stat.textContent = ''; return; }
  const avg = valid.reduce((sum, c) => sum + c.tempC, 0) / valid.length;
  stat.textContent = `Global avg (sampled across ${valid.length} cities): ${avg.toFixed(1)}°C`;
}

async function setMode(newMode) {
  mode = newMode;
  document.getElementById('modeNewsBtn').classList.toggle('active', mode === 'news');
  document.getElementById('modeWeatherBtn').classList.toggle('active', mode === 'weather');
  document.getElementById('globalTempStat').classList.toggle('hidden', mode !== 'weather');
  document.getElementById('newsPanel').classList.add('hidden');

  if (mode === 'weather') {
    applyWeatherLayer();
    if (!weatherLoaded) await loadWeather(); else updateGlobalTempStat();
  } else {
    applyNewsLayer();
    document.getElementById('lastUpdated').textContent = `Updated ${new Date().toLocaleTimeString()}`;
  }
}

document.getElementById('modeNewsBtn').addEventListener('click', () => setMode('news'));
document.getElementById('modeWeatherBtn').addEventListener('click', () => setMode('weather'));

// ---- Fetching news ----
async function fetchRegionNews(region) {
  const url = RSS2JSON_ENDPOINT + encodeURIComponent(region.feed);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  const data = await response.json();
  if (data.status !== 'ok') throw new Error('Feed unavailable');
  const startOfWeek = getStartOfWeek();
  return data.items
    .filter(item => item.pubDate && new Date(item.pubDate) >= startOfWeek)
    .slice(0, MAX_ARTICLES_PER_REGION);
}

async function loadAllNews() {
  const refreshBtn = document.getElementById('refreshBtn');
  refreshBtn.disabled = true;
  if (mode === 'news') document.getElementById('lastUpdated').textContent = 'Refreshing…';

  const results = await Promise.allSettled(REGIONS.map(fetchRegionNews));
  results.forEach((result, i) => {
    REGIONS[i].articles = result.status === 'fulfilled' ? result.value : [];
  });

  if (mode === 'news') {
    applyNewsLayer();
    const failedCount = results.filter(r => r.status === 'rejected').length;
    document.getElementById('lastUpdated').textContent = failedCount
      ? `Updated ${new Date().toLocaleTimeString()} (${failedCount} region(s) unavailable)`
      : `Updated ${new Date().toLocaleTimeString()}`;
  }
  refreshBtn.disabled = false;
}

// ---- Side panel showing headlines for a clicked region ----
function showRegionArticles(region) {
  const panel = document.getElementById('newsPanel');
  const title = document.getElementById('panelRegion');
  const list = document.getElementById('panelArticles');

  title.textContent = region.name;
  list.innerHTML = '';

  if (!region.articles.length) {
    list.innerHTML = '<li class="empty-note">No headlines from this region so far this week.</li>';
  } else {
    region.articles.forEach(article => {
      const li = document.createElement('li');
      const date = article.pubDate ? new Date(article.pubDate).toLocaleString() : '';
      li.innerHTML = `<a href="${article.link}" target="_blank" rel="noopener noreferrer">${article.title}</a>
        <span class="article-date">${date}</span>`;
      list.appendChild(li);
    });
  }

  panel.classList.remove('hidden');
}

document.getElementById('closePanel').addEventListener('click', () => {
  document.getElementById('newsPanel').classList.add('hidden');
});

document.getElementById('refreshBtn').addEventListener('click', () => {
  if (mode === 'weather') { weatherLoaded = false; loadWeather(); } else { loadAllNews(); }
});

// Initial load, then keep refreshing in the background so pings stay current.
loadAllNews();
setInterval(loadAllNews, AUTO_REFRESH_MINUTES * 60 * 1000);
