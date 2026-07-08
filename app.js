// ---- Regions: each one is a point on the globe + a public news feed for that area ----
// Coordinates are rough centroids, just enough to place a marker in the right part of the world.
// rss2json.com turns any RSS feed into JSON and adds the CORS headers browsers require,
// so this page can fetch news directly without needing our own backend server.
const RSS2JSON_ENDPOINT = 'https://api.rss2json.com/v1/api.json?rss_url=';
const COUNTRIES_GEOJSON_URL = 'https://unpkg.com/globe.gl/example/datasets/ne_110m_admin_0_countries.geojson';
const WEATHER_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

// Declared up front (not just where first used) because pointOfView()/onZoom below can
// synchronously fire a zoom callback that reads `mode` before later code would run.
let mode = 'news';
let weatherLoaded = false;

const REGIONS = [
  { name: 'North America', lat: 45, lng: -100, feed: 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml' },
  { name: 'Latin America', lat: -15, lng: -60, feed: 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml' },
  { name: 'Europe', lat: 50, lng: 15, feed: 'https://feeds.bbci.co.uk/news/world/europe/rss.xml' },
  { name: 'Middle East', lat: 27, lng: 45, feed: 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml' },
  { name: 'Africa', lat: 2, lng: 20, feed: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml' },
  { name: 'Asia', lat: 30, lng: 100, feed: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml' },
  { name: 'Australia & Oceania', lat: -25, lng: 135, feed: 'https://feeds.bbci.co.uk/news/world/australia/rss.xml' },
];

// Google Earth-style progressive reveal, tiered by zoom altitude (see visibleTier()):
// major cities always show; country capitals appear next; then notable cities + US state
// capitals; then landmarks once you're zoomed in close.
const CITIES_MAJOR = [
  { name: 'New York', lat: 40.7128, lng: -74.0060 }, { name: 'London', lat: 51.5074, lng: -0.1278 },
  { name: 'Tokyo', lat: 35.6762, lng: 139.6503 }, { name: 'Beijing', lat: 39.9042, lng: 116.4074 },
  { name: 'Delhi', lat: 28.6139, lng: 77.2090 }, { name: 'Cairo', lat: 30.0444, lng: 31.2357 },
  { name: 'Moscow', lat: 55.7558, lng: 37.6173 }, { name: 'Sydney', lat: -33.8688, lng: 151.2093 },
  { name: 'São Paulo', lat: -23.5505, lng: -46.6333 }, { name: 'Lagos', lat: 6.5244, lng: 3.3792 },
  { name: 'Dubai', lat: 25.2048, lng: 55.2708 }, { name: 'Los Angeles', lat: 34.0522, lng: -118.2437 },
].map(d => ({ ...d, kind: 'city' }));

// One capital per country (name, country, lat, lng) — used for labels, weather stations,
// and to color each country's polygon fill by that capital's current temperature.
const CAPITALS = [
  { name: 'Algiers', country: 'Algeria', lat: 36.7538, lng: 3.0588 }, { name: 'Luanda', country: 'Angola', lat: -8.8390, lng: 13.2894 },
  { name: 'Porto-Novo', country: 'Benin', lat: 6.4969, lng: 2.6289 }, { name: 'Gaborone', country: 'Botswana', lat: -24.6282, lng: 25.9231 },
  { name: 'Ouagadougou', country: 'Burkina Faso', lat: 12.3714, lng: -1.5197 }, { name: 'Gitega', country: 'Burundi', lat: -3.4264, lng: 29.9306 },
  { name: 'Praia', country: 'Cabo Verde', lat: 14.9330, lng: -23.5133 }, { name: 'Yaoundé', country: 'Cameroon', lat: 3.8480, lng: 11.5021 },
  { name: 'Bangui', country: 'Central African Republic', lat: 4.3947, lng: 18.5582 }, { name: 'N’Djamena', country: 'Chad', lat: 12.1348, lng: 15.0557 },
  { name: 'Moroni', country: 'Comoros', lat: -11.7172, lng: 43.2473 }, { name: 'Brazzaville', country: 'Republic of Congo', lat: -4.2634, lng: 15.2429 },
  { name: 'Kinshasa', country: 'Democratic Republic of the Congo', lat: -4.4419, lng: 15.2663 }, { name: 'Djibouti City', country: 'Djibouti', lat: 11.8251, lng: 42.5903 },
  { name: 'Malabo', country: 'Equatorial Guinea', lat: 3.7523, lng: 8.7742 }, { name: 'Asmara', country: 'Eritrea', lat: 15.3229, lng: 38.9251 },
  { name: 'Mbabane', country: 'Eswatini', lat: -26.3054, lng: 31.1367 }, { name: 'Addis Ababa', country: 'Ethiopia', lat: 9.0300, lng: 38.7400 },
  { name: 'Libreville', country: 'Gabon', lat: 0.4162, lng: 9.4673 }, { name: 'Banjul', country: 'Gambia', lat: 13.4549, lng: -16.5790 },
  { name: 'Accra', country: 'Ghana', lat: 5.6037, lng: -0.1870 }, { name: 'Conakry', country: 'Guinea', lat: 9.6412, lng: -13.5784 },
  { name: 'Bissau', country: 'Guinea-Bissau', lat: 11.8636, lng: -15.5977 }, { name: 'Yamoussoukro', country: 'Ivory Coast', lat: -6.8276, lng: -5.2893 },
  { name: 'Nairobi', country: 'Kenya', lat: -1.2921, lng: 36.8219 }, { name: 'Maseru', country: 'Lesotho', lat: -29.3142, lng: 27.4869 },
  { name: 'Monrovia', country: 'Liberia', lat: 6.2907, lng: -10.7605 }, { name: 'Tripoli', country: 'Libya', lat: 32.8872, lng: 13.1913 },
  { name: 'Antananarivo', country: 'Madagascar', lat: -18.8792, lng: 47.5079 }, { name: 'Lilongwe', country: 'Malawi', lat: -13.9626, lng: 33.7741 },
  { name: 'Bamako', country: 'Mali', lat: 12.6392, lng: -8.0029 }, { name: 'Nouakchott', country: 'Mauritania', lat: 18.0735, lng: -15.9582 },
  { name: 'Port Louis', country: 'Mauritius', lat: -20.1609, lng: 57.5012 }, { name: 'Rabat', country: 'Morocco', lat: 34.0209, lng: -6.8416 },
  { name: 'Maputo', country: 'Mozambique', lat: -25.9692, lng: 32.5732 }, { name: 'Windhoek', country: 'Namibia', lat: -22.5609, lng: 17.0658 },
  { name: 'Niamey', country: 'Niger', lat: 13.5137, lng: 2.1098 }, { name: 'Abuja', country: 'Nigeria', lat: 9.0765, lng: 7.3986 },
  { name: 'Kigali', country: 'Rwanda', lat: -1.9403, lng: 30.0596 }, { name: 'São Tomé', country: 'Sao Tome and Principe', lat: 0.3302, lng: 6.7333 },
  { name: 'Dakar', country: 'Senegal', lat: 14.7167, lng: -17.4677 }, { name: 'Victoria', country: 'Seychelles', lat: -4.6191, lng: 55.4513 },
  { name: 'Freetown', country: 'Sierra Leone', lat: 8.4657, lng: -13.2317 }, { name: 'Mogadishu', country: 'Somalia', lat: 2.0469, lng: 45.3182 },
  { name: 'Pretoria', country: 'South Africa', lat: -25.7479, lng: 28.2293 }, { name: 'Juba', country: 'South Sudan', lat: 4.8594, lng: 31.5713 },
  { name: 'Khartoum', country: 'Sudan', lat: 15.5007, lng: 32.5599 }, { name: 'Dodoma', country: 'Tanzania', lat: -6.1630, lng: 35.7516 },
  { name: 'Lomé', country: 'Togo', lat: 6.1725, lng: 1.2314 }, { name: 'Tunis', country: 'Tunisia', lat: 36.8065, lng: 10.1815 },
  { name: 'Kampala', country: 'Uganda', lat: 0.3476, lng: 32.5825 }, { name: 'Lusaka', country: 'Zambia', lat: -15.3875, lng: 28.3228 },
  { name: 'Harare', country: 'Zimbabwe', lat: -17.8252, lng: 31.0335 },
  { name: 'Manama', country: 'Bahrain', lat: 26.2285, lng: 50.5860 }, { name: 'Tehran', country: 'Iran', lat: 35.6892, lng: 51.3890 },
  { name: 'Baghdad', country: 'Iraq', lat: 33.3152, lng: 44.3661 }, { name: 'Jerusalem', country: 'Israel', lat: 31.7683, lng: 35.2137 },
  { name: 'Amman', country: 'Jordan', lat: 31.9454, lng: 35.9284 }, { name: 'Kuwait City', country: 'Kuwait', lat: 29.3759, lng: 47.9774 },
  { name: 'Beirut', country: 'Lebanon', lat: 33.8938, lng: 35.5018 }, { name: 'Muscat', country: 'Oman', lat: 23.5880, lng: 58.3829 },
  { name: 'Ramallah', country: 'Palestine', lat: 31.9038, lng: 35.2034 }, { name: 'Doha', country: 'Qatar', lat: 25.2854, lng: 51.5310 },
  { name: 'Riyadh', country: 'Saudi Arabia', lat: 24.7136, lng: 46.6753 }, { name: 'Damascus', country: 'Syria', lat: 33.5138, lng: 36.2765 },
  { name: 'Ankara', country: 'Turkey', lat: 39.9334, lng: 32.8597 }, { name: 'Abu Dhabi', country: 'United Arab Emirates', lat: 24.4539, lng: 54.3773 },
  { name: 'Sana’a', country: 'Yemen', lat: 15.3694, lng: 44.1910 },
  { name: 'Astana', country: 'Kazakhstan', lat: 51.1605, lng: 71.4704 }, { name: 'Bishkek', country: 'Kyrgyzstan', lat: 42.8746, lng: 74.5698 },
  { name: 'Dushanbe', country: 'Tajikistan', lat: 38.5598, lng: 68.7870 }, { name: 'Ashgabat', country: 'Turkmenistan', lat: 37.9601, lng: 58.3261 },
  { name: 'Tashkent', country: 'Uzbekistan', lat: 41.2995, lng: 69.2401 },
  { name: 'Kabul', country: 'Afghanistan', lat: 34.5553, lng: 69.2075 }, { name: 'Dhaka', country: 'Bangladesh', lat: 23.8103, lng: 90.4125 },
  { name: 'Thimphu', country: 'Bhutan', lat: 27.4712, lng: 89.6339 }, { name: 'New Delhi', country: 'India', lat: 28.6139, lng: 77.2090 },
  { name: 'Malé', country: 'Maldives', lat: 4.1755, lng: 73.5093 }, { name: 'Kathmandu', country: 'Nepal', lat: 27.7172, lng: 85.3240 },
  { name: 'Islamabad', country: 'Pakistan', lat: 33.6844, lng: 73.0479 }, { name: 'Colombo', country: 'Sri Lanka', lat: 6.9271, lng: 79.8612 },
  { name: 'Bandar Seri Begawan', country: 'Brunei', lat: 4.9031, lng: 114.9398 }, { name: 'Phnom Penh', country: 'Cambodia', lat: 11.5564, lng: 104.9282 },
  { name: 'Jakarta', country: 'Indonesia', lat: -6.2088, lng: 106.8456 }, { name: 'Vientiane', country: 'Laos', lat: 17.9757, lng: 102.6331 },
  { name: 'Kuala Lumpur', country: 'Malaysia', lat: 3.1390, lng: 101.6869 }, { name: 'Naypyidaw', country: 'Myanmar', lat: 19.7633, lng: 96.0785 },
  { name: 'Manila', country: 'Philippines', lat: 14.5995, lng: 120.9842 }, { name: 'Singapore', country: 'Singapore', lat: 1.3521, lng: 103.8198 },
  { name: 'Bangkok', country: 'Thailand', lat: 13.7563, lng: 100.5018 }, { name: 'Dili', country: 'Timor-Leste', lat: -8.5569, lng: 125.5603 },
  { name: 'Hanoi', country: 'Vietnam', lat: 21.0278, lng: 105.8342 },
  { name: 'Beijing', country: 'China', lat: 39.9042, lng: 116.4074 }, { name: 'Tokyo', country: 'Japan', lat: 35.6762, lng: 139.6503 },
  { name: 'Ulaanbaatar', country: 'Mongolia', lat: 47.8864, lng: 106.9057 }, { name: 'Pyongyang', country: 'North Korea', lat: 39.0392, lng: 125.7625 },
  { name: 'Seoul', country: 'South Korea', lat: 37.5665, lng: 126.9780 }, { name: 'Taipei', country: 'Taiwan', lat: 25.0330, lng: 121.5654 },
  { name: 'Tirana', country: 'Albania', lat: 41.3275, lng: 19.8187 }, { name: 'Andorra la Vella', country: 'Andorra', lat: 42.5063, lng: 1.5218 },
  { name: 'Vienna', country: 'Austria', lat: 48.2082, lng: 16.3738 }, { name: 'Minsk', country: 'Belarus', lat: 53.9006, lng: 27.5590 },
  { name: 'Brussels', country: 'Belgium', lat: 50.8503, lng: 4.3517 }, { name: 'Sarajevo', country: 'Bosnia and Herzegovina', lat: 43.8563, lng: 18.4131 },
  { name: 'Sofia', country: 'Bulgaria', lat: 42.6977, lng: 23.3219 }, { name: 'Zagreb', country: 'Croatia', lat: 45.8150, lng: 15.9819 },
  { name: 'Nicosia', country: 'Cyprus', lat: 35.1856, lng: 33.3823 }, { name: 'Prague', country: 'Czech Republic', lat: 50.0755, lng: 14.4378 },
  { name: 'Copenhagen', country: 'Denmark', lat: 55.6761, lng: 12.5683 }, { name: 'Tallinn', country: 'Estonia', lat: 59.4370, lng: 24.7536 },
  { name: 'Helsinki', country: 'Finland', lat: 60.1699, lng: 24.9384 }, { name: 'Paris', country: 'France', lat: 48.8566, lng: 2.3522 },
  { name: 'Berlin', country: 'Germany', lat: 52.5200, lng: 13.4050 }, { name: 'Athens', country: 'Greece', lat: 37.9838, lng: 23.7275 },
  { name: 'Budapest', country: 'Hungary', lat: 47.4979, lng: 19.0402 }, { name: 'Reykjavik', country: 'Iceland', lat: 64.1466, lng: -21.9426 },
  { name: 'Dublin', country: 'Ireland', lat: 53.3498, lng: -6.2603 }, { name: 'Rome', country: 'Italy', lat: 41.9028, lng: 12.4964 },
  { name: 'Pristina', country: 'Kosovo', lat: 42.6629, lng: 21.1655 }, { name: 'Riga', country: 'Latvia', lat: 56.9496, lng: 24.1052 },
  { name: 'Vaduz', country: 'Liechtenstein', lat: 47.1410, lng: 9.5209 }, { name: 'Vilnius', country: 'Lithuania', lat: 54.6872, lng: 25.2797 },
  { name: 'Luxembourg City', country: 'Luxembourg', lat: 49.6116, lng: 6.1319 }, { name: 'Valletta', country: 'Malta', lat: 35.8989, lng: 14.5146 },
  { name: 'Chisinau', country: 'Moldova', lat: 47.0105, lng: 28.8638 }, { name: 'Monaco', country: 'Monaco', lat: 43.7384, lng: 7.4246 },
  { name: 'Podgorica', country: 'Montenegro', lat: 42.4304, lng: 19.2594 }, { name: 'Amsterdam', country: 'Netherlands', lat: 52.3676, lng: 4.9041 },
  { name: 'Skopje', country: 'North Macedonia', lat: 41.9981, lng: 21.4254 }, { name: 'Oslo', country: 'Norway', lat: 59.9139, lng: 10.7522 },
  { name: 'Warsaw', country: 'Poland', lat: 52.2297, lng: 21.0122 }, { name: 'Lisbon', country: 'Portugal', lat: 38.7223, lng: -9.1393 },
  { name: 'Bucharest', country: 'Romania', lat: 44.4268, lng: 26.1025 }, { name: 'Moscow', country: 'Russia', lat: 55.7558, lng: 37.6173 },
  { name: 'San Marino', country: 'San Marino', lat: 43.9424, lng: 12.4578 }, { name: 'Belgrade', country: 'Serbia', lat: 44.7866, lng: 20.4489 },
  { name: 'Bratislava', country: 'Slovakia', lat: 48.1486, lng: 17.1077 }, { name: 'Ljubljana', country: 'Slovenia', lat: 46.0569, lng: 14.5058 },
  { name: 'Madrid', country: 'Spain', lat: 40.4168, lng: -3.7038 }, { name: 'Stockholm', country: 'Sweden', lat: 59.3293, lng: 18.0686 },
  { name: 'Bern', country: 'Switzerland', lat: 46.9480, lng: 7.4474 }, { name: 'Kyiv', country: 'Ukraine', lat: 50.4501, lng: 30.5234 },
  { name: 'London', country: 'United Kingdom', lat: 51.5074, lng: -0.1278 }, { name: 'Vatican City', country: 'Vatican City', lat: 41.9029, lng: 12.4534 },
  { name: 'Saint John’s', country: 'Antigua and Barbuda', lat: 17.1274, lng: -61.8468 }, { name: 'Nassau', country: 'Bahamas', lat: 25.0480, lng: -77.3554 },
  { name: 'Bridgetown', country: 'Barbados', lat: 13.1132, lng: -59.5988 }, { name: 'Belmopan', country: 'Belize', lat: 17.2510, lng: -88.7590 },
  { name: 'Ottawa', country: 'Canada', lat: 45.4215, lng: -75.6972 }, { name: 'San José', country: 'Costa Rica', lat: 9.9281, lng: -84.0907 },
  { name: 'Havana', country: 'Cuba', lat: 23.1136, lng: -82.3666 }, { name: 'Roseau', country: 'Dominica', lat: 15.3092, lng: -61.3794 },
  { name: 'Santo Domingo', country: 'Dominican Republic', lat: 18.4861, lng: -69.9312 }, { name: 'San Salvador', country: 'El Salvador', lat: 13.6929, lng: -89.2182 },
  { name: 'St. George’s', country: 'Grenada', lat: 12.0561, lng: -61.7488 }, { name: 'Guatemala City', country: 'Guatemala', lat: 14.6349, lng: -90.5069 },
  { name: 'Port-au-Prince', country: 'Haiti', lat: 18.5944, lng: -72.3074 }, { name: 'Tegucigalpa', country: 'Honduras', lat: 14.0723, lng: -87.1921 },
  { name: 'Kingston', country: 'Jamaica', lat: 17.9714, lng: -76.7936 }, { name: 'Mexico City', country: 'Mexico', lat: 19.4326, lng: -99.1332 },
  { name: 'Managua', country: 'Nicaragua', lat: 12.1150, lng: -86.2362 }, { name: 'Panama City', country: 'Panama', lat: 8.9824, lng: -79.5199 },
  { name: 'Basseterre', country: 'Saint Kitts and Nevis', lat: 17.3026, lng: -62.7177 }, { name: 'Castries', country: 'Saint Lucia', lat: 14.0101, lng: -60.9875 },
  { name: 'Kingstown', country: 'Saint Vincent and the Grenadines', lat: 13.1600, lng: -61.2248 }, { name: 'Port of Spain', country: 'Trinidad and Tobago', lat: 10.6549, lng: -61.5019 },
  { name: 'Washington, D.C.', country: 'United States', lat: 38.9072, lng: -77.0369 },
  { name: 'Buenos Aires', country: 'Argentina', lat: -34.6037, lng: -58.3816 }, { name: 'La Paz', country: 'Bolivia', lat: -16.5000, lng: -68.1500 },
  { name: 'Brasília', country: 'Brazil', lat: -15.7939, lng: -47.8828 }, { name: 'Santiago', country: 'Chile', lat: -33.4489, lng: -70.6693 },
  { name: 'Bogotá', country: 'Colombia', lat: 4.7110, lng: -74.0721 }, { name: 'Quito', country: 'Ecuador', lat: -0.1807, lng: -78.4678 },
  { name: 'Georgetown', country: 'Guyana', lat: 6.8013, lng: -58.1551 }, { name: 'Asunción', country: 'Paraguay', lat: -25.2637, lng: -57.5759 },
  { name: 'Lima', country: 'Peru', lat: -12.0464, lng: -77.0428 }, { name: 'Paramaribo', country: 'Suriname', lat: 5.8520, lng: -55.2038 },
  { name: 'Montevideo', country: 'Uruguay', lat: -34.9011, lng: -56.1645 }, { name: 'Caracas', country: 'Venezuela', lat: 10.4806, lng: -66.9036 },
  { name: 'Canberra', country: 'Australia', lat: -35.2809, lng: 149.1300 }, { name: 'Suva', country: 'Fiji', lat: -18.1248, lng: 178.4501 },
  { name: 'Tarawa', country: 'Kiribati', lat: 1.4518, lng: 172.9717 }, { name: 'Majuro', country: 'Marshall Islands', lat: 7.1164, lng: 171.1858 },
  { name: 'Palikir', country: 'Micronesia', lat: 6.9147, lng: 158.1610 }, { name: 'Yaren', country: 'Nauru', lat: -0.5477, lng: 166.9209 },
  { name: 'Wellington', country: 'New Zealand', lat: -41.2865, lng: 174.7762 }, { name: 'Ngerulmud', country: 'Palau', lat: 7.5006, lng: 134.6242 },
  { name: 'Port Moresby', country: 'Papua New Guinea', lat: -9.4438, lng: 147.1803 }, { name: 'Apia', country: 'Samoa', lat: -13.8506, lng: -171.7513 },
  { name: 'Honiara', country: 'Solomon Islands', lat: -9.4280, lng: 159.9498 }, { name: 'Nuku’alofa', country: 'Tonga', lat: -21.1789, lng: -175.1982 },
  { name: 'Funafuti', country: 'Tuvalu', lat: -8.5211, lng: 179.1962 }, { name: 'Port Vila', country: 'Vanuatu', lat: -17.7333, lng: 168.3273 },
].map(d => ({ ...d, kind: 'capital' }));

// Major cities that are not their country's capital, kept for global coverage/density.
const NOTABLE_CITIES = [
  { name: 'Toronto', lat: 43.6532, lng: -79.3832 }, { name: 'Chicago', lat: 41.8781, lng: -87.6298 },
  { name: 'Vancouver', lat: 49.2827, lng: -123.1207 }, { name: 'Johannesburg', lat: -26.2041, lng: 28.0473 },
  { name: 'Istanbul', lat: 41.0082, lng: 28.9784 }, { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
  { name: 'Karachi', lat: 24.8607, lng: 67.0011 }, { name: 'Shanghai', lat: 31.2304, lng: 121.4737 },
  { name: 'Hong Kong', lat: 22.3193, lng: 114.1694 }, { name: 'Auckland', lat: -36.8485, lng: 174.7633 },
  { name: 'Casablanca', lat: 33.5731, lng: -7.5898 }, { name: 'Rio de Janeiro', lat: -22.9068, lng: -43.1729 },
  { name: 'Cape Town', lat: -33.9249, lng: 18.4241 }, { name: 'Melbourne', lat: -37.8136, lng: 144.9631 },
  { name: 'Barcelona', lat: 41.3851, lng: 2.1734 }, { name: 'Osaka', lat: 34.6937, lng: 135.5023 },
  { name: 'Guangzhou', lat: 23.1291, lng: 113.2644 }, { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Frankfurt', lat: 50.1109, lng: 8.6821 }, { name: 'Milan', lat: 45.4642, lng: 9.1900 },
  { name: 'Saint Petersburg', lat: 59.9311, lng: 30.3609 }, { name: 'Houston', lat: 29.7604, lng: -95.3698 },
  { name: 'Miami', lat: 25.7617, lng: -80.1918 },
].map(d => ({ ...d, kind: 'city' }));

// All 50 US state capitals.
const US_STATE_CAPITALS = [
  { name: 'Montgomery', state: 'Alabama', lat: 32.3792, lng: -86.3077 }, { name: 'Juneau', state: 'Alaska', lat: 58.3019, lng: -134.4197 },
  { name: 'Phoenix', state: 'Arizona', lat: 33.4484, lng: -112.0740 }, { name: 'Little Rock', state: 'Arkansas', lat: 34.7465, lng: -92.2896 },
  { name: 'Sacramento', state: 'California', lat: 38.5816, lng: -121.4944 }, { name: 'Denver', state: 'Colorado', lat: 39.7392, lng: -104.9903 },
  { name: 'Hartford', state: 'Connecticut', lat: 41.7658, lng: -72.6734 }, { name: 'Dover', state: 'Delaware', lat: 39.1582, lng: -75.5244 },
  { name: 'Tallahassee', state: 'Florida', lat: 30.4383, lng: -84.2807 }, { name: 'Atlanta', state: 'Georgia', lat: 33.7490, lng: -84.3880 },
  { name: 'Honolulu', state: 'Hawaii', lat: 21.3069, lng: -157.8583 }, { name: 'Boise', state: 'Idaho', lat: 43.6150, lng: -116.2023 },
  { name: 'Springfield', state: 'Illinois', lat: 39.7817, lng: -89.6501 }, { name: 'Indianapolis', state: 'Indiana', lat: 39.7684, lng: -86.1581 },
  { name: 'Des Moines', state: 'Iowa', lat: 41.5868, lng: -93.6250 }, { name: 'Topeka', state: 'Kansas', lat: 39.0473, lng: -95.6752 },
  { name: 'Frankfort', state: 'Kentucky', lat: 38.2009, lng: -84.8733 }, { name: 'Baton Rouge', state: 'Louisiana', lat: 30.4515, lng: -91.1871 },
  { name: 'Augusta', state: 'Maine', lat: 44.3106, lng: -69.7795 }, { name: 'Annapolis', state: 'Maryland', lat: 38.9784, lng: -76.4922 },
  { name: 'Boston', state: 'Massachusetts', lat: 42.3601, lng: -71.0589 }, { name: 'Lansing', state: 'Michigan', lat: 42.7325, lng: -84.5555 },
  { name: 'Saint Paul', state: 'Minnesota', lat: 44.9537, lng: -93.0900 }, { name: 'Jackson', state: 'Mississippi', lat: 32.2988, lng: -90.1848 },
  { name: 'Jefferson City', state: 'Missouri', lat: 38.5767, lng: -92.1735 }, { name: 'Helena', state: 'Montana', lat: 46.5891, lng: -112.0391 },
  { name: 'Lincoln', state: 'Nebraska', lat: 40.8136, lng: -96.7026 }, { name: 'Carson City', state: 'Nevada', lat: 39.1638, lng: -119.7674 },
  { name: 'Concord', state: 'New Hampshire', lat: 43.2081, lng: -71.5376 }, { name: 'Trenton', state: 'New Jersey', lat: 40.2206, lng: -74.7597 },
  { name: 'Santa Fe', state: 'New Mexico', lat: 35.6870, lng: -105.9378 }, { name: 'Albany', state: 'New York', lat: 42.6526, lng: -73.7562 },
  { name: 'Raleigh', state: 'North Carolina', lat: 35.7796, lng: -78.6382 }, { name: 'Bismarck', state: 'North Dakota', lat: 46.8083, lng: -100.7837 },
  { name: 'Columbus', state: 'Ohio', lat: 39.9612, lng: -82.9988 }, { name: 'Oklahoma City', state: 'Oklahoma', lat: 35.4676, lng: -97.5164 },
  { name: 'Salem', state: 'Oregon', lat: 44.9429, lng: -123.0351 }, { name: 'Harrisburg', state: 'Pennsylvania', lat: 40.2732, lng: -76.8867 },
  { name: 'Providence', state: 'Rhode Island', lat: 41.8240, lng: -71.4128 }, { name: 'Columbia', state: 'South Carolina', lat: 34.0007, lng: -81.0348 },
  { name: 'Pierre', state: 'South Dakota', lat: 44.3683, lng: -100.3510 }, { name: 'Nashville', state: 'Tennessee', lat: 36.1627, lng: -86.7816 },
  { name: 'Austin', state: 'Texas', lat: 30.2672, lng: -97.7431 }, { name: 'Salt Lake City', state: 'Utah', lat: 40.7608, lng: -111.8910 },
  { name: 'Montpelier', state: 'Vermont', lat: 44.2601, lng: -72.5754 }, { name: 'Richmond', state: 'Virginia', lat: 37.5407, lng: -77.4360 },
  { name: 'Olympia', state: 'Washington', lat: 47.0379, lng: -122.9007 }, { name: 'Charleston', state: 'West Virginia', lat: 38.3498, lng: -81.6326 },
  { name: 'Madison', state: 'Wisconsin', lat: 43.0731, lng: -89.4012 }, { name: 'Cheyenne', state: 'Wyoming', lat: 41.1400, lng: -104.8202 },
].map(d => ({ ...d, kind: 'state-capital' }));

const LANDMARKS = [
  { name: 'Eiffel Tower', lat: 48.8584, lng: 2.2945 }, { name: 'Statue of Liberty', lat: 40.6892, lng: -74.0445 },
  { name: 'Great Pyramid of Giza', lat: 29.9792, lng: 31.1342 }, { name: 'Great Wall of China', lat: 40.3584, lng: 116.0176 },
  { name: 'Christ the Redeemer', lat: -22.9519, lng: -43.2105 }, { name: 'Sydney Opera House', lat: -33.8568, lng: 151.2153 },
  { name: 'Taj Mahal', lat: 27.1751, lng: 78.0421 }, { name: 'Colosseum', lat: 41.8902, lng: 12.4922 },
  { name: 'Big Ben', lat: 51.5007, lng: -0.1246 }, { name: 'Golden Gate Bridge', lat: 37.8199, lng: -122.4783 },
  { name: 'Machu Picchu', lat: -13.1631, lng: -72.5450 }, { name: 'Mount Fuji', lat: 35.3606, lng: 138.7274 },
].map(d => ({ ...d, kind: 'landmark' }));

// Every point that gets a live weather reading (landmarks are excluded — no need for weather there).
const WEATHER_POINTS = [...CITIES_MAJOR, ...CAPITALS, ...NOTABLE_CITIES, ...US_STATE_CAPITALS];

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

const cToF = c => (c * 9) / 5 + 32;
const kphToMph = kph => kph * 0.621371;

// WMO weather codes, as returned by Open-Meteo's `weather_code` field.
const WEATHER_CODES = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
  45: 'Fog', 48: 'Depositing rime fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle',
  56: 'Light freezing drizzle', 57: 'Freezing drizzle',
  61: 'Slight rain', 63: 'Rain', 65: 'Heavy rain',
  66: 'Light freezing rain', 67: 'Freezing rain',
  71: 'Slight snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
  80: 'Slight rain showers', 81: 'Rain showers', 82: 'Violent rain showers',
  85: 'Slight snow showers', 86: 'Heavy snow showers',
  95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm with hail',
};
const SEVERE_CODES = new Set([65, 67, 75, 82, 86, 96, 99]);
const WARNING_CODES = new Set([63, 66, 73, 81, 95]);

function weatherInfo(code) {
  return {
    label: WEATHER_CODES[code] || 'Unknown',
    severity: SEVERE_CODES.has(code) ? 'severe' : WARNING_CODES.has(code) ? 'warning' : 'normal',
  };
}

// Best-effort matching between our capital list's country names and the country
// boundary dataset's names, so a country's polygon can be colored by its capital's
// temperature. A handful of countries may not match and fall back to a neutral color.
const COUNTRY_KEY_ALIASES = {
  'united states': 'united states of america',
  'south korea': 'republic of korea',
  'north korea': 'democratic peoples republic of korea',
  'russia': 'russian federation',
  'czech republic': 'czechia',
  'tanzania': 'united republic of tanzania',
  'myanmar': 'myanmar burma',
  'eswatini': 'swaziland',
  'north macedonia': 'macedonia',
  'timorleste': 'east timor',
  'ivory coast': 'cote divoire',
  'republic of congo': 'congo brazzaville',
  'democratic republic of the congo': 'congo kinshasa',
  'cabo verde': 'cape verde',
  'bahamas': 'the bahamas',
  'vatican city': 'vatican',
};
function countryKey(rawName) {
  const n = (rawName || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ').trim();
  return COUNTRY_KEY_ALIASES[n] || n;
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

// ---- Set up the globe ----
const world = Globe()
  .globeImageUrl(makeOceanTexture())
  .showAtmosphere(true)
  .atmosphereColor('#22d3ee')
  .atmosphereAltitude(0.22)
  .polygonsData([])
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
  .labelSize(d => (d.kind === 'landmark' ? 0.55 : d.kind === 'capital' ? 0.5 : d.kind === 'state-capital' ? 0.42 : 0.45))
  .labelDotRadius(d => (d.kind === 'landmark' ? 0.35 : d.kind === 'capital' ? 0.3 : d.kind === 'state-capital' ? 0.22 : 0.25))
  .labelColor(d => (d.kind === 'landmark' ? '#f472b6' : d.kind === 'capital' ? '#fde047' : d.kind === 'state-capital' ? '#7dd3fc' : '#e2e8f0'))
  .labelResolution(2)
  .labelAltitude(0.012)
  .labelLabel(d => `<div style="color:#fff;font-weight:600">${d.name}</div><div style="color:#94a3b8;font-size:12px">${
    d.kind === 'landmark' ? 'Landmark' : d.kind === 'capital' ? `Capital of ${d.country}` : d.kind === 'state-capital' ? `${d.state} state capital` : 'City'
  }</div>`)
  .pointLat('lat')
  .pointLng('lng')
  (document.getElementById('globeViz'));

world.onZoom(({ altitude }) => updateVisibleEntities(altitude));

// Free spin: drag to rotate is built into globe.gl's controls; auto-rotate keeps it spinning when idle,
// kept slow so a moving target is easier to click, and paused entirely while hovering a point.
world.controls().autoRotate = true;
world.controls().autoRotateSpeed = 0.2;
world.controls().minDistance = 101; // lets the camera get close to the surface, Google Earth-style
world.controls().maxDistance = 1000;
world.pointOfView({ lat: 20, lng: 0, altitude: 2.2 }, 0); // instant, so it doesn't race the initial onZoom label update

// Each region starts with no articles until the first fetch resolves.
REGIONS.forEach(region => (region.articles = []));

let countriesGeoJson = [];
fetch(COUNTRIES_GEOJSON_URL)
  .then(res => res.json())
  .then(countries => {
    countriesGeoJson = countries.features;
    world.polygonsData(countriesGeoJson);
    applyNewsLayer(); // sets the (mode-appropriate) polygon fill now that data exists
  })
  .catch(() => {}); // globe still works fine without the solid landmasses if this fails

// ---- Zoom-based reveal: more labels (and, in weather mode, more weather points) the closer you get ----
function visibleTier(altitude, { includeLandmarks } = {}) {
  let items = CITIES_MAJOR;
  if (altitude <= 1.3) items = items.concat(CAPITALS);
  if (altitude <= 0.7) items = items.concat(NOTABLE_CITIES, US_STATE_CAPITALS);
  if (includeLandmarks && altitude <= 0.4) items = items.concat(LANDMARKS);
  return items;
}

function updateVisibleEntities(altitude) {
  world.labelsData(visibleTier(altitude, { includeLandmarks: true }));
  if (mode === 'weather') {
    const pts = visibleTier(altitude);
    world.pointsData(pts);
    world.ringsData(pts.filter(p => weatherInfo(p.weatherCode).severity !== 'normal'));
  }
}
updateVisibleEntities(2.2);

// ---- Mode switching: Live news pings vs. live weather (temperature/precipitation/wind) ----
function applyNewsLayer() {
  world
    .polygonCapColor(() => 'rgba(45, 212, 191, 0.45)')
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

function countryTempColor(feat) {
  const capital = CAPITALS.find(c => countryKey(c.country) === countryKey(feat.properties.ADMIN || feat.properties.NAME));
  return capital && typeof capital.tempC === 'number' ? tempToColor(capital.tempC) : 'rgba(100, 116, 139, 0.28)';
}

function weatherTooltip(d) {
  const hasTemp = typeof d.tempC === 'number';
  const info = weatherInfo(d.weatherCode);
  const warn = info.severity !== 'normal' ? ` ⚠️ ${info.label}` : ` ${info.label}`;
  return `<div style="color:#fff;font-weight:600">${d.name}${d.country ? ', ' + d.country : d.state ? ', ' + d.state : ''}</div>
    <div style="color:#94a3b8;font-size:12px">
      ${hasTemp ? `${d.tempC.toFixed(1)}°C / ${cToF(d.tempC).toFixed(1)}°F` : 'No data'}<br/>
      ${typeof d.precipMm === 'number' ? `Precip: ${d.precipMm.toFixed(1)} mm` : ''}<br/>
      ${typeof d.windKph === 'number' ? `Wind: ${d.windKph.toFixed(0)} kph / ${kphToMph(d.windKph).toFixed(0)} mph` : ''}<br/>
      ${hasTemp ? warn : ''}
    </div>`;
}

function applyWeatherLayer() {
  const altitude = world.pointOfView().altitude;
  world
    .polygonCapColor(feat => countryTempColor(feat))
    .pointColor(d => tempToColor(d.tempC))
    .pointAltitude(0.015)
    .pointRadius(0.55)
    .pointLabel(weatherTooltip)
    .ringColor(d => (weatherInfo(d.weatherCode).severity === 'severe' ? (t => `rgba(239, 68, 68, ${1 - t})`) : (t => `rgba(251, 146, 60, ${1 - t})`)))
    .ringMaxRadius(3)
    .ringPropagationSpeed(1.5)
    .ringRepeatPeriod(1400)
    .onPointClick(() => {});
  updateVisibleEntities(altitude);
}

async function loadWeather() {
  const lastUpdated = document.getElementById('lastUpdated');
  lastUpdated.textContent = 'Loading weather…';
  try {
    await Promise.all(chunkArray(WEATHER_POINTS, 100).map(async chunk => {
      const lats = chunk.map(c => c.lat).join(',');
      const lngs = chunk.map(c => c.lng).join(',');
      const res = await fetch(`${WEATHER_ENDPOINT}?latitude=${lats}&longitude=${lngs}&current=temperature_2m,precipitation,wind_speed_10m,weather_code`);
      const data = await res.json();
      chunk.forEach((pt, i) => {
        const entry = data[i];
        pt.tempC = entry?.current?.temperature_2m ?? null;
        pt.precipMm = entry?.current?.precipitation ?? null;
        pt.windKph = entry?.current?.wind_speed_10m ?? null;
        pt.weatherCode = entry?.current?.weather_code ?? null;
      });
    }));
    weatherLoaded = true;
  } catch (e) {
    lastUpdated.textContent = 'Weather unavailable';
    return;
  }
  applyWeatherLayer();
  if (countriesGeoJson.length) world.polygonsData([...countriesGeoJson]); // force polygon color re-evaluation
  updateGlobalTempStat();
  lastUpdated.textContent = `Updated ${new Date().toLocaleTimeString()}`;
}

function updateGlobalTempStat() {
  const valid = CAPITALS.filter(c => typeof c.tempC === 'number');
  const stat = document.getElementById('globalTempStat');
  if (!valid.length) { stat.textContent = ''; return; }
  const avgC = valid.reduce((sum, c) => sum + c.tempC, 0) / valid.length;
  stat.textContent = `Global avg (by capital, ${valid.length} countries): ${avgC.toFixed(1)}°C / ${cToF(avgC).toFixed(1)}°F`;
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

// Initial load, then keep refreshing in the background so pings/weather stay current.
loadAllNews();
setInterval(loadAllNews, AUTO_REFRESH_MINUTES * 60 * 1000);
setInterval(() => { if (weatherLoaded) loadWeather(); }, AUTO_REFRESH_MINUTES * 60 * 1000);
