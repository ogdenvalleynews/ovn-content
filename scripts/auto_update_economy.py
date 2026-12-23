import codecs
import csv
import json
import os
import time
import urllib.request
from datetime import datetime, timedelta, timezone

OUTPUT_FILE = "ovn-economy.json"
EDITORIAL_OVERRIDE_FILE = "ovn-economy-editorial.json"

# Retry schedules that skip automatically if the Monday primary run succeeded cleanly
RETRY_CRONS = {"0 14 * * 1", "0 13 * * 2"}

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


def should_skip_retry_run(prev_data, now_utc):
    """Skip the +1 hr and next-day retry runs if this week's primary run succeeded cleanly."""
    event_name = os.environ.get("GITHUB_EVENT_NAME", "").strip()
    event_schedule = os.environ.get("GITHUB_EVENT_SCHEDULE", "").strip()
    if event_name != "schedule" or event_schedule not in RETRY_CRONS:
        return False

    meta = prev_data.get("_meta", {})
    degraded = meta.get("degraded_feeds") or []
    last_ok_str = meta.get("last_full_success_utc", "")
    if degraded or not last_ok_str:
        print(
            f"Retry schedule ({event_schedule}) active: prior run incomplete or degraded "
            f"({degraded or 'no prior success'}). Proceeding with retry...",
            flush=True,
        )
        return False

    try:
        last_ok = datetime.fromisoformat(last_ok_str.replace("Z", "+00:00"))
    except ValueError:
        return False

    monday_window_start = (now_utc - timedelta(days=now_utc.weekday())).replace(
        hour=12, minute=0, second=0, microsecond=0
    )
    if last_ok >= monday_window_start:
        print(
            f"Skipping retry run ({event_schedule}): full clean update already completed at "
            f"{last_ok_str}.",
            flush=True,
        )
        return True

    print(
        f"Retry schedule ({event_schedule}) active: last full success ({last_ok_str}) predates "
        f"this week's Monday window. Proceeding with retry...",
        flush=True,
    )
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


def fetch_fred_series(series_id):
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
    with urlopen_with_retry(REALTOR_ZIP_CSV_URL, timeout=60, retries=3) as resp:
        lines = codecs.iterdecode(resp, "utf-8-sig")
        reader = csv.DictReader(lines)
        for row in reader:
            if row.get("postal_code", "").strip().zfill(5) == zip_code:
                return row
    return None


def fmt_pct_delta(val, suffix="YoY"):
    if val in (None, "", "NA"):
        return "—", "flat"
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


def safe_float(val, default=None):
    try:
        if val in (None, "", "NA"):
            return default
        return float(val)
    except ValueError:
        return default


