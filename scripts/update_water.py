import csv
import io
import json
import os
import time
import urllib.request
from datetime import datetime, timezone

OUTPUT_FILE = "ovn-water.json"
EDITORIAL_OVERRIDE_FILE = "ovn-economy-editorial.json"

# +1 hour daily retry skips automatically if the 14:00 UTC morning run succeeded cleanly
RETRY_CRONS = {"0 15 * * *"}

NRCS_DAILY_CSV_URL = (
    "https://wcc.sc.egov.usda.gov/reportGenerator/view_csv/"
    "customSingleStationReport/daily/{triplet}/-370,0/{elements}"
)
USGS_DV_JSON_URL = (
    "https://waterservices.usgs.gov/nwis/dv/?format=json"
    "&sites={sites}&period=P370D&siteStatus=all"
)

PINEVIEW_CAPACITY_AF = 110150.0  # Full conservation pool (acre-feet)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json,text/csv,text/plain,*/*",
}


def urlopen_with_retry(url, timeout=45, retries=3):
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            return urllib.request.urlopen(req, timeout=timeout)
        except Exception as exc:
            last_err = exc
            print(f"  Attempt {attempt} failed for {url[:85]}...: {exc}", flush=True)
            if attempt < retries:
                time.sleep(attempt * 4)
    raise last_err


def load_json_if_exists(path):
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def safe_float(val, default=None):
    try:
        if val in (None, "", "NA"):
            return default
        return float(val)
    except ValueError:
        return default


def should_skip_retry_run(prev_data, now_utc):
    """Skip the +1 hr retry run if today's primary morning update already completed cleanly."""
    event_name = os.environ.get("GITHUB_EVENT_NAME", "").strip()
    event_schedule = os.environ.get("GITHUB_EVENT_SCHEDULE", "").strip()
    if event_name != "schedule" or event_schedule not in RETRY_CRONS:
        return False

    meta = prev_data.get("_meta", {})
    degraded = meta.get("degraded_feeds") or []
    last_ok_str = meta.get("last_full_success_utc", "")
    if degraded or not last_ok_str:
        print(
            f"Daily retry ({event_schedule}) active: prior run incomplete or degraded "
            f"({degraded or 'no prior success'}). Proceeding...",
            flush=True,
        )
        return False

    try:
        last_ok = datetime.fromisoformat(last_ok_str.replace("Z", "+00:00"))
    except ValueError:
        return False

    today_window_start = now_utc.replace(hour=13, minute=0, second=0, microsecond=0)
    if last_ok >= today_window_start:
        print(
            f"Skipping daily retry ({event_schedule}): clean water update already completed at {last_ok_str}.",
            flush=True,
        )
        return True
    return False


def get_prev_card(prev_tab, index=None, label_contains=None):
    cards = (prev_tab or {}).get("cards") or []
    if label_contains:
        for c in cards:
            if label_contains.lower() in str(c.get("label", "")).lower():
                if c.get("value") not in (None, "", "—", "Unavailable"):
                    return c
    if index is not None and 0 <= index < len(cards):
        c = cards[index]
        if c.get("value") not in (None, "", "—", "Unavailable"):
            return c
    return None


def get_prev_highlight(prev_tab, label_contains):
    for h in (prev_tab or {}).get("highlights") or []:
        if label_contains.lower() in str(h.get("label", "")).lower():
            if h.get("value") not in (None, "", "—"):
                return h
    return None


def get_prev_chart(prev_tab, key):
    ch = (prev_tab or {}).get(key)
    if isinstance(ch, dict) and ch.get("series"):
        return ch
    return None


def fetch_nrcs_station(triplet, elements):
    url = NRCS_DAILY_CSV_URL.format(triplet=triplet, elements=elements)
    with urlopen_with_retry(url, timeout=40, retries=2) as resp:
        raw_lines = resp.read().decode("utf-8", errors="replace").splitlines()

    data_lines = [ln for ln in raw_lines if ln.strip() and not ln.lstrip().startswith("#")]
    if len(data_lines) < 2:
        return []

    reader = csv.DictReader(io.StringIO("\n".join(data_lines)))
    return [r for r in reader if r.get("Date")]


