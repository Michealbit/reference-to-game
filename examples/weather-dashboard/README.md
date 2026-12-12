# Atmos weather dashboard

A responsive city weather dashboard powered by the free Open-Meteo forecast and geocoding APIs. No API key is required.

## Run locally

```bash
cd examples/weather-dashboard/app
npm install
npm run dev
```

Open <http://127.0.0.1:5174/>. Build a static deployment with `npm run build`.

## Features

- Search cities with live geocoding suggestions
- Current conditions, apparent temperature, humidity, wind, precipitation chance, sunrise and sunset
- 12-hour temperature trend and rain probability, plus a seven-day outlook
- Celsius/Fahrenheit toggle and browser geolocation
- Responsive layout, loading/error states, and stale-request protection

Weather is fetched at runtime from `https://geocoding-api.open-meteo.com/v1/search` and `https://api.open-meteo.com/v1/forecast`. Geolocation requires permission and a secure context (HTTPS or localhost). No location is stored.
