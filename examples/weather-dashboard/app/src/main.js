const API = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
const $ = (selector) => document.querySelector(selector);
const state = { unit: 'C', place: { name: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276, timezone: 'Europe/London' }, forecast: null, requestId: 0, searchTimer: 0 };

const weatherInfo = (code) => {
  if (code === 0) return ['Clear sky', '☀'];
  if ([1, 2].includes(code)) return ['Partly cloudy', '⛅'];
  if (code === 3) return ['Overcast', '☁'];
  if ([45, 48].includes(code)) return ['Foggy', '〰'];
  if ([51, 53, 55, 56, 57].includes(code)) return ['Drizzle', '☂'];
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ['Rain showers', '🌧'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['Snow', '❄'];
  if ([95, 96, 99].includes(code)) return ['Thunderstorm', '⛈'];
  return ['Conditions unavailable', '◌'];
};

const toDisplayTemp = (celsius) => Math.round(state.unit === 'C' ? celsius : celsius * 9 / 5 + 32);
const tempLabel = (celsius) => `${toDisplayTemp(celsius)}°`;
const formatTime = (iso) => {
  if (!iso) return '--:--';
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: state.place.timezone }).format(new Date(iso));
};
const weekday = (iso, options = { weekday: 'short' }) => new Intl.DateTimeFormat(undefined, { ...options, timeZone: state.place.timezone }).format(new Date(`${iso}T12:00:00`));

function setStatus(message = '', error = false) {
  const el = $('#status'); el.textContent = message; el.classList.toggle('error', error); el.classList.toggle('visible', Boolean(message));
}

async function loadForecast(place = state.place) {
  const requestId = ++state.requestId;
  state.place = place;
  setStatus(`Loading weather for ${place.name}…`);
  $('#place-name').textContent = place.name;
  $('#place-meta').textContent = [place.admin1, place.country].filter(Boolean).join(', ') || 'Your location';
  try {
    const params = new URLSearchParams({
      latitude: String(place.latitude), longitude: String(place.longitude), timezone: place.timezone || 'auto',
      forecast_days: '7', temperature_unit: 'celsius', wind_speed_unit: 'kmh',
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m',
      hourly: 'temperature_2m,precipitation_probability,weather_code',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
    });
    const response = await fetch(`${API}?${params}`);
    if (!response.ok) throw new Error(`Weather service returned ${response.status}. Please try again.`);
    const data = await response.json();
    if (requestId !== state.requestId) return;
    if (!data.current || !data.hourly || !data.daily) throw new Error('The weather service returned incomplete forecast data.');
    state.forecast = data;
    render();
    setStatus('');
    $('#updated-at').textContent = `Updated ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date())}`;
  } catch (error) {
    if (requestId !== state.requestId) return;
    setStatus(error instanceof Error ? error.message : 'Could not load weather. Check your connection and try again.', true);
  }
}

function render() {
  const d = state.forecast;
  if (!d) return;
  const c = d.current, today = d.daily;
  const [condition, icon] = weatherInfo(c.weather_code);
  $('#condition-text').textContent = condition;
  $('#condition-icon').textContent = icon;
  $('#current-temp').textContent = String(toDisplayTemp(c.temperature_2m));
  $('#feels-like').textContent = `Feels like ${tempLabel(c.apparent_temperature)}`;
  $('#wind-value').innerHTML = `${Math.round(c.wind_speed_10m)} <small>km/h</small>`;
  $('#wind-direction').textContent = `Direction ${Math.round(c.wind_direction_10m)}°`;
  $('#humidity-value').innerHTML = `${Math.round(c.relative_humidity_2m)}<small>%</small>`;
  const currentHour = Math.max(0, d.hourly.time.findIndex((time) => time >= c.time));
  $('#rain-value').innerHTML = `${d.hourly.precipitation_probability[currentHour] ?? 0}<small>%</small>`;
  $('#sun-value').innerHTML = `${formatTime(today.sunrise[0])} <small>/</small> ${formatTime(today.sunset[0])}`;
  $('#today-range').textContent = `H: ${tempLabel(today.temperature_2m_max[0])}   L: ${tempLabel(today.temperature_2m_min[0])}`;
  $('#today-date').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: state.place.timezone }).format(new Date(`${today.time[0]}T12:00:00`));
  $('#local-time').textContent = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: state.place.timezone }).format(new Date());
  renderHourly(currentHour);
  renderDaily();
}