def fetch_usgs_daily(sites):
    url = USGS_DV_JSON_URL.format(sites=sites)
    with urlopen_with_retry(url, timeout=40, retries=2) as resp:
        payload = json.loads(resp.read().decode("utf-8"))

    series_map = {}
    for ts in payload.get("value", {}).get("timeSeries", []):
        site_code = ts["sourceInfo"]["siteCode"][0]["value"]
        param_code = ts["variable"]["variableCode"][0]["value"]
        pts = []
        for v in ts.get("values", [{}])[0].get("value", []):
            val_str = v.get("value")
            if val_str and val_str not in ("-999999", ""):
                try:
                    pts.append((v["dateTime"][:10], float(val_str)))
                except ValueError:
                    continue
        if pts:
            series_map[f"{site_code}:{param_code}"] = pts
    return series_map


def main():
    now_utc = datetime.now(timezone.utc)
    prev_data = load_json_if_exists(OUTPUT_FILE)
    prev_water = prev_data.get("tab", {})

    if should_skip_retry_run(prev_data, now_utc):
        return

    ed = load_json_if_exists(EDITORIAL_OVERRIDE_FILE)
    ed_water = ed.get("water", {})
    now_str = now_utc.strftime("%B %d, %Y").replace(" 0", " ")
    degraded_feeds = []

    # 1. Ben Lomond Peak SNOTEL (#332, 7,690 ft)
    ben_ok = False
    ben_swe, ben_med, ben_pct, ben_depth = 0.0, 0.0, 0.0, 0.0
    ben_history = []
    try:
        ben_rows = fetch_nrcs_station("332:UT:SNTL", "WTEQ::value,WTEQ::median_1991,SNWD::value")
        if ben_rows:
            last = ben_rows[-1]
            swe_val = safe_float(last.get("Snow Water Equivalent (in) Start of Day Values"))
            med_val = safe_float(last.get("Snow Water Equivalent (in) Median (1991-2020)"), 0.0)
            depth_val = safe_float(last.get("Snow Depth (in) Start of Day Values"), 0.0)
            for r in ben_rows[-365:]:
                v = safe_float(r.get("Snow Water Equivalent (in) Start of Day Values"))
                if v is not None:
                    ben_history.append({"date": r["Date"], "value": v})
            if swe_val is not None and ben_history:
                ben_swe, ben_med, ben_depth = swe_val, med_val, depth_val
                ben_pct = (ben_swe / ben_med * 100) if ben_med else 0.0
                ben_ok = True
    except Exception as exc:
        print(f"  Warning: Ben Lomond SNOTEL fetch failed ({exc}); carrying forward prior data.", flush=True)
    if not ben_ok:
        degraded_feeds.append("nrcs_ben_lomond")

    # 2. Monte Cristo SNOTEL (#634, 8,930 ft)
    mc_ok = False
    mc_swe, mc_med, mc_pct, mc_depth = 0.0, 0.0, 0.0, 0.0
    mc_history = []
    try:
        mc_rows = fetch_nrcs_station("634:UT:SNTL", "WTEQ::value,WTEQ::median_1991,SNWD::value")
        if mc_rows:
            last = mc_rows[-1]
            swe_val = safe_float(last.get("Snow Water Equivalent (in) Start of Day Values"))
            med_val = safe_float(last.get("Snow Water Equivalent (in) Median (1991-2020)"), 0.0)
            depth_val = safe_float(last.get("Snow Depth (in) Start of Day Values"), 0.0)
            for r in mc_rows[-365:]:
                v = safe_float(r.get("Snow Water Equivalent (in) Start of Day Values"))
                if v is not None:
                    mc_history.append({"date": r["Date"], "value": v})
            if swe_val is not None and mc_history:
                mc_swe, mc_med, mc_depth = swe_val, med_val, depth_val
                mc_pct = (mc_swe / mc_med * 100) if mc_med else 0.0
                mc_ok = True
    except Exception as exc:
        print(f"  Warning: Monte Cristo SNOTEL fetch failed ({exc}); carrying forward prior data.", flush=True)
    if not mc_ok:
        degraded_feeds.append("nrcs_monte_cristo")

    # 3. Pineview Reservoir Storage (USBR / NRCS 10139000:UT:BOR)
    pv_ok = False
    pv_storage_af, pv_pct_cap = 0.0, 0.0
    pv_history = []
    try:
        pv_rows = fetch_nrcs_station("10139000:UT:BOR", "RESC::value")
        if pv_rows:
            val_col = next((k for k in pv_rows[0].keys() if k != "Date"), None)
            if val_col:
                for r in pv_rows[-365:]:
                    v = safe_float(r.get(val_col))
                    if v is not None:
                        pv_history.append({"date": r["Date"], "value": round(v, 0)})
            if pv_history:
                pv_storage_af = pv_history[-1]["value"]
                pv_pct_cap = (pv_storage_af / PINEVIEW_CAPACITY_AF) * 100
                pv_ok = True
    except Exception as exc:
        print(f"  Warning: Pineview BOR/NRCS storage fetch failed ({exc}); carrying forward prior data.", flush=True)
    if not pv_ok:
        degraded_feeds.append("usbr_pineview")

    # 4. South Fork Ogden River near Huntsville (USGS 10137500)
    sf_ok = False
    sf_ogden_cfs = 0.0
    sf_history = []
    try:
        usgs_map = fetch_usgs_daily("10137500")
        sf_pts = usgs_map.get("10137500:00060", [])
        if sf_pts:
            _, sf_ogden_cfs = sf_pts[-1]
            sf_history = [
                {"date": d, "value": round(v, 1)}
                for d, v in sf_pts[-365:]
                if v >= 0
            ]
            sf_ok = True
    except Exception as exc:
        print(f"  Warning: USGS SF Ogden River fetch failed ({exc}); carrying forward prior data.", flush=True)
    if not sf_ok:
        degraded_feeds.append("usgs_sf_ogden")

    if not any((ben_ok, mc_ok, pv_ok, sf_ok)):
        raise RuntimeError("All 4 snowpack/water feeds failed; aborting without overwriting ovn-water.json.")

    pv_card = (
        {
            "label": "Pineview Storage",
            "value": f"{int(pv_storage_af):,} AF",
            "delta": f"{pv_pct_cap:.1f}% of capacity",
            "trend": "up" if pv_pct_cap >= 65 else ("down" if pv_pct_cap < 40 else "flat"),
            "note": "USBR / NRCS Station 10139000",
        }
        if pv_ok
        else (
            get_prev_card(prev_water, index=0, label_contains="pineview")
            or {
                "label": "Pineview Storage",
                "value": ed_water.get("pineview_af") or "—",
                "delta": "110,150 AF full",
                "trend": "flat",
                "note": "USBR / NRCS Station 10139000",
            }
        )
    )

    ben_card = (
        {
            "label": "Ben Lomond SWE",
            "value": f'{ben_swe:.1f}"',
            "delta": f"{ben_pct:.0f}% of 1991-2020 med" if ben_med else "7,690 ft SNOTEL",
            "trend": "up" if ben_pct >= 100 else ("down" if ben_med and ben_pct < 80 else "flat"),
            "note": f'Snow depth: {int(ben_depth)}"' if ben_depth else "NRCS SNOTEL #332",
        }
        if ben_ok
        else (
            get_prev_card(prev_water, index=1, label_contains="ben lomond")
            or {
                "label": "Ben Lomond SWE",
                "value": "—",
                "delta": "7,690 ft SNOTEL",
                "trend": "flat",
                "note": "NRCS SNOTEL #332",
            }
        )
    )

    mc_card = (
        {
            "label": "Monte Cristo SWE",
            "value": f'{mc_swe:.1f}"',
            "delta": f"{mc_pct:.0f}% of 1991-2020 med" if mc_med else "8,930 ft SNOTEL",
            "trend": "up" if mc_pct >= 100 else ("down" if mc_med and mc_pct < 80 else "flat"),
            "note": f'Snow depth: {int(mc_depth)}"' if mc_depth else "NRCS SNOTEL #634",
        }
        if mc_ok
        else (
            get_prev_card(prev_water, index=2, label_contains="monte cristo")
            or {
                "label": "Monte Cristo SWE",
                "value": "—",
                "delta": "8,930 ft SNOTEL",
                "trend": "flat",
                "note": "NRCS SNOTEL #634",
            }
        )
    )

    sf_card = (
        {
            "label": "S. Fork Ogden River",
            "value": f"{sf_ogden_cfs:.1f} cfs",
            "delta": "Near Huntsville",
            "trend": "flat",
            "note": "USGS Gauge 10137500",
        }
        if sf_ok
        else (
            get_prev_card(prev_water, index=3, label_contains="ogden river")
            or {
                "label": "S. Fork Ogden River",
                "value": "—",
                "delta": "Near Huntsville",
                "trend": "flat",
                "note": "USGS Gauge 10137500",
            }
        )
    )

    if ben_ok and mc_ok and pv_ok and sf_ok:
        default_water_paragraphs = [
            (
                f"Ben Lomond Peak SNOTEL (7,690 ft) currently holds {ben_swe:.1f} inches of snow water "
                f"equivalent ({ben_pct:.0f}% of the 1991–2020 median), while Monte Cristo SNOTEL (8,930 ft) "
                f"stands at {mc_swe:.1f} inches ({mc_pct:.0f}% of median)—key benchmarks tracked by the "
                f"Utah Division of Water Resources for Weber Basin runoff forecasts."
            ),
            (
                f"Pineview Reservoir holds {int(pv_storage_af):,} acre-feet ({pv_pct_cap:.1f}% of its "
                f"110,150 AF conservation pool), fed in part by South Fork Ogden River inflows near "
                f"Huntsville ({sf_ogden_cfs:.1f} cfs). Under Utah Division of Water Rights Ogden River "
                f"Distribution System accounting, natural flow and storage releases are apportioned "
                f"between Ogden River Water Users, Huntsville irrigation companies, and Weber Basin M&I contracts."
            ),
        ]
    else:
        default_water_paragraphs = prev_water.get(
            "paragraphs",
            [
                (
                    "Ben Lomond Peak SNOTEL (7,690 ft) and Monte Cristo SNOTEL (8,930 ft) track mountain "
                    "snow water equivalent across the upper Ogden River watershed for Weber Basin runoff forecasts."
                ),
                (
                    "Pineview Reservoir (110,150 AF conservation pool) and South Fork Ogden River streamflows "
                    "near Huntsville are monitored alongside Utah Division of Water Rights distribution accounting."
                ),
            ],
        )

    tab_water = {
        "banner": (
            f"Current Readings — Daily observations from NRCS SNOTEL, USBR Pineview & USGS Gauges "
            f"(Updated {now_str} • Refreshes daily)"
        ),
        "sources": [
            {"label": "NRCS SNOTEL (#332 & #634)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332"},
            {"label": "USBR / Utah Div. of Water Resources", "url": "https://water.utah.gov/reservoirlevels/"},
            {"label": "USGS / Utah Div. of Water Rights", "url": "https://waterrights.utah.gov/"},
        ],
        "cards": [pv_card, ben_card, mc_card, sf_card],
        "headline": ed_water.get("headline") or (
            "Ogden Valley Snowpack, Pineview Reservoir & Watershed Accounting"
        ),
        "paragraphs": ed_water.get("paragraphs") or default_water_paragraphs,
        "takeaway": (ed_water.get("takeaway") or "").strip(),
        "highlights": [
            {"label": "Pineview Full Pool Capacity", "value": "110,150 AF"},
            (
                {"label": "Current Pineview Storage", "value": f"{int(pv_storage_af):,} AF ({pv_pct_cap:.1f}%)"}
                if pv_ok
                else (get_prev_highlight(prev_water, "current pineview") or {"label": "Current Pineview Storage", "value": "—"})
            ),
            (
                {"label": "Ben Lomond Peak SWE", "value": f'{ben_swe:.1f}" ({ben_pct:.0f}% med)'}
                if ben_ok
                else (get_prev_highlight(prev_water, "ben lomond") or {"label": "Ben Lomond Peak SWE", "value": "—"})
            ),
            (
                {"label": "Monte Cristo SWE", "value": f'{mc_swe:.1f}" ({mc_pct:.0f}% med)'}
                if mc_ok
                else (get_prev_highlight(prev_water, "monte cristo") or {"label": "Monte Cristo SWE", "value": "—"})
            ),
            {"label": "Div. Water Resources Outlook", "value": ed_water.get("dwre_outlook") or "Weber Basin Supply Report"},
            {"label": "Div. Water Rights Accounting", "value": ed_water.get("dwri_accounting") or "Ogden River Distribution System"},
        ],
    }

    if ben_ok:
        tab_water["chart"] = {
            "title": "Ben Lomond Peak Snow Water Equivalent (12-Mo Daily, Inches)",
            "series": ben_history,
            "color": "#3b5fc0",
            "format": "in",
            "source": {"label": "NRCS SNOTEL (Ben Lomond Peak #332)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332"},
        }
    elif get_prev_chart(prev_water, "chart"):
        tab_water["chart"] = get_prev_chart(prev_water, "chart")

    if mc_ok:
        tab_water["chart2"] = {
            "title": "Monte Cristo Snow Water Equivalent (12-Mo Daily, Inches)",
            "series": mc_history,
            "color": "#2e7d32",
            "format": "in",
            "source": {"label": "NRCS SNOTEL (Monte Cristo #634)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=634"},
        }
    elif get_prev_chart(prev_water, "chart2"):
        tab_water["chart2"] = get_prev_chart(prev_water, "chart2")

    if pv_ok:
        tab_water["chart3"] = {
            "title": "Pineview Reservoir Storage (12-Mo Daily, Acre-Feet)",
            "series": pv_history,
            "color": "#6d3ea8",
            "format": "af",
            "source": {"label": "USBR / NRCS (Pineview Reservoir 10139000)", "url": "https://water.utah.gov/reservoirlevels/"},
        }
    elif get_prev_chart(prev_water, "chart3"):
        tab_water["chart3"] = get_prev_chart(prev_water, "chart3")

    if sf_ok and len(sf_history) >= 2:
        tab_water["chart4"] = {
            "title": "South Fork Ogden River Daily Flow (12-Mo Daily, cfs)",
            "series": sf_history,
            "color": "#0d9488",
            "format": "cfs",
            "source": {"label": "USGS Water Data (South Fork Ogden River #10137500)", "url": "https://waterdata.usgs.gov/monitoring-location/USGS-10137500/"},
        }
    elif get_prev_chart(prev_water, "chart4"):
        tab_water["chart4"] = get_prev_chart(prev_water, "chart4")

    prev_meta = prev_data.get("_meta", {})
    last_full_success_utc = (
        now_utc.isoformat()
        if not degraded_feeds
        else prev_meta.get("last_full_success_utc", "")
    )

    payload = {
        "updated": now_str,
        "_meta": {
            "last_run_utc": now_utc.isoformat(),
            "last_full_success_utc": last_full_success_utc,
            "degraded_feeds": degraded_feeds,
        },
        "tab": tab_water,
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    if degraded_feeds:
        print(
            f"Updated {OUTPUT_FILE} with carried-forward fallback data for: {', '.join(degraded_feeds)}.",
            flush=True,
        )
    else:
        print(f"Updated {OUTPUT_FILE} cleanly across all 4 watershed gauges.", flush=True)


if __name__ == "__main__":
    main()
