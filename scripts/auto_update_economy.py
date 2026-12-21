import codecs
import csv
import json
import os
import time
import urllib.request
from datetime import datetime, timezone

OUTPUT_FILE = "ovn-economy.json"
EDITORIAL_OVERRIDE_FILE = "ovn-economy-editorial.json"

FRED_API_URL = (
    "https://api.stlouisfed.org/fred/series/observations"
    "?series_id={series_id}&api_key={api_key}&file_type=json"
    "&sort_order=desc&limit=24"
)
REALTOR_ZIP_CSV_URL = (
    "https://econdata.s3-us-west-2.amazonaws.com/Reports/Core/"
    "RDC_Inventory_Core_Metrics_Zip.csv"
)
TARGET_ZIP = "84310"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json,text/csv,text/plain,*/*",
}


def urlopen_with_retry(url, timeout=60, retries=3):
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            return urllib.request.urlopen(req, timeout=timeout)
        except Exception as exc:
            last_err = exc
            print(f"  Attempt {attempt} failed: {exc}", flush=True)
            if attempt < retries:
                time.sleep(attempt * 5)
    raise last_err


def fetch_fred_series(series_id):
    """Fetch a FRED series via the official JSON API."""
    api_key = os.environ.get("FRED_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("FRED_API_KEY environment variable is not set.")

    url = FRED_API_URL.format(series_id=series_id, api_key=api_key)
    with urlopen_with_retry(url, timeout=30, retries=3) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    rows = []
    for obs in reversed(data.get("observations", [])):
        if obs.get("value") not in ("", ".", None):
            try:
                rows.append((obs["date"], float(obs["value"])))
            except ValueError:
                continue
    return rows


def fetch_realtor_zip(zip_code):
    """Stream Realtor.com's public ZIP CSV and return the row for TARGET_ZIP."""
    with urlopen_with_retry(REALTOR_ZIP_CSV_URL, timeout=60, retries=3) as resp:
        lines = codecs.iterdecode(resp, "utf-8-sig")
        reader = csv.DictReader(lines)
        for row in reader:
            if row.get("postal_code", "").strip().zfill(5) == zip_code:
                return row
    return None


def fmt_pct_delta(val, suffix="YoY"):
    if val in (None, "", "NA"):
        return "N/A", "flat"
    pct = float(val) * 100
    if pct > 0.05:
        return f"+{pct:.1f}% {suffix}", "up"
    if pct < -0.05:
        return f"{pct:.1f}% {suffix}", "down"
    return f"Unchanged {suffix}", "flat"


def fmt_month_yyyymm(yyyymm):
    try:
        return datetime.strptime(str(yyyymm), "%Y%m").strftime("%b %Y")
    except ValueError:
        return str(yyyymm)


def load_json_if_exists(path):
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def main():
    override = load_json_if_exists(EDITORIAL_OVERRIDE_FILE)

    # 1. Fetch ZIP 84310 Real Estate Metrics
    zip_data = fetch_realtor_zip(TARGET_ZIP)
    if not zip_data:
        raise RuntimeError(f"ZIP {TARGET_ZIP} not found in Realtor.com CSV.")

    re_month = fmt_month_yyyymm(zip_data.get("month_date_yyyymm", ""))
    active_cnt = int(float(zip_data["active_listing_count"]))
    active_delta, active_trend = fmt_pct_delta(zip_data.get("active_listing_count_yy"))

    med_price = int(float(zip_data["median_listing_price"]))
    price_delta, price_trend = fmt_pct_delta(zip_data.get("median_listing_price_yy"))

    dom = int(float(zip_data["median_days_on_market"]))
    dom_delta, dom_trend = fmt_pct_delta(zip_data.get("median_days_on_market_yy"))

    listings_card = {
        "label": f"Active Listings ({TARGET_ZIP})",
        "value": f"{active_cnt:,}",
        "delta": active_delta,
        "trend": active_trend,
        "note": f"Realtor.com ({re_month})",
    }
    price_card = {
        "label": f"Median List Price ({TARGET_ZIP})",
        "value": f"${med_price:,}",
        "delta": price_delta,
        "trend": price_trend,
        "note": f"Residential ({re_month})",
    }
    dom_card = {
        "label": "Median Days on Market",
        "value": f"{dom} days",
        "delta": dom_delta,
        "trend": dom_trend,
        "note": f"ZIP {TARGET_ZIP} ({re_month})",
    }

    # 2. Fetch FRED Ogden-Clearfield Unemployment & Nonfarm Jobs
    ur_rows = fetch_fred_series("OGDE249UR")
    ur_date, ur_val = ur_rows[-1]
    ur_prev = ur_rows[-2][1]
    ur_diff = round(ur_val - ur_prev, 1)
    ur_month = datetime.strptime(ur_date, "%Y-%m-%d").strftime("%b %Y")
    if ur_diff > 0:
        ur_delta, ur_trend = f"+{ur_diff:.1f}% MoM", "up"
    elif ur_diff < 0:
        ur_delta, ur_trend = f"{ur_diff:.1f}% MoM", "down"
    else:
        ur_delta, ur_trend = "Unchanged MoM", "flat"

    jobs_card = {
        "label": "Ogden-Clearfield Jobs",
        "value": f"{ur_val:.1f}%",
        "delta": ur_delta,
        "trend": ur_trend,
        "note": f"BLS unemployment ({ur_month})",
    }

    nf_rows = fetch_fred_series("OGDE249NA")
    _, nf_val = nf_rows[-1]
    nf_yoy_base = nf_rows[-13][1] if len(nf_rows) >= 13 else nf_val
    nf_yoy_pct = ((nf_val - nf_yoy_base) / nf_yoy_base) * 100
    nf_sign = "+" if nf_yoy_pct > 0 else ""

    # 3. Fetch FRED Weber County Median Listing Price (12-month history + ratio)
    weber_rows = fetch_fred_series("MEDLISPRI49057")
    _, weber_med_price = weber_rows[-1]
    valley_premium = med_price / weber_med_price if weber_med_price else 0

    # 4. Build default data-driven Deep Dive
    now_str = datetime.now(timezone.utc).strftime("%B %d, %Y").replace(" 0", " ")
    default_deep_dive = {
        "kicker": "AUTOMATED DATA BRIEFING",
        "headline": f"ZIP {TARGET_ZIP} Listings at {active_cnt:,} as Regional Unemployment Holds at {ur_val:.1f}%",
        "paragraphs": [
            (
                f"Active residential inventory in Ogden Valley (ZIP {TARGET_ZIP}) stood at "
                f"{active_cnt:,} listings in the {re_month} Realtor.com dataset ({active_delta}), "
                f"with a median listing price of ${med_price:,} ({price_delta}) and a median "
                f"of {dom} days on market."
            ),
            (
                f"Across the broader Ogden-Clearfield metro area, the Bureau of Labor Statistics "
                f"reported an unemployment rate of {ur_val:.1f}% for {ur_month} ({ur_delta}) "
                f"and {nf_val:.1f}k total nonfarm jobs ({nf_sign}{nf_yoy_pct:.1f}% YoY). "
                f"Ogden Valley's median listing price remains {valley_premium:.2f}x the "
                f"Weber County median of ${int(weber_med_price):,}."
            ),
        ],
        "highlights": [
            {"label": "Weber County Median List", "value": f"${int(weber_med_price):,}"},
            {"label": "Valley vs. County Ratio", "value": f"{valley_premium:.2f}x"},
            {"label": "Metro Nonfarm Jobs", "value": f"{nf_val:.1f}k ({nf_sign}{nf_yoy_pct:.1f}% YoY)"},
            {"label": f"ZIP {TARGET_ZIP} Median DOM", "value": f"{dom} days"},
        ],
    }

    default_takeaway = (
        f"ZIP {TARGET_ZIP} currently tracks at {active_cnt:,} active listings with homes spending "
        f"a median of {dom} days on market, while regional employment remains steady at {ur_val:.1f}% unemployment."
    )

    use_override = override.get("enabled", False)
    payload = {
        "updated": now_str,
        "issue_focus": override.get("issue_focus", "Automated Weekly Pulse") if use_override else "Automated Weekly Pulse",
        "snapshot": [listings_card, price_card, dom_card, jobs_card],
        "deep_dive": override.get("deep_dive", default_deep_dive) if use_override else default_deep_dive,
        "takeaway": override.get("takeaway", default_takeaway) if use_override else default_takeaway,
        "sources": (
            "Sources: Realtor.com Economic Research (ZIP 84310 Core Metrics), "
            "Federal Reserve Bank of St. Louis (FRED / BLS Ogden-Clearfield MSA & Weber County)."
        ),
        "history": {
            "unemployment_rate": [{"date": d, "value": v} for d, v in ur_rows[-12:]],
            "weber_median_price": [{"date": d, "value": v} for d, v in weber_rows[-12:]],
            "nonfarm_jobs": [{"date": d, "value": v} for d, v in nf_rows[-12:]],
        },
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    print(f"Updated {OUTPUT_FILE} successfully.", flush=True)


if __name__ == "__main__":
    main()
