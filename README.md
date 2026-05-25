# health

A private **health-metrics log** on your Solid pod. Optional (install from the store), not a default app.

Apple/Google/Samsung Health keep your most sensitive data in their cloud. This
keeps it **on your pod, private** (`/private/health/`) — owned by you.

## Features (v1)

- Log **weight, blood pressure, resting HR, sleep, water, mood, steps** (manual entry).
- A dashboard card per metric: latest value + a **trend sparkline**.
- One entry per metric per day (re-logging replaces it).

A web app can't read wearable sensors, so v1 is manual entry. Importing from
Apple Health / Google Fit exports (or a native bridge) is a future step.

## Data

A single private log at `<pod>/private/health/log.jsonld` — entries
`{ type, value, value2?, date }` (`schema:Dataset`). Reads/writes via
`window.xlogin.authFetch`.

## License

AGPL-3.0-only.