function renderHourly(start) {
  const h = state.forecast.hourly;
  const entries = Array.from({ length: 24 }, (_, i) => (start + i) % h.time.length);
  const temps = entries.map((i) => h.temperature_2m[i]);
  const min = Math.min(...temps) - 2, max = Math.max(...temps) + 2, range = Math.max(1, max - min);
  const points = temps.map((t, i) => `${(i / (temps.length - 1)) * 100},${56 - ((t - min) / range) * 40}`).join(' ');
  $('#hourly-chart').innerHTML = `<svg viewBox="0 0 100 64" preserveAspectRatio="none" role="img" aria-label="Temperature trend from ${tempLabel(Math.min(...temps))} to ${tempLabel(Math.max(...temps))}"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f5bb78" stop-opacity=".2"/><stop offset="1" stop-color="#f5bb78" stop-opacity="0"/></linearGradient></defs><polygon points="0,64 ${points} 100,64" fill="url(#fill)"/><polyline points="${points}" fill="none" stroke="#f5bb78" stroke-width=".8" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  $('#hourly-list').innerHTML = entries.slice(0, 12).map((idx, i) => {
    const time = h.time[idx];
    const label = i === 0 ? 'Now' : new Intl.DateTimeFormat(undefined, { hour: 'numeric', timeZone: state.place.timezone }).format(new Date(time));
    const [_, icon] = weatherInfo(h.weather_code[idx]);
    return `<div class="hour"><span class="hour-time">${label}</span><span class="hour-icon" aria-hidden="true">${icon}</span><b>${tempLabel(h.temperature_2m[idx])}</b><span class="hour-rain">${h.precipitation_probability[idx] ?? 0}%</span></div>`;
  }).join('');
}

function renderDaily() {
  const d = state.forecast.daily;
  const maxTemp = Math.max(...d.temperature_2m_max);
  const minTemp = Math.min(...d.temperature_2m_min);
  const span = Math.max(1, maxTemp - minTemp);
  $('#daily-list').innerHTML = d.time.map((day, i) => {
    const [label, icon] = weatherInfo(d.weather_code[i]);
    const left = ((d.temperature_2m_min[i] - minTemp) / span) * 100;
    const width = Math.max(8, ((d.temperature_2m_max[i] - d.temperature_2m_min[i]) / span) * 100);
    return `<div class="day-row"><span class="day-name">${i === 0 ? 'Today' : weekday(day)}</span><span class="day-icon" title="${label}" aria-label="${label}">${icon}</span><span class="day-rain">${d.precipitation_probability_max[i] ?? 0}%</span><span class="range-track"><i style="left:${left}%;width:${width}%"></i></span><b>${tempLabel(d.temperature_2m_max[i])}</b><span class="low-temp">${tempLabel(d.temperature_2m_min[i])}</span></div>`;
  }).join('');
}

async function searchPlaces(query) {
  const box = $('#suggestions');
  if (query.trim().length < 2) { box.classList.add('hidden'); return; }
  try {
    const params = new URLSearchParams({ name: query.trim(), count: '6', language: 'en', format: 'json' });
    const response = await fetch(`${GEOCODE}?${params}`);
    if (!response.ok) throw new Error('City search is temporarily unavailable.');
    const data = await response.json();
    if ($('#city-search').value.trim() !== query.trim()) return;
    const results = data.results || [];
    if (!results.length) { box.innerHTML = '<div class="empty-result">No places found</div>'; box.classList.remove('hidden'); return; }
    box.innerHTML = results.map((p, index) => `<button type="button" class="suggestion" role="option" data-index="${index}"><span class="suggestion-pin">⌖</span><span><b>${escapeHTML(p.name)}</b><small>${escapeHTML([p.admin1, p.country].filter(Boolean).join(', '))}</small></span></button>`).join('');
    box.classList.remove('hidden');
    box.querySelectorAll('.suggestion').forEach((button) => button.addEventListener('click', () => {
      const p = results[Number(button.dataset.index)];
      $('#city-search').value = '';
      box.classList.add('hidden');
      loadForecast(p);
    }));
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'City search failed.', true);
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

$('#search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const first = $('#suggestions .suggestion');
  if (first) first.click();
  else searchPlaces($('#city-search').value);
});
$('#city-search').addEventListener('input', (event) => {
  clearTimeout(state.searchTimer);
  const query = event.target.value;
  state.searchTimer = setTimeout(() => searchPlaces(query), 260);
});
$('#city-search').addEventListener('keydown', (event) => { if (event.key === 'Escape') $('#suggestions').classList.add('hidden'); });
document.addEventListener('click', (event) => { if (!event.target.closest('.search-wrap')) $('#suggestions').classList.add('hidden'); });
document.querySelectorAll('[data-unit]').forEach((button) => button.addEventListener('click', () => {
  state.unit = button.dataset.unit;
  document.querySelectorAll('[data-unit]').forEach((item) => { const active = item === button; item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active)); });
  render();
}));
$('#locate-btn').addEventListener('click', () => {
  if (!navigator.geolocation) return setStatus('Location is not supported by this browser.', true);
  setStatus('Finding your location…');
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    try {
      const params = new URLSearchParams({ latitude: String(coords.latitude), longitude: String(coords.longitude), timezone: 'auto', current: 'temperature_2m' });
      const response = await fetch(`${API}?${params}`);
      if (!response.ok) throw new Error('Could not resolve your location.');
      const data = await response.json();
      loadForecast({ name: 'Your location', country: '', latitude: coords.latitude, longitude: coords.longitude, timezone: data.timezone || 'auto' });
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Could not load your location.', true); }
  }, () => setStatus('Location permission was denied or unavailable.', true), { timeout: 10000, maximumAge: 300000 });
});

loadForecast();
