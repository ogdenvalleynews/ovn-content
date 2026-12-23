# OVN Content (`ogdenvalleynews/ovn-content`)

Central JSON data feeds, standalone interactive widgets, unified web feed engine, and static media assets powering **The Ogden Valley News** (`ogdenvalleynews.com`), **Ski Ogden Valley** (`skiogdenvalley.org`), and the native **OVN Android & iOS apps** (`com.ogdenvalleynews.ovn`).

## Repository Structure

```
ovn-content/
├── .github/workflows/      # Scheduled & push-triggered GitHub Actions pipelines
├── scripts/                # Python data-collection and JSON-builder scripts
├── widgets/                # Standalone self-contained Weebly hub & daily widgets
├── images/                 # Article, gallery, and feature photography (WebP/JPG)
│   └── ski/                # Ski Ogden Valley static media assets
│       ├── background/     # Site & app background assets
│       ├── logos/          # Publication, resort, and sponsor logos
│       └── maps/           # Interactive 3D terrain & ski map assets
├── ovn-engine.css          # Unified Weebly feed engine stylesheet (GitHub Pages)
├── ovn-engine.js           # Unified Weebly feed engine & site-wide search (GitHub Pages)
├── ovn-page-comments.json  # Shared editorial commentary & local takeaways (triggers rebuilds)
├── ovn-sections.json       # Dynamic navigation menu for OVN Android & iOS apps
├── ovn-app-version.json    # Mobile app release & update notice configuration
└── ovn-*.json              # Automated data feeds & editorial content JSON feeds
```

## Standalone Web Widgets (`widgets/`)

All standalone widgets self-inject their own scoped CSS, typography, and third-party libraries (Chart.js / Leaflet) and automatically replace `.ovn-editor-placeholder` frames on the live Weebly site.

| Widget File | Target Page | Container ID | Data Feed(s) | Delivery |
| ----- | ----- | ----- | ----- | ----- |
| `widgets/ovn-economy-hub.js` | `economy.html` | `#ovn-econ-hub` | `ovn-economy.json` | jsDelivr (`@main`) |
| `widgets/ovn-weather-suite.js` | `weather.html` | `#ovn-full-weather-container` | Live NWS/WU + `ovn-water.json`, `ovn-air-quality.json` | jsDelivr (`@main`) |
| `widgets/ovn-traffic-hub.js` | `traffic.html` | `#ovn-traffic-hub` | `ovn-ski-data.json`, `ovn-traffic-aadt.json` | jsDelivr (`@main`) |
| `widgets/ovn-ski-hub.js` | `ski-ogden-valley.html` | `#ovn-ski-hub` | `ovn-ski-data.json`, `ovn-sponsors.json` | jsDelivr (`@main`) |
| `widgets/ovn-history-quote.js` | Homepage / Daily | `#ovn-history-quote-container` | `ovn-today-in-history.json` + Wikipedia & DummyJSON APIs | GitHub Pages |

> **Cache Busting:** When updating a widget in `widgets/`, increment the `?v=` query parameter in the corresponding Weebly Embed Code element (e.g., `?v=1` → `?v=2`) so browsers and jsDelivr serve the latest version immediately.

## Automated Pipelines & Workflows

| Workflow (`.github/workflows/`) | Script | Output File | Cadence / Triggers | Primary Sources |
| ----- | ----- | ----- | ----- | ----- |
| `update-economy.yml` | `scripts/update_economy.py` | `ovn-economy.json` | Weekly (Mon + retries) & push to `ovn-page-comments.json` | Realtor.com (ZIP 84310), FRED / BLS / U.S. Census, OVC & Utah Tax Commission |
| `update-water.yml` | `scripts/update_water.py` | `ovn-water.json` | Hourly & push to `ovn-page-comments.json` | NRCS SNOTEL (#332 Ben Lomond, #634 Monte Cristo), USGS (#10137500), USBR Pineview |
| `update-air-quality.yml` | `scripts/update_air_quality.py` | `ovn-air-quality.json` | Every 2 hours & push to `ovn-page-comments.json` | Utah DEQ (Harrisville), EPA AirNow |
| `update-traffic-aadt.yml` | `scripts/update_traffic_aadt.py` | `ovn-traffic-aadt.json` | Weekly (Mon + retries) & push to `ovn-page-comments.json` | UDOT ArcGIS AADT (SR-39, SR-167, North Ogden Divide, SR-158, SR-226, Monte Cristo) |
| `update-ski-data.yml` | `scripts/fetch_ski_data.py` | `ovn-ski-data.json` | Frequent schedule & manual dispatch | UDOT Traffic/Cams/RWIS, TomTom Flow, Weather Underground, Ski Resorts |
| `update-app-stats.yml` | `scripts/update_app_stats.py` | `ovn-app-stats.json` | Daily (12:30 UTC) & manual dispatch | Google Play Cloud Storage Reports, Apple App Store Connect Sales Reports |
| `update-sections.yml` | Inline Python | Mirrors `ovn-sections.json` | Push to `ovn-sections.json` | Syncs menu JSON to `apollux57/ovn-content` for legacy mobile app builds |

## Editorial & Desktop Publishing Tools

Content and commentary JSON files are maintained with companion desktop tools and pushed directly to `main`:

* **OVN Publisher (`ovn_publisher_v32.pyw`):** Manages the 19 editorial JSON feeds (Articles, Featured, Business, Events, Municipal feeds, Opinion, History, Obituaries, Print Archives, and Photo Galleries), the 366-day `ovn-today-in-history.json` Utah calendar, WebP image batch conversion, and download metrics.

* **OVN Page Comments Publisher (`ovn_page_comments_publisher.pyw`):** Edits and publishes `ovn-page-comments.json` for per-tab *What It Means Locally* takeaways, municipal licensing/tax entries, and custom briefings. Pushing updates automatically triggers `update-economy.yml`, `update-water.yml`, `update-air-quality.yml`, and `update-traffic-aadt.yml`.

* **OVN Sections / App Publisher (`ovn_sections_publisher.py`):** Manages `ovn-sections.json` and `ovn-app-version.json` for the Android and iOS mobile apps.

## Required GitHub Actions Secrets

Configure under **Settings → Secrets and variables → Actions**:

* **Economy:** `FRED_API_KEY`

* **Weather, Air Quality, Ski & Traffic:** `AIRNOW_API_KEY`, `UDOT_API_KEY`, `TOMTOM_API_KEY`, `WU_API_KEY`

* **Google Play Stats:** `GP_BUCKET_ID`, `GP_SERVICE_ACCOUNT_JSON`

* **Apple App Store Stats:** `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_ID`, `APPLE_VENDOR_NUMBER`, `APPLE_SKU` *(optional)*

* **Legacy App Mirror:** `LEGACY_SYNC_TOKEN`

## Hosting & Endpoints

* **GitHub Pages (`main` / root):** `https://ogdenvalleynews.github.io/ovn-content/` — serves `ovn-engine.css`, `ovn-engine.js`, and `widgets/ovn-history-quote.js`.

* **jsDelivr CDN:** `https://cdn.jsdelivr.net/gh/ogdenvalleynews/ovn-content@main/widgets/` — serves the four interactive hub widgets.

* **Raw JSON Feeds:** `https://raw.githubusercontent.com/ogdenvalleynews/ovn-content/main/` — consumed directly by the web engine, hub widgets, and mobile apps.

## Copyright & License

Copyright © 2026 **S R Communications, Corp. / The Ogden Valley News**. All rights reserved.

All articles, photography, graphics, data compilations, and custom code in this repository are proprietary and may not be copied, redistributed, or republished without written permission.
