# AirWatch v2 — API-driven air-quality monitoring

A full-stack React + Express + SQLite application for general-purpose and industrial/academic screening dashboards.

## Features
- City lookup and multiple saved monitoring locations
- Open-Meteo Air Quality API ingestion (current + hourly series)
- WHO 2021 and India NAAQS 2009 comparison profiles
- Averaging-window calculations (24-hour and 8-hour rolling means)
- Overview, alerts, trends, mitigation and locations screens
- CSV export of stored observations
- SQLite persistence with deduplication
- Forecast chart and pollutant-specific action guidance

## Run
Requires Node.js 18+.

Terminal 1:
```bash
cd server
npm install
npm run dev
```
Terminal 2:
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173.

## Important data interpretation
Open-Meteo supplies model-based air-quality estimates/forecasts, not certified local regulatory-station measurements. The spatial resolution varies by model/domain and grid cells may be several kilometres from the requested coordinates. Do not present this as a compliance certificate or substitute it for calibrated reference monitors. Current values are instantaneous model fields; comparison to guideline thresholds is made using rolling hourly means for the configured averaging window where enough hourly samples exist. Incomplete windows are labelled provisional.

WHO 2021 and India NAAQS 2009 values are included as comparison profiles. Confirm applicable legal standards, measurement methods, averaging conventions, and local requirements before official use. CO is converted from µg/m³ to mg/m³ for display in the India NAAQS profile.

## API
- GET /api/health
- GET /api/locations
- POST /api/locations `{ "city": "Bengaluru" }`
- DELETE /api/locations/:id
- POST /api/ingest?locationId=1
- POST /api/ingest/all
- GET /api/dashboard?locationId=1&standard=who
- GET /api/readings?locationId=1&pollutant=pm2_5&hours=168
- GET /api/alerts?locationId=1
- GET /api/export.csv?locationId=1

The backend automatically ingests saved locations every 60 minutes by default (configurable with INGEST_INTERVAL_MINUTES; minimum 15 minutes). The UI also supports manual refresh. Do not poll excessively.

## Production hardening
Add authentication/roles, rate limiting, audit logs, HTTPS, secrets management, backups, data retention policy, provider terms review, sensor calibration workflows, health checks and monitoring before deployment.
