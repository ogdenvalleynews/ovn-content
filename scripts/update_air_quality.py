import csv
import io
import json
import math
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

OUTPUT_FILE = "ovn-air-quality.json"
DEQ_CSV_URL = "https://air.utah.gov/csvFeed.php?id=hv"
DEQ_XML_URL = "https://air.utah.gov/xmlFeed.php?id=hv"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/plain,text/csv,application/xml,*/*",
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
            print(f"  Attempt {attempt} failed for {url}: {exc}", flush=True)
            if attempt < retries:
                time.sleep(attempt * 4)
    raise last_err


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

    # Slash-separated dates: disambiguate DD/MM/YYYY vs MM/DD/YYYY against current date
    now = datetime.now()
    candidates = []
    for fmt in ("%d/%m/%Y %H:%M:%S", "%m/%d/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%m/%d/%Y %H:%M"):
        try:
            dt = datetime.strptime(s, fmt)
            candidates.append(dt)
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


def main():
    rows = []
    try:
        rows = fetch_deq_csv()
        print(f"Fetched {len(rows)} rows from Utah DEQ CSV feed (Harrisville).", flush=True)
    except Exception as exc:
        print(f"  DEQ CSV feed failed ({exc}); trying XML fallback...", flush=True)

    if not rows:
        rows = fetch_deq_xml()
        print(f"Fetched {len(rows)} rows from Utah DEQ XML feed (Harrisville).", flush=True)

    if not rows:
        raise RuntimeError("No valid air quality observations returned from Utah DEQ.")

    # Deduplicate by timestamp and sort chronologically
    by_dt = {r["dt"]: r for r in rows}
    ordered = [by_dt[k] for k in sorted(by_dt.keys())]

    # Pick most recent observation that has at least PM2.5 or Ozone
    valid_obs = [r for r in ordered if r["pm25"] is not None or r["ozone"] is not None]
    if not valid_obs:
        raise RuntimeError("Utah DEQ observations contained no numeric PM2.5 or Ozone readings.")

    latest = valid_obs[-1]
    latest_dt = latest["dt"]
    station_time = latest_dt.strftime("%b %d, %Y %I:%M %p").replace(" 0", " ")

    # Compute rolling 24-hr PM2.5 if feed omitted pm25_24hr_avg
    pm25_24 = latest["pm25_24hr"]
    if pm25_24 is None:
        last_24_pm = [r["pm25"] for r in ordered[-24:] if r["pm25"] is not None]
        pm25_24 = (sum(last_24_pm) / len(last_24_pm)) if last_24_pm else latest["pm25"]

    o3_8hr = latest["ozone_8hr"]
    if o3_8hr is None:
        last_8_o3 = [r["ozone"] for r in ordered[-8:] if r["ozone"] is not None]
        o3_8hr = (sum(last_8_o3) / len(last_8_o3)) if last_8_o3 else latest["ozone"]

    aqi_pm = calc_sub_aqi(pm25_24, PM25_BREAKPOINTS, decimals=1)
    aqi_o3 = calc_sub_aqi(o3_8hr, OZONE_8HR_BREAKPOINTS, decimals=3)

    sub_scores = [(s, name) for s, name in ((aqi_pm, "PM2.5"), (aqi_o3, "Ozone")) if s is not None]
    if sub_scores:
        overall_aqi, primary_pollutant = max(sub_scores, key=lambda x: x[0])
    else:
        overall_aqi, primary_pollutant = None, "N/A"

    cat_label, cat_style, cat_advisory = aqi_category(overall_aqi)
    pm_cat, pm_style, _ = aqi_category(aqi_pm)
    o3_cat, o3_style, _ = aqi_category(aqi_o3)

    o3_ppb = (o3_8hr * 1000.0) if o3_8hr is not None else None
    o3_1hr_ppb = (latest["ozone"] * 1000.0) if latest["ozone"] is not None else None

    # Build 72-hour hourly chart series
    recent_72 = ordered[-72:]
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

    pm25_24_str = f"{pm25_24:.1f} µg/m³" if pm25_24 is not None else "—"
    pm25_1hr_str = f"{latest['pm25']:.1f} µg/m³" if latest["pm25"] is not None else "—"
    o3_8hr_str = f"{o3_ppb:.0f} ppb" if o3_ppb is not None else "—"
    nox_str = f"{latest['nox']:.3f} ppm" if latest["nox"] is not None else "—"

    now_str = datetime.now(timezone.utc).strftime("%B %d, %Y").replace(" 0", " ")

    tab_air_quality = {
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
        "cards": [
            {
                "label": "Weber County US AQI",
                "value": str(overall_aqi) if overall_aqi is not None else "—",
                "delta": cat_label,
                "trend": cat_style,
                "note": f"Primary: {primary_pollutant} ({station_time})",
            },
            {
                "label": "PM2.5 (24-Hr Avg)",
                "value": pm25_24_str,
                "delta": pm_cat,
                "trend": pm_style,
                "note": f"1-hr reading: {pm25_1hr_str}",
            },
            {
                "label": "Ozone (8-Hr Avg)",
                "value": o3_8hr_str,
                "delta": o3_cat,
                "trend": o3_style,
                "note": f"1-hr reading: {o3_1hr_ppb:.0f} ppb" if o3_1hr_ppb is not None else "EPA 8-hr standard: 70 ppb",
            },
            {
                "label": "Nitrogen Oxides (NOx)",
                "value": nox_str,
                "delta": "Hourly reading",
                "trend": "flat",
                "note": "Harrisville Station (hv)",
            },
        ],
        "headline": (
            f"Weber County Air Quality Rated {cat_label} (AQI {overall_aqi}) at Harrisville Monitor"
            if overall_aqi is not None
            else "Weber County Air Quality Monitor — Harrisville Station"
        ),
        "paragraphs": [
            (
                f"As of {station_time}, the Utah Division of Air Quality's Harrisville monitoring station "
                f"(EPA AIRS 490571003) recorded a 24-hour average fine particulate (PM2.5) concentration of "
                f"{pm25_24_str} and an 8-hour average ozone level of {o3_8hr_str}, placing the regional "
                f"U.S. Air Quality Index at {overall_aqi} ({cat_label}). {cat_advisory}."
            ),
            (
                "Utah DEQ does not maintain a permanent regulatory air-monitoring station on the Ogden Valley "
                "floor; Harrisville is Weber County's official compliance monitor just west of Ogden Canyon. "
                "Because Ogden Valley sits roughly 700 feet higher than the Wasatch Front bench, localized "
                "wood-smoke trapping or winter temperature inversions can cause Valley-floor conditions to "
                "differ from Harrisville readings."
            ),
        ],
        "highlights": [
            {"label": "Station Observed", "value": station_time},
            {"label": "Overall US AQI", "value": f"{overall_aqi} ({cat_label})" if overall_aqi is not None else "—"},
            {"label": "PM2.5 (1-Hr / 24-Hr)", "value": f"{pm25_1hr_str} / {pm25_24_str}"},
            {"label": "Ozone (8-Hr Avg)", "value": o3_8hr_str},
            {"label": "NOx (1-Hr)", "value": nox_str},
            {"label": "Monitoring Station", "value": "Harrisville, UT (490571003)"},
        ],
        "chart": {
            "title": "Weber County PM2.5 Hourly Trend (Last 72 Hours, µg/m³)",
            "series": pm25_series,
            "color": "#3b5fc0",
            "format": "ugm3",
            "source": {
                "label": "Utah DEQ — Harrisville Station (hv)",
                "url": "https://air.utah.gov/currentconditions.php?id=hv",
            },
        },
        "chart2": {
            "title": "Weber County Ozone Hourly Trend (Last 72 Hours, ppb)",
            "series": ozone_series,
            "color": "#2e7d32",
            "format": "ppb",
            "source": {
                "label": "Utah DEQ — Harrisville Station (hv)",
                "url": "https://air.utah.gov/currentconditions.php?id=hv",
            },
        },
    }

    payload = {
        "updated": station_time,
        "updated_date": now_str,
        "station": "Harrisville (hv)",
        "tab": tab_air_quality,
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    print(f"Updated {OUTPUT_FILE} (AQI {overall_aqi}, {cat_label}, {station_time}).", flush=True)


if __name__ == "__main__":
    main()