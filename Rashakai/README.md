# Rakshak AI

Rakshak AI is a MERN-based disaster safety workspace for personalized risk awareness, live hazard data, safe-route planning, shelter discovery, scenario simulation, and AI-assisted safety guidance.

## What is included

- Responsive React dashboard with live alerts and a personalized safety brief
- Leaflet risk map with flood, landslide, tsunami, and USGS earthquake layers
- Safe-route comparison and nearby shelter capacity
- Interactive "What-If?" simulator with savable scenarios
- Disaster-specific safety guides and emergency checklists
- Express API with optional MongoDB, Gemini, and AccuWeather integrations
- Realistic demo fallbacks when external credentials are not configured

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and replace the placeholder values. Never commit `.env`.
3. Start the React app and API together with `npm run dev`.

The frontend normally opens at `http://localhost:5173` and the API runs at `http://localhost:5001`. If port 5173 is busy, Vite prints the next available port.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `MONGO_URL` | MongoDB Atlas connection URI used to persist scenarios |
| `GEMINI_API_KEY` | Generates the personalized safety brief |
| `GEMINI_MODEL` | Optional Gemini model override |
| `ACCUWEATHER_API_KEY` | Current conditions and forecast data |
| `PORT` | Express API port; defaults to `5001` |
| `CLIENT_ORIGIN` | Allowed frontend origin for CORS |

AccuWeather is used for weather and severe-weather context. Earthquake events come from the official USGS feed because AccuWeather is not an earthquake catalogue. Tsunami and official evacuation warnings should be connected to the appropriate government feed for the target deployment region.

## Useful commands

```bash
npm run dev          # frontend + API
npm run dev:client   # frontend only
npm run dev:server   # API only
npm run build        # production frontend build
npm start            # API without watch mode
```

## Safety note

Rakshak AI provides planning support and situational awareness. It must not be presented as a replacement for instructions from disaster-management authorities, emergency services, or verified government alerting channels.
