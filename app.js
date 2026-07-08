// ---- Regions: each one is a point on the globe + a public news feed for that area ----
// Coordinates are rough centroids, just enough to place a marker in the right part of the world.
// rss2json.com turns any RSS feed into JSON and adds the CORS headers browsers require,
// so this page can fetch news directly without needing our own backend server.
const RSS2JSON_ENDPOINT = 'https://api.rss2json.com/v1/api.json?rss_url=';

const REGIONS = [
  { name: 'North America', lat: 45, lng: -100, feed: 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml' },
  { name: 'Latin America', lat: -15, lng: -60, feed: 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml' },
  { name: 'Europe', lat: 50, lng: 15, feed: 'https://feeds.bbci.co.uk/news/world/europe/rss.xml' },
  { name: 'Middle East', lat: 27, lng: 45, feed: 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml' },
  { name: 'Africa', lat: 2, lng: 20, feed: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml' },
  { name: 'Asia', lat: 30, lng: 100, feed: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml' },
  { name: 'Australia & Oceania', lat: -25, lng: 135, feed: 'https://feeds.bbci.co.uk/news/world/australia/rss.xml' },
];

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

// ---- Set up the globe ----
const world = Globe()
  .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
  .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
  .backgroundImageUrl('https://unpkg.com/three-globe/example/img/night-sky.png')
  .pointLat('lat')
  .pointLng('lng')
  .pointColor(() => '#38bdf8')
  .pointAltitude(0.01)
  .pointRadius(0.6)
  .pointLabel(d => `<div style="color:#fff;font-weight:600">${d.name}</div><div style="color:#94a3b8;font-size:12px">${d.articles.length} headlines this week — click to read</div>`)
  .ringColor(() => t => `rgba(56,189,248,${1 - t})`)
  .ringMaxRadius(4)
  .ringPropagationSpeed(2)
  .ringRepeatPeriod(2200)
  .onPointClick(showRegionArticles)
  .onPointHover(point => { world.controls().autoRotate = !point; })
  (document.getElementById('globeViz'));

// Free spin: drag to rotate is built into globe.gl's controls; auto-rotate keeps it spinning when idle,
// kept slow so a moving target is easier to click, and paused entirely while hovering a point.
world.controls().autoRotate = true;
world.controls().autoRotateSpeed = 0.2;
world.pointOfView({ lat: 20, lng: 0, altitude: 2.2 });

// Each region starts with no articles until the first fetch resolves.
REGIONS.forEach(region => (region.articles = []));
world.pointsData(REGIONS);
world.ringsData([]);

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
  const lastUpdated = document.getElementById('lastUpdated');
  refreshBtn.disabled = true;
  lastUpdated.textContent = 'Refreshing…';

  const results = await Promise.allSettled(REGIONS.map(fetchRegionNews));
  results.forEach((result, i) => {
    REGIONS[i].articles = result.status === 'fulfilled' ? result.value : [];
  });

  // Re-push the data so globe.gl redraws the tooltips with the new article counts.
  // Only regions with at least one story from this week get the pulsing "ping" ring.
  world.pointsData([...REGIONS]);
  world.ringsData(REGIONS.filter(region => region.articles.length > 0));

  const failedCount = results.filter(r => r.status === 'rejected').length;
  lastUpdated.textContent = failedCount
    ? `Updated ${new Date().toLocaleTimeString()} (${failedCount} region(s) unavailable)`
    : `Updated ${new Date().toLocaleTimeString()}`;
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

document.getElementById('refreshBtn').addEventListener('click', loadAllNews);

// Initial load, then keep refreshing in the background so pings stay current.
loadAllNews();
setInterval(loadAllNews, AUTO_REFRESH_MINUTES * 60 * 1000);
