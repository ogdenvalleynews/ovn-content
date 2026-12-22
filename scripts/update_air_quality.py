import csv
import io
import json
import math
import os
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

OUTPUT_FILE = "ovn-air-quality.json"
EDITORIAL_OVERRIDE_FILE = "ovn-economy-editorial.json"
DEQ_CSV_URL = "https://air.utah.gov/csvFeed.php?id=hv"
DEQ_XML_URL = "https://air.utah.gov/xmlFeed.php?id=hv"
AIRNOW_FORECAST_URL = (
    "https://www.airnowapi.org/aq/forecast/zipCode/"
    "?format=application/json&zipCode=84310&date={date_str}&distance=25&API_KEY={api_key}"
)

# Suppress transient outage failures until last good data exceeds this age
STALE_ALERT_HOURS = 8.0
# Look back up to 6 hours within the current feed when one analyzer is calibrating
SENSOR_LOOKBACK_HOURS = 6.0

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/plain,text/csv,application/xml,application/json,*/*",
}

# Official EPA / Utah DEQ AQI Breakpoints
PM25_BREAKPOINTS = [
    (0.0, 9.0, 0, 50),
    (9.1, 35.4, 51, 100),
    (35.5, 55.4, 101, 150),
    (55.5, 125.4, 151, 200),
    (125.5, 225.4, 201, 300),
    (225.5, 325.4, 301, 400),
    (325.5, 500.4, 401, 500),
]

OZONE_8HR_BREAKPOINTS = [
    (0.000, 0.054, 0, 50),
    (0.055, 0.070, 51, 100),
    (0.071, 0.085, 101, 150),
    (0.086, 0.105, 151, 200),
    (0.106, 0.200, 201, 300),
]


def urlopen_with_retry(url, timeout=30, retries=3):
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            return urllib.request.urlopen(req, timeout=timeout)
        except Exception as exc:
            last_err = exc
            safe_url = url.split("API_KEY=")[0] + ("API_KEY=***" if "API_KEY=" in url else "")
            print(f"  Attempt {attempt} failed for {safe_url}: {exc}", flush=True)
            if attempt < retries:
                time.sleep(attempt * 4)
    raise last_err


def load_json_if_exists(path):
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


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


def get_prev_chart_matching(prev_tab, keyword):
    for key in ("chart", "chart2", "chart3", "chart4"):
        ch = (prev_tab or {}).get(key)
        if isinstance(ch, dict) and ch.get("series"):
            if keyword.lower() in str(ch.get("title", "")).lower():
                return ch
    return None


def handle_outage_with_threshold(prev_data, now_utc, reason):
    """Exit cleanly on transient DEQ blips; raise loudly once data exceeds STALE_ALERT_HOURS."""
    event_name = os.environ.get("GITHUB_EVENT_NAME", "").strip()
    if event_name == "workflow_dispatch":
        raise RuntimeError(reason)

    last_ok_str = (prev_data.get("_meta") or {}).get("last_success_utc", "")
    if last_ok_str:
        try:
            last_ok = datetime.fromisoformat(last_ok_str.replace("Z", "+00:00"))
            age_hours = (now_utc - last_ok).total_seconds() / 3600.0
            if age_hours < STALE_ALERT_HOURS:
                print(
                    f"Transient Utah DEQ outage ({reason}). Keeping prior {OUTPUT_FILE} "
                    f"({age_hours:.1f}h old; alert threshold is {STALE_ALERT_HOURS:.0f}h).",
                    flush=True,
                )
                return True
            raise RuntimeError(
                f"{reason} — last successful air quality update is {age_hours:.1f}h old "
                f"(exceeds {STALE_ALERT_HOURS:.0f}h threshold)."
            )
        except ValueError:
            pass

    raise RuntimeError(reason)


def safe_float(val):
    if val is None:
        return None
    s = str(val).strip()
    if s in ("", "NA", "N/A", "null", "None", "-999", "-9999"):
        return None
    try:
        v = float(s)
        return v if math.isfinite(v) and v >= 0 else None
    except ValueError:
        return None


def parse_deq_timestamp(raw_str):
    """Parse Utah DEQ timestamps (handles DD/MM/YYYY, MM/DD/YYYY, and ISO formats)."""
    s = (raw_str or "").strip()
    if not s:
        return None

    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            pass

    now = datetime.now()
    candidates = []
    for fmt in ("%d/%m/%Y %H:%M:%S", "%m/%d/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%m/%d/%Y %H:%M"):
        try:
            candidates.append(datetime.strptime(s, fmt))
        except ValueError:
            continue

    if candidates:
        return min(candidates, key=lambda d: abs((now - d).total_seconds()))
    return None


def calc_sub_aqi(conc, breakpoints, decimals):
    if conc is None:
        return None
    factor = 10 ** decimals
    c = math.floor(conc * factor) / factor
    for c_lo, c_hi, i_lo, i_hi in breakpoints:
        if c_lo <= c <= c_hi:
            return int(round(((i_hi - i_lo) / (c_hi - c_lo)) * (c - c_lo) + i_lo))
    if c > breakpoints[-1][1]:
        return 500
    return 0


def aqi_category(aqi):
    if aqi is None:
        return "Unavailable", "flat", "No recent reading"
    if aqi <= 50:
        return "Good", "aqi-good", "Air quality is satisfactory"
    if aqi <= 100:
        return "Moderate", "aqi-moderate", "Acceptable; sensitive individuals watch symptoms"
    if aqi <= 150:
        return "Sensitive Groups", "aqi-usg", "Unhealthy for sensitive groups"
    if aqi <= 200:
        return "Unhealthy", "aqi-unhealthy", "Everyone may begin to experience health effects"
    if aqi <= 300:
        return "Very Unhealthy", "aqi-very-unhealthy", "Health alert: elevated risk for everyone"
    return "Hazardous", "aqi-hazardous", "Health warning of emergency conditions"


def fetch_deq_csv():
    with urlopen_with_retry(DEQ_CSV_URL) as resp:
        text = resp.read().decode("utf-8", errors="replace").strip()

    lines = [ln for ln in text.splitlines() if ln.strip()]
    if len(lines) < 2:
        return []

    delimiter = "\t" if "\t" in lines[0] else ","
    reader = csv.DictReader(io.StringIO("\n".join(lines)), delimiter=delimiter)
    rows = []
    for raw in reader:
        norm = {(k or "").strip().lower(): (v or "").strip() for k, v in raw.items()}
        dt = parse_deq_timestamp(norm.get("dtstamp") or norm.get("date") or norm.get("datetime"))
        if not dt:
            continue
        rows.append({
            "dt": dt,
            "pm25": safe_float(norm.get("pm25")),
            "pm25_24hr": safe_float(norm.get("pm25_24hr_avg")),
            "ozone": safe_float(norm.get("ozone")),
            "ozone_8hr": safe_float(norm.get("ozone_8hr_avg")),
            "nox": safe_float(norm.get("nox")),
            "pm10": safe_float(norm.get("pm10")),
        })
    return rows


def fetch_deq_xml():
    with urlopen_with_retry(DEQ_XML_URL) as resp:
        xml_bytes = resp.read()

    root = ET.fromstring(xml_bytes)
    rows = []
    for node in root.iter():
        if node.tag.lower().endswith("data"):
            child_map = {c.tag.lower().split("}")[-1]: (c.text or "").strip() for c in node}
            dt = parse_deq_timestamp(child_map.get("dtstamp"))
            if not dt:
                continue
            rows.append({
                "dt": dt,
                "pm25": safe_float(child_map.get("pm25")),
                "pm25_24hr": safe_float(child_map.get("pm25_24hr_avg")),
                "ozone": safe_float(child_map.get("ozone")),
                "ozone_8hr": safe_float(child_map.get("ozone_8hr_avg")),
                "nox": safe_float(child_map.get("nox")),
                "pm10": safe_float(child_map.get("pm10")),
            })
    return rows


def fetch_airnow_forecast(now_utc):
    """Fetch official EPA AirNow / Utah DEQ multi-day AQI forecast & burn/health discussion."""
    api_key = os.environ.get("AIRNOW_API_KEY", "").strip()
    if not api_key:
        return None

    # Use Mountain Time date (UTC-7 standard / UTC-6 daylight)
    local_date = (now_utc - timedelta(hours=7)).strftime("%Y-%m-%d")
    url = AIRNOW_FORECAST_URL.format(date_str=local_date, api_key=api_key)
    with urlopen_with_retry(url, timeout=25, retries=2) as resp:
        rows = json.loads(resp.read().decode("utf-8"))

    if not isinstance(rows, list) or not rows:
        return None

    by_date = {}
    discussion = ""
    action_day = False
    reporting_area = ""

    for r in rows:
        d_key = (r.get("DateForecast") or "").strip()
        if not d_key:
            continue
        if not discussion and r.get("Discussion"):
            discussion = str(r["Discussion"]).strip()
        if not reporting_area and r.get("ReportingArea"):
            reporting_area = str(r["ReportingArea"]).strip()
        if r.get("ActionDay") is True:
            action_day = True

        aqi_val = safe_float(r.get("AQI"))
        aqi_int = int(round(aqi_val)) if aqi_val is not None else None
        cat_name = ((r.get("Category") or {}).get("Name") or "").strip()
        param = (r.get("ParameterName") or "").strip()

        existing = by_date.get(d_key)
        if not existing or (aqi_int is not None and (existing["aqi"] is None or aqi_int > existing["aqi"])):
            by_date[d_key] = {
                "date": d_key,
                "aqi": aqi_int,
                "category": cat_name,
                "primary": param,
                "action_day": bool(r.get("ActionDay")),
            }

    days = [by_date[k] for k in sorted(by_date.keys())][:3]
    if not days:
        return None

    return {
        "source": "EPA AirNow / Utah DEQ",
        "reporting_area": reporting_area or "Ogden / Weber County",
        "action_day": action_day,
        "discussion": discussion,
        "days": days,
    }


def latest_sensor_row(ordered, fields, ref_dt, max_hours=SENSOR_LOOKBACK_HOURS):
    cutoff = ref_dt - timedelta(hours=max_hours)
    for r in reversed(ordered):
        if r["dt"] < cutoff:
            break
        if any(r.get(f) is not None for f in fields):
            return r
    return None


def main():
    now_utc = datetime.now(timezone.utc)
    prev_data = load_json_if_exists(OUTPUT_FILE)
    prev_tab = prev_data.get("tab", {})
    prev_meta = prev_data.get("_meta", {})

    ed = load_json_if_exists(EDITORIAL_OVERRIDE_FILE)
    ed_air = ed.get("air_quality", {})

    rows = []
    csv_err = None
    try:
        rows = fetch_deq_csv()
        print(f"Fetched {len(rows)} rows from Utah DEQ CSV feed (Harrisville).", flush=True)
    except Exception as exc:
        csv_err = exc
        print(f"  DEQ CSV feed failed ({exc}); trying XML fallback...", flush=True)

    if not rows:
        try:
            rows = fetch_deq_xml()
            print(f"Fetched {len(rows)} rows from Utah DEQ XML feed (Harrisville).", flush=True)
        except Exception as xml_err:
            reason = f"Utah DEQ CSV ({csv_err}) and XML ({xml_err}) feeds failed"
            if handle_outage_with_threshold(prev_data, now_utc, reason):
                return

    if not rows:
        if handle_outage_with_threshold(prev_data, now_utc, "No air quality rows returned from Utah DEQ"):
            return

    by_dt = {r["dt"]: r for r in rows}
    ordered = [by_dt[k] for k in sorted(by_dt.keys())]
    valid_obs = [
        r for r in ordered
        if any(r[k] is not None for k in ("pm25", "pm25_24hr", "ozone", "ozone_8hr", "nox"))
    ]
    if not valid_obs:
        if handle_outage_with_threshold(prev_data, now_utc, "Utah DEQ feed contained no numeric sensor readings"):
            return

    latest_dt = valid_obs[-1]["dt"]
    station_time = latest_dt.strftime("%b %d, %Y %I:%M %p").replace(" 0", " ")
    degraded_sensors = []

    prev_meta_fresh = False
    prev_ok_str = prev_meta.get("last_success_utc", "")
    if prev_ok_str:
        try:
            prev_ok_dt = datetime.fromisoformat(prev_ok_str.replace("Z", "+00:00"))
            prev_meta_fresh = ((now_utc - prev_ok_dt).total_seconds() / 3600.0) < STALE_ALERT_HOURS
        except ValueError:
            prev_meta_fresh = False

    # -------------------------------------------------------------------------
    # PM2.5 (with 6-hr lookback + prior-JSON fallback)
    # -------------------------------------------------------------------------
    pm_row = latest_sensor_row(ordered, ("pm25", "pm25_24hr"), latest_dt)
    pm25_1hr = pm_row["pm25"] if pm_row else None
    pm25_24 = pm_row["pm25_24hr"] if pm_row else None
    if pm_row and pm25_24 is None:
        win_start = pm_row["dt"] - timedelta(hours=24)
        vals = [r["pm25"] for r in ordered if win_start <= r["dt"] <= pm_row["dt"] and r["pm25"] is not None]
        pm25_24 = (sum(vals) / len(vals)) if vals else pm25_1hr

    pm_ok = pm25_24 is not None
    aqi_pm = calc_sub_aqi(pm25_24, PM25_BREAKPOINTS, decimals=1) if pm_ok else (
        prev_meta.get("last_aqi_pm") if prev_meta_fresh else None
    )
    if pm_ok:
        pm_cat, pm_style, _ = aqi_category(aqi_pm)
        pm25_24_str = f"{pm25_24:.1f} µg/m³"
        pm25_1hr_str = f"{pm25_1hr:.1f} µg/m³" if pm25_1hr is not None else "—"
        pm_note = f"1-hr reading: {pm25_1hr_str}"
        if pm_row["dt"] < latest_dt:
            pm_note += f" ({pm_row['dt'].strftime('%I:%M %p').lstrip('0')})"
        pm_card = {
            "label": "PM2.5 (24-Hr Avg)",
            "value": pm25_24_str,
            "delta": pm_cat,
            "trend": pm_style,
            "note": pm_note,
        }
        pm_hl = {"label": "PM2.5 (1-Hr / 24-Hr)", "value": f"{pm25_1hr_str} / {pm25_24_str}"}
    else:
        degraded_sensors.append("pm25")
        pm_card = get_prev_card(prev_tab, index=1, label_contains="pm2.5") or {
            "label": "PM2.5 (24-Hr Avg)",
            "value": "—",
            "delta": "Sensor offline",
            "trend": "flat",
            "note": "Harrisville Station (hv)",
        }
        pm_hl = get_prev_highlight(prev_tab, "pm2.5") or {"label": "PM2.5 (1-Hr / 24-Hr)", "value": "—"}
        pm25_24_str = pm_card.get("value", "—")

    # -------------------------------------------------------------------------
    # OZONE (with 6-hr lookback + prior-JSON fallback)
    # -------------------------------------------------------------------------
    o3_row = latest_sensor_row(ordered, ("ozone", "ozone_8hr"), latest_dt)
    o3_1hr = o3_row["ozone"] if o3_row else None
    o3_8hr = o3_row["ozone_8hr"] if o3_row else None
    if o3_row and o3_8hr is None:
        win_start = o3_row["dt"] - timedelta(hours=8)
        vals = [r["ozone"] for r in ordered if win_start <= r["dt"] <= o3_row["dt"] and r["ozone"] is not None]
        o3_8hr = (sum(vals) / len(vals)) if vals else o3_1hr

    o3_ok = o3_8hr is not None
    aqi_o3 = calc_sub_aqi(o3_8hr, OZONE_8HR_BREAKPOINTS, decimals=3) if o3_ok else (
        prev_meta.get("last_aqi_o3") if prev_meta_fresh else None
    )
    if o3_ok:
        o3_cat, o3_style, _ = aqi_category(aqi_o3)
        o3_8hr_str = f"{o3_8hr * 1000.0:.0f} ppb"
        o3_note = (
            f"1-hr reading: {o3_1hr * 1000.0:.0f} ppb"
            if o3_1hr is not None
            else "EPA 8-hr standard: 70 ppb"
        )
        if o3_row["dt"] < latest_dt:
            o3_note += f" ({o3_row['dt'].strftime('%I:%M %p').lstrip('0')})"
        o3_card = {
            "label": "Ozone (8-Hr Avg)",
            "value": o3_8hr_str,
            "delta": o3_cat,
            "trend": o3_style,
            "note": o3_note,
        }
        o3_hl = {"label": "Ozone (8-Hr Avg)", "value": o3_8hr_str}
    else:
        degraded_sensors.append("ozone")
        o3_card = get_prev_card(prev_tab, index=2, label_contains="ozone") or {
            "label": "Ozone (8-Hr Avg)",
            "value": "—",
            "delta": "Sensor offline",
            "trend": "flat",
            "note": "Harrisville Station (hv)",
        }
        o3_hl = get_prev_highlight(prev_tab, "ozone") or {"label": "Ozone (8-Hr Avg)", "value": "—"}
        o3_8hr_str = o3_card.get("value", "—")

    # -------------------------------------------------------------------------
    # NOx (with 6-hr lookback + prior-JSON fallback)
    # -------------------------------------------------------------------------
    nox_row = latest_sensor_row(ordered, ("nox",), latest_dt)
    if nox_row and nox_row["nox"] is not None:
        nox_str = f"{nox_row['nox']:.3f} ppm"
        nox_note = f"1-hr reading: {nox_str}"
        if nox_row["dt"] < latest_dt:
            nox_note += f" ({nox_row['dt'].strftime('%I:%M %p').lstrip('0')})"
        nox_card = {
            "label": "Nitrogen Oxides (NOx)",
            "value": nox_str,
            "delta": "EPA AQI score not assigned",
            "trend": "flat",
            "note": nox_note,
        }
        nox_hl = {"label": "NOx (1-Hr)", "value": nox_str}
    else:
        degraded_sensors.append("nox")
        nox_card = get_prev_card(prev_tab, index=3, label_contains="nox") or {
            "label": "Nitrogen Oxides (NOx)",
            "value": "—",
            "delta": "EPA AQI score not assigned",
            "trend": "flat",
            "note": "1-hr reading: —",
        }
        nox_hl = get_prev_highlight(prev_tab, "nox") or {"label": "NOx (1-Hr)", "value": "—"}

    # -------------------------------------------------------------------------
    # OVERALL US AQI
    # -------------------------------------------------------------------------
    sub_scores = [(s, name) for s, name in ((aqi_pm, "PM2.5"), (aqi_o3, "Ozone")) if s is not None]
    if sub_scores:
        overall_aqi, primary_pollutant = max(sub_scores, key=lambda x: x[0])
        cat_label, cat_style, cat_advisory = aqi_category(overall_aqi)
        aqi_card = {
            "label": "Weber County US AQI",
            "value": str(overall_aqi),
            "delta": cat_label,
            "trend": cat_style,
            "note": f"Primary: {primary_pollutant} ({station_time})",
        }
        aqi_hl = {"label": "Overall US AQI", "value": f"{overall_aqi} ({cat_label})"}
    else:
        overall_aqi = None
        cat_label, cat_advisory = "Unavailable", "Readings temporarily unavailable"
        aqi_card = get_prev_card(prev_tab, index=0, label_contains="aqi") or {
            "label": "Weber County US AQI",
            "value": "—",
            "delta": "Unavailable",
            "trend": "flat",
            "note": f"Harrisville ({station_time})",
        }
        aqi_hl = get_prev_highlight(prev_tab, "overall us aqi") or {"label": "Overall US AQI", "value": "—"}

    # -------------------------------------------------------------------------
    # 72-HOUR CHARTS (1: US AQI, 2: PM2.5, 3: Ozone, 4: NOx)
    # -------------------------------------------------------------------------
    recent_72 = ordered[-72:]

    aqi_series = []
    for r in recent_72:
        dt_r = r["dt"]
        pm24_r = r["pm25_24hr"]
        if pm24_r is None:
            w_pm = [
                x["pm25"] for x in ordered
                if (dt_r - timedelta(hours=24)) <= x["dt"] <= dt_r and x["pm25"] is not None
            ]
            pm24_r = (sum(w_pm) / len(w_pm)) if w_pm else r["pm25"]

        o3_8_r = r["ozone_8hr"]
        if o3_8_r is None:
            w_o3 = [
                x["ozone"] for x in ordered
                if (dt_r - timedelta(hours=8)) <= x["dt"] <= dt_r and x["ozone"] is not None
            ]
            o3_8_r = (sum(w_o3) / len(w_o3)) if w_o3 else r["ozone"]

        sub_pm = calc_sub_aqi(pm24_r, PM25_BREAKPOINTS, decimals=1)
        sub_o3 = calc_sub_aqi(o3_8_r, OZONE_8HR_BREAKPOINTS, decimals=3)
        vals_r = [v for v in (sub_pm, sub_o3) if v is not None]
        if vals_r:
            aqi_series.append({"date": dt_r.strftime("%Y-%m-%dT%H:%M"), "value": max(vals_r)})

    pm25_series = [
        {"date": r["dt"].strftime("%Y-%m-%dT%H:%M"), "value": round(r["pm25"], 1)}
        for r in recent_72
        if r["pm25"] is not None
    ]
    ozone_series = [
        {"date": r["dt"].strftime("%Y-%m-%dT%H:%M"), "value": round(r["ozone"] * 1000.0, 1)}
        for r in recent_72
        if r["ozone"] is not None
    ]
    nox_series = [
        {"date": r["dt"].strftime("%Y-%m-%dT%H:%M"), "value": round(r["nox"], 3)}
        for r in recent_72
        if r["nox"] is not None
    ]

    # -------------------------------------------------------------------------
    # EPA AIRNOW / UTAH DEQ MULTI-DAY FORECAST & DISCUSSION
    # -------------------------------------------------------------------------
    airnow_forecast = None
    try:
        airnow_forecast = fetch_airnow_forecast(now_utc)
        if airnow_forecast:
            print(
                f"Fetched {len(airnow_forecast['days'])}-day AirNow forecast "
                f"({airnow_forecast['reporting_area']}).",
                flush=True,
            )
    except Exception as exc:
        print(f"  AirNow forecast fetch warning: {exc}", flush=True)

    if not airnow_forecast:
        airnow_forecast = prev_data.get("forecast")

    now_str = now_utc.strftime("%B %d, %Y").replace(" 0", " ")

    if overall_aqi is not None:
        default_headline = f"Weber County Air Quality Rated {cat_label} (AQI {overall_aqi}) at Harrisville Monitor"
        p1 = (
            f"As of {station_time}, the Utah Division of Air Quality's Harrisville monitoring station "
            f"(EPA AIRS 490571003) recorded a 24-hour average fine particulate (PM2.5) concentration of "
            f"{pm25_24_str} and an 8-hour average ozone level of {o3_8hr_str}, placing the regional "
            f"U.S. Air Quality Index at {overall_aqi} ({cat_label}). {cat_advisory}."
        )
    else:
        default_headline = prev_tab.get("headline", "Weber County Air Quality Monitor — Harrisville Station")
        p1 = (
            (prev_tab.get("paragraphs") or [None])[0]
            or "Live PM2.5 and ozone readings from Utah DEQ's Harrisville monitoring station are temporarily delayed."
        )

    default_paragraphs = [
        p1,
        (
            "Utah DEQ does not maintain a permanent regulatory air-monitoring station on the Ogden Valley "
            "floor; Harrisville is Weber County's official compliance monitor just west of Ogden Canyon. "
            "Because Ogden Valley sits roughly 700 feet higher than the Wasatch Front bench, localized "
            "wood-smoke trapping or winter temperature inversions can cause Valley-floor conditions to "
            "differ from Harrisville readings."
        ),
    ]

    ed_headline = (ed_air.get("headline") or "").strip()
    ed_paragraphs = [str(p).strip() for p in (ed_air.get("paragraphs") or []) if str(p).strip()]

    tab_air_quality = {
        "banner": (
            f"Current Readings — Live hourly observations at Utah DEQ's Harrisville Station "
            f"(Observed {station_time} • Refreshes every 2 hours)"
        ),
        "sources": [
            {
                "label": "Utah Division of Air Quality (Harrisville Station)",
                "url": "https://air.utah.gov/currentconditions.php?id=hv",
            },
            {
                "label": "EPA AirNow (ZIP 84310)",
                "url": "https://www.airnow.gov/?zip=84310",
            },
        ],
        "cards": [aqi_card, pm_card, o3_card, nox_card],
        "headline": ed_headline or default_headline,
        "paragraphs": ed_paragraphs or default_paragraphs,
        "takeaway": (ed_air.get("takeaway") or "").strip(),
        "highlights": [
            {"label": "Station Observed", "value": station_time},
            aqi_hl,
            pm_hl,
            o3_hl,
            nox_hl,
            {"label": "Monitoring Station", "value": "Harrisville, UT (490571003)"},
        ],
    }

    if len(aqi_series) >= 2:
        tab_air_quality["chart"] = {
            "title": "Weber County US AQI Hourly Trend (Last 72 Hours)",
            "series": aqi_series,
            "color": "#6d3ea8",
            "format": "aqi",
            "source": {
                "label": "Utah DEQ — Harrisville Station (hv)",
                "url": "https://air.utah.gov/currentconditions.php?id=hv",
            },
        }
    elif get_prev_chart_matching(prev_tab, "aqi"):
        tab_air_quality["chart"] = get_prev_chart_matching(prev_tab, "aqi")

    if len(pm25_series) >= 2:
        tab_air_quality["chart2"] = {
            "title": "Weber County PM2.5 Hourly Trend (Last 72 Hours, µg/m³)",
            "series": pm25_series,
            "color": "#3b5fc0",
            "format": "ugm3",
            "source": {
                "label": "Utah DEQ — Harrisville Station (hv)",
                "url": "https://air.utah.gov/currentconditions.php?id=hv",
            },
        }
    elif get_prev_chart_matching(prev_tab, "pm2.5"):
        tab_air_quality["chart2"] = get_prev_chart_matching(prev_tab, "pm2.5")

    if len(ozone_series) >= 2:
        tab_air_quality["chart3"] = {
            "title": "Weber County Ozone Hourly Trend (Last 72 Hours, ppb)",
            "series": ozone_series,
            "color": "#2e7d32",
            "format": "ppb",
            "source": {
                "label": "Utah DEQ — Harrisville Station (hv)",
                "url": "https://air.utah.gov/currentconditions.php?id=hv",
            },
        }
    elif get_prev_chart_matching(prev_tab, "ozone"):
        tab_air_quality["chart3"] = get_prev_chart_matching(prev_tab, "ozone")

    if len(nox_series) >= 2:
        tab_air_quality["chart4"] = {
            "title": "Weber County Nitrogen Oxides (NOx) Hourly Trend (Last 72 Hours, ppm)",
            "series": nox_series,
            "color": "#b45309",
            "format": "ppm",
            "source": {
                "label": "Utah DEQ — Harrisville Station (hv)",
                "url": "https://air.utah.gov/currentconditions.php?id=hv",
            },
        }
    elif get_prev_chart_matching(prev_tab, "nox"):
        tab_air_quality["chart4"] = get_prev_chart_matching(prev_tab, "nox")

    payload = {
        "updated": station_time,
        "updated_date": now_str,
        "station": "Harrisville (hv)",
        "_meta": {
            "last_success_utc": now_utc.isoformat(),
            "degraded_sensors": degraded_sensors,
            "last_aqi_pm": aqi_pm,
            "last_aqi_o3": aqi_o3,
        },
        "forecast": airnow_forecast,
        "tab": tab_air_quality,
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    note = f" (fallback sensors: {', '.join(degraded_sensors)})" if degraded_sensors else ""
    print(f"Updated {OUTPUT_FILE} (AQI {overall_aqi}, {cat_label}, {station_time}){note}.", flush=True)


if __name__ == "__main__":
    main()