def main():
    now_utc = datetime.now(timezone.utc)
    prev_data = load_json_if_exists(OUTPUT_FILE)
    prev_tabs = prev_data.get("tabs", {})

    if should_skip_retry_run(prev_data, now_utc):
        return

    ed = load_json_if_exists(EDITORIAL_OVERRIDE_FILE)
    now_str = now_utc.strftime("%B %d, %Y").replace(" 0", " ")
    degraded_feeds = []

    # =========================================================================
    # TAB 1: REAL ESTATE & BUILDING PERMITS / STARTS
    # =========================================================================
    prev_re = prev_tabs.get("real_estate", {})
    ed_re = ed.get("real_estate", {})
    re_core_ok = False

    try:
        zip_data = fetch_realtor_zip(TARGET_ZIP)
        if not zip_data:
            raise RuntimeError(f"ZIP {TARGET_ZIP} not found in Realtor.com CSV.")
        weber_rows = fetch_fred_series("MEDLISPRI49057")
        if not weber_rows:
            raise RuntimeError("Empty MEDLISPRI49057 series from FRED.")

        re_month = fmt_month_yyyymm(zip_data.get("month_date_yyyymm", ""))
        active_cnt = int(float(zip_data["active_listing_count"]))
        active_delta, active_trend = fmt_pct_delta(zip_data.get("active_listing_count_yy"))

        med_price = int(float(zip_data["median_listing_price"]))
        price_delta, price_trend = fmt_pct_delta(zip_data.get("median_listing_price_yy"))

        dom = int(float(zip_data["median_days_on_market"]))
        dom_delta, dom_trend = fmt_pct_delta(zip_data.get("median_days_on_market_yy"))

        price_cut_cnt = safe_float(zip_data.get("price_reduced_count"), 0)
        pending_cnt = safe_float(zip_data.get("pending_listing_count"), 0)
        ppsf = safe_float(zip_data.get("median_listing_price_per_square_foot"), 0)
        cut_share = (price_cut_cnt / active_cnt * 100) if active_cnt else 0.0
        pending_ratio = (pending_cnt / active_cnt * 100) if active_cnt else 0.0

        _, weber_med_price = weber_rows[-1]
        valley_premium = med_price / weber_med_price if weber_med_price else 0

        re_cards_core = [
            {
                "label": f"Active Listings ({TARGET_ZIP})",
                "value": f"{active_cnt:,}",
                "delta": active_delta,
                "trend": active_trend,
                "note": f"Realtor.com ({re_month})",
            },
            {
                "label": f"Median List Price ({TARGET_ZIP})",
                "value": f"${med_price:,}",
                "delta": price_delta,
                "trend": price_trend,
                "note": f"Residential ({re_month})",
            },
            {
                "label": "Median Days on Market",
                "value": f"{dom} days",
                "delta": dom_delta,
                "trend": dom_trend,
                "note": f"ZIP {TARGET_ZIP} ({re_month})",
            },
        ]
        re_headline = ed_re.get("headline") or (
            f"ZIP {TARGET_ZIP} Inventory Stands at {active_cnt:,} Listings ({valley_premium:.2f}x Weber County Median)"
        )
        re_paragraphs = ed_re.get("paragraphs") or [
            (
                f"Ogden Valley residential inventory (ZIP {TARGET_ZIP}) recorded {active_cnt:,} active "
                f"listings in the {re_month} Realtor.com dataset ({active_delta}), with a median list "
                f"price of ${med_price:,} ({price_delta}) and ${int(ppsf):,}/sq. ft."
            ),
            (
                f"Roughly {cut_share:.1f}% of active listings ({int(price_cut_cnt)}) carried a price reduction, "
                f"while pending listings equaled {pending_ratio:.1f}% of active inventory. Ogden Valley's "
                f"median price remains {valley_premium:.2f}x the Weber County median of ${int(weber_med_price):,}."
            ),
        ]
        re_highlights_core = [
            {"label": "Weber County Median List", "value": f"${int(weber_med_price):,}"},
            {"label": f"ZIP {TARGET_ZIP} Price / Sq Ft", "value": f"${int(ppsf):,}"},
            {"label": "Price-Reduced Listings", "value": f"{int(price_cut_cnt)} ({cut_share:.1f}%)"},
            {"label": "Pending / Active Ratio", "value": f"{pending_ratio:.1f}%"},
        ]
        re_chart1 = {
            "title": "Weber County Median List Price (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in weber_rows[-12:]],
            "color": "#3b5fc0",
            "format": "currency_k",
            "source": {"label": "FRED / Realtor.com (MEDLISPRI49057)", "url": "https://fred.stlouisfed.org/series/MEDLISPRI49057"},
        }
        re_core_ok = True
    except Exception as exc:
        print(f"  Warning: Real estate core fetch failed ({exc}); carrying forward prior data.", flush=True)
        degraded_feeds.append("real_estate_core")
        if prev_re:
            re_cards_core = (prev_re.get("cards") or [])[:3]
            re_headline = ed_re.get("headline") or prev_re.get("headline", "")
            re_paragraphs = ed_re.get("paragraphs") or prev_re.get("paragraphs", [])
            re_highlights_core = (prev_re.get("highlights") or [])[:4]
            re_chart1 = get_prev_chart(prev_re, "chart")
        else:
            re_cards_core, re_headline, re_paragraphs, re_highlights_core, re_chart1 = [], "", [], [], None

    try:
        permits_rows = fetch_fred_series("BPPRIV049057")
        if not permits_rows:
            raise RuntimeError("Empty BPPRIV049057 series.")
        p_date, p_val = permits_rows[-1]
        p_prev = permits_rows[-13][1] if len(permits_rows) >= 13 else p_val
        p_yoy = ((p_val - p_prev) / p_prev * 100) if p_prev else 0.0
        p_month = datetime.strptime(p_date, "%Y-%m-%d").strftime("%b %Y")
        permits_card = {
            "label": "Weber Co. Permits",
            "value": f"{int(p_val):,} units",
            "delta": f"{'+' if p_yoy > 0 else ''}{p_yoy:.1f}% YoY",
            "trend": "up" if p_yoy > 0.5 else ("down" if p_yoy < -0.5 else "flat"),
            "note": f"Census monthly ({p_month})",
        }
        re_chart2 = {
            "title": "Weber County Residential Building Permits (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in permits_rows[-12:]],
            "color": "#2e7d32",
            "format": "int",
            "source": {"label": "FRED / U.S. Census Bureau (BPPRIV049057)", "url": "https://fred.stlouisfed.org/series/BPPRIV049057"},
        }
    except Exception as exc:
        print(f"  Warning: Could not fetch BPPRIV049057 ({exc}); carrying forward prior permits data.", flush=True)
        degraded_feeds.append("fred_weber_permits")
        permits_card = get_prev_card(prev_re, index=3, label_contains="permits") or {
            "label": "Weber Co. Permits",
            "value": "Unavailable",
            "delta": "Data temporarily unavailable",
            "trend": "flat",
            "note": "U.S. Census Bureau",
        }
        re_chart2 = get_prev_chart(prev_re, "chart2")

    tab_real_estate = {
        "sources": [
            {"label": "Realtor.com Economic Research (ZIP 84310)", "url": "https://www.realtor.com/research/data/"},
            {"label": "FRED / U.S. Census Bureau", "url": "https://fred.stlouisfed.org/series/BPPRIV049057"},
        ],
        "cards": re_cards_core + [permits_card],
        "headline": re_headline,
        "paragraphs": re_paragraphs,
        "takeaway": (ed_re.get("takeaway") or "").strip(),
        "highlights": re_highlights_core + [
            {"label": "OVC Building Permits (MTD)", "value": ed_re.get("ovc_permits_mtd", "Pending release")},
            {"label": "OVC Housing Starts (YTD)", "value": ed_re.get("ovc_starts_ytd", "Pending release")},
        ],
    }
    if re_chart1:
        tab_real_estate["chart"] = re_chart1
    if re_chart2:
        tab_real_estate["chart2"] = re_chart2

    # =========================================================================
    # TAB 2: EMPLOYMENT (OGDEN-CLEARFIELD MSA)
    # =========================================================================
    prev_emp = prev_tabs.get("employment", {})
    ed_emp = ed.get("employment", {})
    emp_core_ok = False

    try:
        ur_rows = fetch_fred_series("OGDE249UR")
        nf_rows = fetch_fred_series("OGDE249NA")
        if not ur_rows or not nf_rows:
            raise RuntimeError("Empty core BLS/FRED employment series.")

        ur_date, ur_val = ur_rows[-1]
        ur_prev = ur_rows[-2][1] if len(ur_rows) >= 2 else ur_val
        ur_diff = round(ur_val - ur_prev, 1)
        ur_month = datetime.strptime(ur_date, "%Y-%m-%d").strftime("%b %Y")
        ur_delta = f"+{ur_diff:.1f}% MoM" if ur_diff > 0 else (f"{ur_diff:.1f}% MoM" if ur_diff < 0 else "Unchanged MoM")
        ur_trend = "up" if ur_diff > 0 else ("down" if ur_diff < 0 else "flat")

        nf_date, nf_val = nf_rows[-1]
        nf_yoy_base = nf_rows[-13][1] if len(nf_rows) >= 13 else nf_val
        nf_yoy_pct = (nf_val - nf_yoy_base) / nf_yoy_base * 100
        nf_month = datetime.strptime(nf_date, "%Y-%m-%d").strftime("%b %Y")

        emp_card_ur = {
            "label": "MSA Unemployment Rate",
            "value": f"{ur_val:.1f}%",
            "delta": ur_delta,
            "trend": ur_trend,
            "note": f"Ogden-Clearfield ({ur_month})",
        }
        emp_card_nf = {
            "label": "Total Nonfarm Jobs",
            "value": f"{nf_val:.1f}k",
            "delta": f"{'+' if nf_yoy_pct > 0 else ''}{nf_yoy_pct:.1f}% YoY",
            "trend": "up" if nf_yoy_pct > 0.1 else ("down" if nf_yoy_pct < -0.1 else "flat"),
            "note": f"BLS CES ({nf_month})",
        }
        emp_headline = ed_emp.get("headline") or (
            f"Ogden-Clearfield Unemployment at {ur_val:.1f}% as Metro Payrolls Reach {nf_val:.1f}k"
        )
        emp_paragraphs = ed_emp.get("paragraphs") or [
            (
                f"The U.S. Bureau of Labor Statistics reported an Ogden-Clearfield metro unemployment "
                f"rate of {ur_val:.1f}% for {ur_month} ({ur_delta}), alongside {nf_val:.1f}k total "
                f"nonfarm jobs ({'+' if nf_yoy_pct > 0 else ''}{nf_yoy_pct:.1f}% year-over-year)."
            ),
            (
                "While regional job totals reflect Weber, Davis, Morgan, and Box Elder counties—including "
                "Hill Air Force Base commuters—Ogden Valley's on-valley workforce is heavily concentrated "
                "in winter ski resorts, summer recreation, hospitality, and residential construction."
            ),
        ]
        emp_hl_ur = {"label": "Metro Unemployment", "value": f"{ur_val:.1f}% ({ur_month})"}
        emp_hl_nf = {"label": "Total Nonfarm Jobs", "value": f"{nf_val:.1f}k"}
        emp_chart1 = {
            "title": "Ogden-Clearfield Unemployment Rate (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in ur_rows[-12:]],
            "color": "#3b5fc0",
            "format": "pct",
            "source": {"label": "FRED / BLS (OGDE249UR)", "url": "https://fred.stlouisfed.org/series/OGDE249UR"},
        }
        emp_chart2 = {
            "title": "Total Nonfarm Employment in Thousands (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in nf_rows[-12:]],
            "color": "#2e7d32",
            "format": "k",
            "source": {"label": "FRED / BLS (OGDE249NA)", "url": "https://fred.stlouisfed.org/series/OGDE249NA"},
        }
        emp_core_ok = True
    except Exception as exc:
        print(f"  Warning: Employment core fetch failed ({exc}); carrying forward prior data.", flush=True)
        degraded_feeds.append("employment_core")
        if prev_emp:
            emp_card_ur = get_prev_card(prev_emp, index=0, label_contains="unemployment") or {"label": "MSA Unemployment Rate", "value": "—", "delta": "Unavailable", "trend": "flat", "note": "Ogden-Clearfield"}
            emp_card_nf = get_prev_card(prev_emp, index=1, label_contains="nonfarm") or {"label": "Total Nonfarm Jobs", "value": "—", "delta": "Unavailable", "trend": "flat", "note": "BLS CES"}
            emp_headline = ed_emp.get("headline") or prev_emp.get("headline", "")
            emp_paragraphs = ed_emp.get("paragraphs") or prev_emp.get("paragraphs", [])
            emp_hl_ur = get_prev_highlight(prev_emp, "unemployment") or {"label": "Metro Unemployment", "value": "—"}
            emp_hl_nf = get_prev_highlight(prev_emp, "nonfarm") or {"label": "Total Nonfarm Jobs", "value": "—"}
            emp_chart1 = get_prev_chart(prev_emp, "chart")
            emp_chart2 = get_prev_chart(prev_emp, "chart2")
        else:
            emp_card_ur, emp_card_nf, emp_headline, emp_paragraphs = None, None, "", []
            emp_hl_ur, emp_hl_nf, emp_chart1, emp_chart2 = None, None, None, None

    if not re_core_ok and not emp_core_ok:
        raise RuntimeError("Both Realtor.com and FRED core feeds failed; aborting without overwriting ovn-economy.json.")
    if not re_core_ok and not prev_re:
        raise RuntimeError("Real estate core feed failed with no prior data to fall back to.")
    if not emp_core_ok and not prev_emp:
        raise RuntimeError("Employment core feed failed with no prior data to fall back to.")

    try:
        const_rows = fetch_fred_series("OGDE249NRMN")
        if not const_rows:
            raise RuntimeError("Empty OGDE249NRMN series.")
        _, const_val = const_rows[-1]
        c_base = const_rows[-13][1] if len(const_rows) >= 13 else const_val
        c_yoy = (const_val - c_base) / c_base * 100
        emp_card_const = {
            "label": "Construction & Mining",
            "value": f"{const_val:.1f}k",
            "delta": f"{'+' if c_yoy > 0 else ''}{c_yoy:.1f}% YoY",
            "trend": "up" if c_yoy > 0.1 else ("down" if c_yoy < -0.1 else "flat"),
            "note": "Metro trade & build sector",
        }
        emp_hl_const = {"label": "Construction & Mining", "value": f"{const_val:.1f}k"}
    except Exception as exc:
        print(f"  Warning: Construction sector fetch failed ({exc}); carrying forward prior data.", flush=True)
        degraded_feeds.append("fred_construction")
        emp_card_const = get_prev_card(prev_emp, index=2, label_contains="construction") or {
            "label": "Construction & Mining",
            "value": "—",
            "delta": "Data unavailable",
            "trend": "flat",
            "note": "Metro trade & build sector",
        }
        emp_hl_const = get_prev_highlight(prev_emp, "construction") or {"label": "Construction & Mining", "value": "—"}

    try:
        govt_rows = fetch_fred_series("OGDE249GOVT")
        if not govt_rows:
            raise RuntimeError("Empty OGDE249GOVT series.")
        _, govt_val = govt_rows[-1]
        g_base = govt_rows[-13][1] if len(govt_rows) >= 13 else govt_val
        g_yoy = (govt_val - g_base) / g_base * 100
        emp_card_govt = {
            "label": "Government Sector",
            "value": f"{govt_val:.1f}k",
            "delta": f"{'+' if g_yoy > 0 else ''}{g_yoy:.1f}% YoY",
            "trend": "up" if g_yoy > 0.1 else ("down" if g_yoy < -0.1 else "flat"),
            "note": "Federal, state & local",
        }
        emp_hl_govt = {"label": "Public-Sector Jobs", "value": f"{govt_val:.1f}k"}
    except Exception as exc:
        print(f"  Warning: Government sector fetch failed ({exc}); carrying forward prior data.", flush=True)
        degraded_feeds.append("fred_government")
        emp_card_govt = get_prev_card(prev_emp, index=3, label_contains="government") or {
            "label": "Government Sector",
            "value": "—",
            "delta": "Data unavailable",
            "trend": "flat",
            "note": "Federal, state & local",
        }
        emp_hl_govt = get_prev_highlight(prev_emp, "public-sector") or {"label": "Public-Sector Jobs", "value": "—"}

    tab_employment = {
        "sources": [
            {"label": "U.S. Bureau of Labor Statistics (FRED Ogden-Clearfield MSA)", "url": "https://fred.stlouisfed.org/series/OGDE249UR"},
        ],
        "cards": [emp_card_ur, emp_card_nf, emp_card_const, emp_card_govt],
        "headline": emp_headline,
        "paragraphs": emp_paragraphs,
        "takeaway": (ed_emp.get("takeaway") or "").strip(),
        "highlights": [
            emp_hl_ur,
            emp_hl_nf,
            emp_hl_const,
            emp_hl_govt,
            {"label": "Leisure & Hospitality", "value": ed_emp.get("leisure_hospitality", "Pending release")},
        ],
    }
    if emp_chart1:
        tab_employment["chart"] = emp_chart1
    if emp_chart2:
        tab_employment["chart2"] = emp_chart2

    # =========================================================================
    # TAB 3: LICENSING (OGDEN VALLEY CITY MUNICIPAL RECORDS)
    # =========================================================================
    ed_lic = ed.get("licensing", {})
    tab_licensing = {
        "sources": [
            {"label": "Ogden Valley City Municipal Records", "url": "https://www.ogdenvalley.gov/"},
        ],
        "cards": [
            {
                "label": "Active STR Permits",
                "value": ed_lic.get("active_str", "—"),
                "delta": ed_lic.get("str_delta", "Ogden Valley City"),
                "trend": ed_lic.get("str_trend", "flat"),
                "note": "Short-term rentals (<30 days)",
            },
            {
                "label": "Commercial Licenses",
                "value": ed_lic.get("commercial_active", "—"),
                "delta": ed_lic.get("commercial_delta", "Ogden Valley City"),
                "trend": ed_lic.get("commercial_trend", "flat"),
                "note": "Retail, dining & lodging",
            },
            {
                "label": "Home Occupations",
                "value": ed_lic.get("home_occ_active", "—"),
                "delta": ed_lic.get("home_occ_delta", "Ogden Valley City"),
                "trend": ed_lic.get("home_occ_trend", "flat"),
                "note": "Registered home businesses",
            },
            {
                "label": "New Applications (MTD)",
                "value": ed_lic.get("new_apps_mtd", "—"),
                "delta": ed_lic.get("new_apps_delta", "Current month"),
                "trend": ed_lic.get("new_apps_trend", "flat"),
                "note": "Pending & approved filings",
            },
        ],
        "headline": ed_lic.get("headline") or (
            "Ogden Valley City Business & Short-Term Rental Licensing Tracker"
        ),
        "paragraphs": ed_lic.get("paragraphs") or [
            (
                "Following Ogden Valley City's incorporation in January 2026, municipal business licensing "
                "and short-term rental (STR) permitting transitioned from Weber County to city administration "
                "across Eden, Liberty, and the surrounding valley."
            ),
            (
                "Active license totals and monthly application figures are updated as Ogden Valley City "
                "publishes new municipal records."
            ),
        ],
        "takeaway": (ed_lic.get("takeaway") or "").strip(),
        "highlights": ed_lic.get("highlights") or [
            {"label": "Reporting Period", "value": ed_lic.get("period", "Pending release")},
            {"label": "Active STR Permits", "value": ed_lic.get("active_str", "—")},
            {"label": "Commercial Business Licenses", "value": ed_lic.get("commercial_active", "—")},
            {"label": "Home-Occupation Licenses", "value": ed_lic.get("home_occ_active", "—")},
            {"label": "STR Administration", "value": ed_lic.get("cap_notes", "Ogden Valley City")},
        ],
    }

    # =========================================================================
    # TAB 4: MUNICIPAL SALES TAX, TRANSIENT ROOM TAX & PROPERTY TAX
    # =========================================================================
    ed_tax = ed.get("taxes", {})
    tab_taxes = {
        "sources": [
            {"label": "Utah State Tax Commission", "url": "https://tax.utah.gov/sales/distribution"},
            {"label": "Weber County Clerk/Auditor", "url": "https://www.webercountyutah.gov/Clerk_Auditor/"},
        ],
        "cards": [
            {
                "label": "Local Sales Tax Dist.",
                "value": ed_tax.get("sales_tax_dist", "—"),
                "delta": ed_tax.get("sales_tax_delta", "Monthly local option"),
                "trend": ed_tax.get("sales_tax_trend", "flat"),
                "note": ed_tax.get("sales_tax_note", "Utah State Tax Commission"),
            },
            {
                "label": "Municipal TRT (1.0%)",
                "value": ed_tax.get("municipal_trt", "—"),
                "delta": ed_tax.get("trt_delta", "Ordinance 2026-04"),
                "trend": ed_tax.get("trt_trend", "flat"),
                "note": "1% city lodging & STR tax",
            },
            {
                "label": "Combined Lodging Tax",
                "value": ed_tax.get("combined_lodging_rate", "11.32%"),
                "delta": "State + County + 1% City",
                "trend": "flat",
                "note": "On stays <30 consecutive days",
            },
            {
                "label": "Certified Property Rate",
                "value": ed_tax.get("property_tax_rate", "—"),
                "delta": ed_tax.get("property_tax_delta", "Annual certified rate"),
                "trend": ed_tax.get("property_tax_trend", "flat"),
                "note": "Weber County / OVC",
            },
        ],
        "headline": ed_tax.get("headline") or (
            "Ogden Valley City Sales Tax, 1% Municipal TRT & Property Tax Ledger"
        ),
        "paragraphs": ed_tax.get("paragraphs") or [
            (
                "The Utah State Tax Commission's Financial Operations Division distributes local option "
                "sales and use taxes and transient room taxes monthly. In January 2026, the Ogden Valley "
                "City Council adopted Ordinance 2026-04 imposing a 1% municipal transient room tax on "
                "hotels, lodges, resorts, and short-term rentals within city boundaries."
            ),
            (
                "Property tax rates and municipal general fund revenue benchmarks are updated from "
                "Weber County Clerk/Auditor certified tax rate tables and Ogden Valley City budget filings."
            ),
        ],
        "takeaway": (ed_tax.get("takeaway") or "").strip(),
        "highlights": ed_tax.get("highlights") or [
            {"label": "Tax Commission Period", "value": ed_tax.get("period", "Pending release")},
            {"label": "OVC Sales & Use Payout", "value": ed_tax.get("sales_tax_dist", "—")},
            {"label": "OVC Municipal TRT (1%)", "value": ed_tax.get("municipal_trt", "—")},
            {"label": "Huntsville Sales Tax Payout", "value": ed_tax.get("huntsville_sales_tax", "—")},
            {"label": "OVC Certified Property Rate", "value": ed_tax.get("property_tax_rate", "—")},
        ],
    }

    # =========================================================================
    # ASSEMBLE 4-TAB ECONOMY PAYLOAD
    # =========================================================================
    prev_meta = prev_data.get("_meta", {})
    last_full_success_utc = (
        now_utc.isoformat()
        if not degraded_feeds
        else prev_meta.get("last_full_success_utc", "")
    )

    payload = {
        "updated": now_str,
        "subtitle": ed.get("subtitle", "Ogden Valley City & Weber County Economic Indicators"),
        "_meta": {
            "last_run_utc": now_utc.isoformat(),
            "last_full_success_utc": last_full_success_utc,
            "degraded_feeds": degraded_feeds,
        },
        "tabs": {
            "real_estate": tab_real_estate,
            "employment": tab_employment,
            "licensing": tab_licensing,
            "taxes": tab_taxes,
        },
        "sources": (
            "Sources: Realtor.com Economic Research (ZIP 84310), Federal Reserve Bank of St. Louis (FRED / BLS "
            "Ogden-Clearfield MSA & U.S. Census Building Permits), Ogden Valley City Municipal Records, "
            "Utah State Tax Commission, and Weber County Clerk/Auditor."
        ),
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    if degraded_feeds:
        print(
            f"Updated {OUTPUT_FILE} with carried-forward fallback data for: {', '.join(degraded_feeds)}.",
            flush=True,
        )
    else:
        print(f"Updated {OUTPUT_FILE} cleanly across all 4 economy tabs.", flush=True)


if __name__ == "__main__":
    main()
