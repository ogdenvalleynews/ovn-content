import csv
import io
import json
import os
import time
import urllib.request
from datetime import datetime, timedelta, timezone

try:
    from zoneinfo import ZoneInfo
except ImportError:
    ZoneInfo = None

OUTPUT_FILE = "ovn-water.json"
EDITORIAL_OVERRIDE_FILE = "ovn-economy-editorial.json"

NRCS_DAILY_CSV_URL = (
    "https://wcc.sc.egov.usda.gov/reportGenerator/view_csv/"
    "customSingleStationReport/daily/{triplet}/-370,0/{elements}"
)
NRCS_HOURLY_CSV_URL = (
    "https://wcc.sc.egov.usda.gov/reportGenerator/view_csv/"
    "customSingleStationReport/hourly/{triplet}/-24,0/{elements}"
)
USGS_DV_JSON_URL = (
    "https://waterservices.usgs.gov/nwis/dv/?format=json"
    "&sites={sites}&period=P370D&siteStatus=all"
)
USGS_IV_JSON_URL = (
    "https://waterservices.usgs.gov/nwis/iv/?format=json"
    "&sites={sites}&parameterCd=00060&period=PT6H&siteStatus=all"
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


def now_mountain(now_utc):
    if ZoneInfo is not None:
        try:
            return now_utc.astimezone(ZoneInfo("America/Denver"))
        except Exception:
            pass
    return now_utc.astimezone(timezone(timedelta(hours=-7)))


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


def _parse_nrcs_csv(url, timeout=40, retries=2):
    with urlopen_with_retry(url, timeout=timeout, retries=retries) as resp:
        raw_lines = resp.read().decode("utf-8", errors="replace").splitlines()

    data_lines = [ln for ln in raw_lines if ln.strip() and not ln.lstrip().startswith("#")]
    if len(data_lines) < 2:
        return []

    reader = csv.DictReader(io.StringIO("\n".join(data_lines)))
    return [r for r in reader if r.get("Date")]


def fetch_nrcs_station(triplet, elements):
    return _parse_nrcs_csv(NRCS_DAILY_CSV_URL.format(triplet=triplet, elements=elements))


def fetch_nrcs_hourly(triplet, elements="WTEQ::value,SNWD::value"):
    return _parse_nrcs_csv(
        NRCS_HOURLY_CSV_URL.format(triplet=triplet, elements=elements),
        timeout=30,
        retries=2,
    )


def _find_col(row, includes, excludes=()):
    for col in row.keys():
        low = col.lower()
        if all(inc in low for inc in includes) and not any(exc in low for exc in excludes):
            return col
    return None


def latest_hourly_snotel(rows):
    """Return (swe, depth, timestamp_str) from the latest valid hourly SNOTEL row."""
    if not rows:
        return None, None, None
    swe_col = _find_col(rows[0], ("snow water equivalent",), ("median",))
    depth_col = _find_col(rows[0], ("snow depth",), ("median",))
    swe_val, depth_val, obs_ts = None, None, None

    for r in reversed(rows):
        if swe_val is None and swe_col:
            v = safe_float(r.get(swe_col))
            if v is not None and v >= 0:
                swe_val = v
                obs_ts = r.get("Date")
        if depth_val is None and depth_col:
            v = safe_float(r.get(depth_col))
            if v is not None and v >= 0:
                depth_val = v
                if obs_ts is None:
                    obs_ts = r.get("Date")
        if swe_val is not None and depth_val is not None:
            break

    return swe_val, depth_val, obs_ts


def _parse_usgs_series(payload):
    series_map = {}
    for ts in payload.get("value", {}).get("timeSeries", []):
        site_code = ts["sourceInfo"]["siteCode"][0]["value"]
        param_code = ts["variable"]["variableCode"][0]["value"]
        pts = []
        for v in ts.get("values", [{}])[0].get("value", []):
            val_str = v.get("value")
            if val_str and val_str not in ("-999999", ""):
                try:
                    val = float(val_str)
                    if val >= 0:
                        pts.append((v["dateTime"], val))
                except ValueError:
                    continue
        if pts:
            series_map[f"{site_code}:{param_code}"] = pts
    return series_map


def fetch_usgs_daily(sites):
    url = USGS_DV_JSON_URL.format(sites=sites)
    with urlopen_with_retry(url, timeout=40, retries=2) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    raw_map = _parse_usgs_series(payload)
    return {k: [(dt[:10], v) for dt, v in pts] for k, pts in raw_map.items()}


def fetch_usgs_instantaneous(sites):
    url = USGS_IV_JSON_URL.format(sites=sites)
    with urlopen_with_retry(url, timeout=30, retries=2) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    return _parse_usgs_series(payload)


def main():
    now_utc = datetime.now(timezone.utc)
    local_now = now_mountain(now_utc)
    obs_time_str = local_now.strftime("%b %d, %Y %I:%M %p").replace(" 0", " ")

    prev_data = load_json_if_exists(OUTPUT_FILE)
    prev_water = prev_data.get("tab", {})

    ed = load_json_if_exists(EDITORIAL_OVERRIDE_FILE)
    ed_water = ed.get("water", {})
    degraded_feeds = []

    # -------------------------------------------------------------------------
    # 1. Ben Lomond Peak SNOTEL (#332, 7,690 ft) — hourly card + daily chart
    # -------------------------------------------------------------------------
    ben_ok = False
    ben_hourly_ok = False
    ben_swe, ben_med, ben_pct, ben_depth = 0.0, 0.0, 0.0, 0.0
    ben_history = []
    try:
        ben_rows = fetch_nrcs_station("332:UT:SNTL", "WTEQ::value,WTEQ::median_1991,SNWD::value")
        if ben_rows:
            swe_col = _find_col(ben_rows[0], ("snow water equivalent",), ("median",))
            med_col = _find_col(ben_rows[0], ("snow water equivalent", "median"))
            depth_col = _find_col(ben_rows[0], ("snow depth",), ("median",))
            last = ben_rows[-1]
            swe_val = safe_float(last.get(swe_col)) if swe_col else None
            med_val = safe_float(last.get(med_col), 0.0) if med_col else 0.0
            depth_val = safe_float(last.get(depth_col), 0.0) if depth_col else 0.0
            for r in ben_rows[-365:]:
                v = safe_float(r.get(swe_col)) if swe_col else None
                if v is not None:
                    ben_history.append({"date": r["Date"], "value": v})
            if swe_val is not None and ben_history:
                ben_swe, ben_med, ben_depth = swe_val, med_val, depth_val
                ben_ok = True
    except Exception as exc:
        print(f"  Warning: Ben Lomond daily SNOTEL fetch failed ({exc}); carrying forward prior data.", flush=True)

    try:
        hr_swe, hr_depth, _ = latest_hourly_snotel(fetch_nrcs_hourly("332:UT:SNTL"))
        if hr_swe is not None:
            ben_swe = hr_swe
            if hr_depth is not None:
                ben_depth = hr_depth
            ben_hourly_ok = True
            ben_ok = True
    except Exception as exc:
        print(f"  Note: Ben Lomond hourly SNOTEL unavailable ({exc}); using daily value.", flush=True)

    if ben_ok:
        ben_pct = (ben_swe / ben_med * 100) if ben_med else 0.0
    else:
        degraded_feeds.append("nrcs_ben_lomond")

    # -------------------------------------------------------------------------
    # 2. Monte Cristo SNOTEL (#634, 8,930 ft) — hourly card + daily chart
    # -------------------------------------------------------------------------
    mc_ok = False
    mc_hourly_ok = False
    mc_swe, mc_med, mc_pct, mc_depth = 0.0, 0.0, 0.0, 0.0
    mc_history = []
    try:
        mc_rows = fetch_nrcs_station("634:UT:SNTL", "WTEQ::value,WTEQ::median_1991,SNWD::value")
        if mc_rows:
            swe_col = _find_col(mc_rows[0], ("snow water equivalent",), ("median",))
            med_col = _find_col(mc_rows[0], ("snow water equivalent", "median"))
            depth_col = _find_col(mc_rows[0], ("snow depth",), ("median",))
            last = mc_rows[-1]
            swe_val = safe_float(last.get(swe_col)) if swe_col else None
            med_val = safe_float(last.get(med_col), 0.0) if med_col else 0.0
            depth_val = safe_float(last.get(depth_col), 0.0) if depth_col else 0.0
            for r in mc_rows[-365:]:
                v = safe_float(r.get(swe_col)) if swe_col else None
                if v is not None:
                    mc_history.append({"date": r["Date"], "value": v})
            if swe_val is not None and mc_history:
                mc_swe, mc_med, mc_depth = swe_val, med_val, depth_val
                mc_ok = True
    except Exception as exc:
        print(f"  Warning: Monte Cristo daily SNOTEL fetch failed ({exc}); carrying forward prior data.", flush=True)

    try:
        hr_swe, hr_depth, _ = latest_hourly_snotel(fetch_nrcs_hourly("634:UT:SNTL"))
        if hr_swe is not None:
            mc_swe = hr_swe
            if hr_depth is not None:
                mc_depth = hr_depth
            mc_hourly_ok = True
            mc_ok = True
    except Exception as exc:
        print(f"  Note: Monte Cristo hourly SNOTEL unavailable ({exc}); using daily value.", flush=True)

    if mc_ok:
        mc_pct = (mc_swe / mc_med * 100) if mc_med else 0.0
    else:
        degraded_feeds.append("nrcs_monte_cristo")

    # -------------------------------------------------------------------------
    # 3. Pineview Reservoir Storage (USBR / NRCS 10139000:UT:BOR) — daily only
    # -------------------------------------------------------------------------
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

    # -------------------------------------------------------------------------
    # 4. South Fork Ogden River near Huntsville (USGS 10137500) — live iv + daily chart
    # -------------------------------------------------------------------------
    sf_ok = False
    sf_live_ok = False
    sf_ogden_cfs = 0.0
    sf_history = []
    try:
        usgs_map = fetch_usgs_daily("10137500")
        sf_pts = usgs_map.get("10137500:00060", [])
        if sf_pts:
            _, sf_ogden_cfs = sf_pts[-1]
            sf_history = [{"date": d, "value": round(v, 1)} for d, v in sf_pts[-365:]]
            sf_ok = True
    except Exception as exc:
        print(f"  Warning: USGS daily SF Ogden River fetch failed ({exc}); carrying forward prior data.", flush=True)

    try:
        iv_map = fetch_usgs_instantaneous("10137500")
        iv_pts = iv_map.get("10137500:00060", [])
        if iv_pts:
            _, sf_ogden_cfs = iv_pts[-1]
            sf_live_ok = True
            sf_ok = True
    except Exception as exc:
        print(f"  Note: USGS instantaneous SF Ogden River unavailable ({exc}); using daily mean.", flush=True)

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
            "note": "USBR / NRCS Station 10139000 (daily)",
        }
        if pv_ok
        else (
            get_prev_card(prev_water, index=0, label_contains="pineview")
            or {
                "label": "Pineview Storage",
                "value": ed_water.get("pineview_af") or "—",
                "delta": "110,150 AF full",
                "trend": "flat",
                "note": "USBR / NRCS Station 10139000 (daily)",
            }
        )
    )

    ben_card = (
        {
            "label": "Ben Lomond SWE",
            "value": f'{ben_swe:.1f}"',
            "delta": f"{ben_pct:.0f}% of 1991-2020 med" if ben_med else "7,690 ft SNOTEL",
            "trend": "up" if ben_pct >= 100 else ("down" if ben_med and ben_pct < 80 else "flat"),
            "note": (
                f'Snow depth: {int(round(ben_depth))}"' + (" • Hourly" if ben_hourly_ok else "")
                if ben_depth
                else ("NRCS SNOTEL #332 • Hourly" if ben_hourly_ok else "NRCS SNOTEL #332")
            ),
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
            "note": (
                f'Snow depth: {int(round(mc_depth))}"' + (" • Hourly" if mc_hourly_ok else "")
                if mc_depth
                else ("NRCS SNOTEL #634 • Hourly" if mc_hourly_ok else "NRCS SNOTEL #634")
            ),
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
            "delta": "Near Huntsville (Live)" if sf_live_ok else "Near Huntsville",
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
            f"Current Readings — Hourly NRCS SNOTEL & USGS river gauges; daily USBR Pineview storage "
            f"(Observed {obs_time_str} • Refreshes hourly)"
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

    if ben_history:
        tab_water["chart"] = {
            "title": "Ben Lomond Peak Snow Water Equivalent (12-Mo Daily, Inches)",
            "series": ben_history,
            "color": "#3b5fc0",
            "format": "in",
            "source": {"label": "NRCS SNOTEL (Ben Lomond Peak #332)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332"},
        }
    elif get_prev_chart(prev_water, "chart"):
        tab_water["chart"] = get_prev_chart(prev_water, "chart")

    if mc_history:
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

    if len(sf_history) >= 2:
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
        "updated": obs_time_str,
        "_meta": {
            "last_run_utc": now_utc.isoformat(),
            "last_full_success_utc": last_full_success_utc,
            "degraded_feeds": degraded_feeds,
            "hourly_sources": {
                "ben_lomond": ben_hourly_ok,
                "monte_cristo": mc_hourly_ok,
                "sf_ogden": sf_live_ok,
            },
        },
        "tab": tab_water,
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    if degraded_feeds:
        print(
            f"Updated {OUTPUT_FILE} ({obs_time_str}) with carried-forward fallback data for: {', '.join(degraded_feeds)}.",
            flush=True,
        )
    else:
        print(
            f"Updated {OUTPUT_FILE} cleanly ({obs_time_str}; hourly SNOTEL={ben_hourly_ok}/{mc_hourly_ok}, live USGS={sf_live_ok}).",
            flush=True,
        )


if __name__ == "__main__":
    main()
