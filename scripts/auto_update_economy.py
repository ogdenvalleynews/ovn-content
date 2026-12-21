import codecs
import csv
import io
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
NRCS_DAILY_CSV_URL = (
    "https://wcc.sc.egov.usda.gov/reportGenerator/view_csv/"
    "customSingleStationReport/daily/{triplet}/-370,0/{elements}"
)
USGS_DV_JSON_URL = (
    "https://waterservices.usgs.gov/nwis/dv/?format=json"
    "&sites={sites}&period=P370D&siteStatus=all"
)

TARGET_ZIP = "84310"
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
            print(f"  Attempt {attempt} failed for {url[:75]}...: {exc}", flush=True)
            if attempt < retries:
                time.sleep(attempt * 4)
    raise last_err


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


def safe_float(val, default=None):
    try:
        if val in (None, "", "NA"):
            return default
        return float(val)
    except ValueError:
        return default


def main():
    ed = load_json_if_exists(EDITORIAL_OVERRIDE_FILE)
    now_str = datetime.now(timezone.utc).strftime("%B %d, %Y").replace(" 0", " ")

    # =========================================================================
    # TAB 1: REAL ESTATE & BUILDING PERMITS / STARTS
    # =========================================================================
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

    price_cut_cnt = safe_float(zip_data.get("price_reduced_count"), 0)
    pending_cnt = safe_float(zip_data.get("pending_listing_count"), 0)
    ppsf = safe_float(zip_data.get("median_listing_price_per_square_foot"), 0)
    cut_share = (price_cut_cnt / active_cnt * 100) if active_cnt else 0.0
    pending_ratio = (pending_cnt / active_cnt * 100) if active_cnt else 0.0

    weber_rows = fetch_fred_series("MEDLISPRI49057")
    _, weber_med_price = weber_rows[-1]
    valley_premium = med_price / weber_med_price if weber_med_price else 0

    try:
        permits_rows = fetch_fred_series("BPPRIV049057")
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
    except Exception as exc:
        print(f"  Warning: Could not fetch BPPRIV049057: {exc}", flush=True)
        permits_rows = []
        permits_card = {
            "label": "Weber Co. Permits",
            "value": "See Editorial",
            "delta": "Monthly series",
            "trend": "flat",
            "note": "Census / FRED",
        }

    ed_re = ed.get("real_estate", {})
    tab_real_estate = {
        "sources": [
            {"label": "Realtor.com Economic Research (ZIP 84310)", "url": "https://www.realtor.com/research/data/"},
            {"label": "FRED / U.S. Census Bureau", "url": "https://fred.stlouisfed.org/series/BPPRIV049057"},
        ],
        "cards": [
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
            permits_card,
        ],
        "headline": ed_re.get(
            "headline",
            f"ZIP {TARGET_ZIP} Inventory Stands at {active_cnt:,} Listings ({valley_premium:.2f}x Weber County Median)",
        ),
        "paragraphs": ed_re.get(
            "paragraphs",
            [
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
            ],
        ),
        "highlights": [
            {"label": "Weber County Median List", "value": f"${int(weber_med_price):,}"},
            {"label": f"ZIP {TARGET_ZIP} Price / Sq Ft", "value": f"${int(ppsf):,}"},
            {"label": "Price-Reduced Listings", "value": f"{int(price_cut_cnt)} ({cut_share:.1f}%)"},
            {"label": "Pending / Active Ratio", "value": f"{pending_ratio:.1f}%"},
            {"label": "OVC Building Permits (MTD)", "value": ed_re.get("ovc_permits_mtd", "Pending City Packet")},
            {"label": "OVC Housing Starts (YTD)", "value": ed_re.get("ovc_starts_ytd", "Pending City Packet")},
        ],
        "chart": {
            "title": "Weber County Median List Price (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in weber_rows[-12:]],
            "color": "#3b5fc0",
            "format": "currency_k",
            "source": {"label": "FRED / Realtor.com (MEDLISPRI49057)", "url": "https://fred.stlouisfed.org/series/MEDLISPRI49057"},
        },
        "chart2": {
            "title": "Weber County Residential Building Permits (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in permits_rows[-12:]],
            "color": "#2e7d32",
            "format": "int",
            "source": {"label": "FRED / U.S. Census Bureau (BPPRIV049057)", "url": "https://fred.stlouisfed.org/series/BPPRIV049057"},
        },
    }

    # =========================================================================
    # TAB 2: EMPLOYMENT (OGDEN-CLEARFIELD MSA)
    # =========================================================================
    ur_rows = fetch_fred_series("OGDE249UR")
    ur_date, ur_val = ur_rows[-1]
    ur_prev = ur_rows[-2][1]
    ur_diff = round(ur_val - ur_prev, 1)
    ur_month = datetime.strptime(ur_date, "%Y-%m-%d").strftime("%b %Y")
    ur_delta = f"+{ur_diff:.1f}% MoM" if ur_diff > 0 else (f"{ur_diff:.1f}% MoM" if ur_diff < 0 else "Unchanged MoM")
    ur_trend = "down" if ur_diff > 0 else ("up" if ur_diff < 0 else "flat")

    nf_rows = fetch_fred_series("OGDE249NA")
    nf_date, nf_val = nf_rows[-1]
    nf_yoy_base = nf_rows[-13][1] if len(nf_rows) >= 13 else nf_val
    nf_yoy_pct = (nf_val - nf_yoy_base) / nf_yoy_base * 100
    nf_month = datetime.strptime(nf_date, "%Y-%m-%d").strftime("%b %Y")

    try:
        const_rows = fetch_fred_series("OGDE249NRMN")
        _, const_val = const_rows[-1]
        c_base = const_rows[-13][1] if len(const_rows) >= 13 else const_val
        c_yoy = (const_val - c_base) / c_base * 100
    except Exception:
        const_val, c_yoy = 0.0, 0.0

    try:
        govt_rows = fetch_fred_series("OGDE249GOVT")
        _, govt_val = govt_rows[-1]
        g_base = govt_rows[-13][1] if len(govt_rows) >= 13 else govt_val
        g_yoy = (govt_val - g_base) / g_base * 100
    except Exception:
        govt_val, g_yoy = 0.0, 0.0

    ed_emp = ed.get("employment", {})
    tab_employment = {
        "sources": [
            {"label": "U.S. Bureau of Labor Statistics (FRED Ogden-Clearfield MSA)", "url": "https://fred.stlouisfed.org/series/OGDE249UR"},
        ],
        "cards": [
            {
                "label": "MSA Unemployment Rate",
                "value": f"{ur_val:.1f}%",
                "delta": ur_delta,
                "trend": ur_trend,
                "note": f"Ogden-Clearfield ({ur_month})",
            },
            {
                "label": "Total Nonfarm Jobs",
                "value": f"{nf_val:.1f}k",
                "delta": f"{'+' if nf_yoy_pct > 0 else ''}{nf_yoy_pct:.1f}% YoY",
                "trend": "up" if nf_yoy_pct > 0.1 else ("down" if nf_yoy_pct < -0.1 else "flat"),
                "note": f"BLS CES ({nf_month})",
            },
            {
                "label": "Construction & Mining",
                "value": f"{const_val:.1f}k" if const_val else "N/A",
                "delta": f"{'+' if c_yoy > 0 else ''}{c_yoy:.1f}% YoY" if const_val else "Monthly",
                "trend": "up" if c_yoy > 0.1 else ("down" if c_yoy < -0.1 else "flat"),
                "note": "Metro trade & build sector",
            },
            {
                "label": "Government Sector",
                "value": f"{govt_val:.1f}k" if govt_val else "N/A",
                "delta": f"{'+' if g_yoy > 0 else ''}{g_yoy:.1f}% YoY" if govt_val else "Monthly",
                "trend": "up" if g_yoy > 0.1 else ("down" if g_yoy < -0.1 else "flat"),
                "note": "Federal, state & local",
            },
        ],
        "headline": ed_emp.get(
            "headline",
            f"Ogden-Clearfield Unemployment at {ur_val:.1f}% as Metro Payrolls Reach {nf_val:.1f}k",
        ),
        "paragraphs": ed_emp.get(
            "paragraphs",
            [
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
            ],
        ),
        "highlights": [
            {"label": "Metro Unemployment", "value": f"{ur_val:.1f}% ({ur_month})"},
            {"label": "Total Nonfarm Jobs", "value": f"{nf_val:.1f}k"},
            {"label": "Construction & Mining", "value": f"{const_val:.1f}k" if const_val else "N/A"},
            {"label": "Public-Sector Jobs", "value": f"{govt_val:.1f}k" if govt_val else "N/A"},
            {"label": "Leisure & Hospitality", "value": ed_emp.get("leisure_hospitality", "See BLS Release")},
        ],
        "chart": {
            "title": "Ogden-Clearfield Unemployment Rate (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in ur_rows[-12:]],
            "color": "#3b5fc0",
            "format": "pct",
            "source": {"label": "FRED / BLS (OGDE249UR)", "url": "https://fred.stlouisfed.org/series/OGDE249UR"},
        },
        "chart2": {
            "title": "Total Nonfarm Employment in Thousands (12-Mo)",
            "series": [{"date": d, "value": v} for d, v in nf_rows[-12:]],
            "color": "#2e7d32",
            "format": "k",
            "source": {"label": "FRED / BLS (OGDE249NA)", "url": "https://fred.stlouisfed.org/series/OGDE249NA"},
        },
    }

    # =========================================================================
    # TAB 3: LICENSING (OGDEN VALLEY CITY MUNICIPAL RECORDS)
    # =========================================================================
    ed_lic = ed.get("licensing", {})
    tab_licensing = {
        "sources": [
            {"label": "Ogden Valley City (CityInspect / Council Packets)", "url": "https://www.ogdenvalley.gov/"},
        ],
        "cards": [
            {
                "label": "Active STR Permits",
                "value": ed_lic.get("active_str", "—"),
                "delta": ed_lic.get("str_delta", "CityInspect / Clerk"),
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
        "headline": ed_lic.get(
            "headline",
            "Ogden Valley City Business & Short-Term Rental Licensing Tracker",
        ),
        "paragraphs": ed_lic.get(
            "paragraphs",
            [
                (
                    "Following Ogden Valley City's incorporation in January 2026, municipal business licensing "
                    "and short-term rental (STR) permitting transitioned from Weber County to city administration "
                    "across Eden, Liberty, and the unincorporated Valley floor."
                ),
                (
                    "Update the 'licensing' block in ovn-economy-editorial.json as monthly CityInspect reports "
                    "and City Council packets are published to display current active license counts."
                ),
            ],
        ),
        "highlights": ed_lic.get(
            "highlights",
            [
                {"label": "Reporting Period", "value": ed_lic.get("period", "Awaiting Monthly Packet")},
                {"label": "Active STR Permits", "value": ed_lic.get("active_str", "—")},
                {"label": "Commercial Business Licenses", "value": ed_lic.get("commercial_active", "—")},
                {"label": "Home-Occupation Licenses", "value": ed_lic.get("home_occ_active", "—")},
                {"label": "STR Waitlist / Cap Notes", "value": ed_lic.get("cap_notes", "See City Code")},
            ],
        ),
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
                "delta": ed_tax.get("sales_tax_delta", "Utah Tax Comm."),
                "trend": ed_tax.get("sales_tax_trend", "flat"),
                "note": ed_tax.get("sales_tax_note", "Monthly municipal payout"),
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
                "delta": ed_tax.get("property_tax_delta", "Weber Co. / OVC"),
                "trend": ed_tax.get("property_tax_trend", "flat"),
                "note": "Annual certified tax rate",
            },
        ],
        "headline": ed_tax.get(
            "headline",
            "Ogden Valley City Sales Tax, 1% Municipal TRT & Property Tax Ledger",
        ),
        "paragraphs": ed_tax.get(
            "paragraphs",
            [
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
        ),
        "highlights": ed_tax.get(
            "highlights",
            [
                {"label": "Tax Commission Period", "value": ed_tax.get("period", "Monthly Distribution")},
                {"label": "OVC Sales & Use Payout", "value": ed_tax.get("sales_tax_dist", "—")},
                {"label": "OVC Municipal TRT (1%)", "value": ed_tax.get("municipal_trt", "—")},
                {"label": "Huntsville Sales Tax Payout", "value": ed_tax.get("huntsville_sales_tax", "—")},
                {"label": "OVC Certified Property Rate", "value": ed_tax.get("property_tax_rate", "—")},
            ],
        ),
    }

    # =========================================================================
    # TAB 5: CANYON & PASS TRAFFIC COUNTS (UDOT)
    # =========================================================================
    ed_traf = ed.get("traffic", {})
    tab_traffic = {
        "sources": [
            {"label": "Utah Department of Transportation (UDOT Traffic Statistics)", "url": "https://www.udot.utah.gov/connect/business/traffic-data/traffic-statistics/"},
        ],
        "cards": [
            {
                "label": "SR-39 Ogden Canyon",
                "value": ed_traf.get("sr39_aadt", "—"),
                "delta": ed_traf.get("sr39_delta", "UDOT Station"),
                "trend": ed_traf.get("sr39_trend", "flat"),
                "note": "Primary canyon gateway",
            },
            {
                "label": "SR-167 Trappers Loop",
                "value": ed_traf.get("sr167_aadt", "—"),
                "delta": ed_traf.get("sr167_delta", "UDOT Station"),
                "trend": ed_traf.get("sr167_trend", "flat"),
                "note": "I-84 / Mountain Green link",
            },
            {
                "label": "SR-158 Powder Mtn Rd",
                "value": ed_traf.get("sr158_aadt", "—"),
                "delta": ed_traf.get("sr158_delta", "UDOT Station"),
                "trend": ed_traf.get("sr158_trend", "flat"),
                "note": "Eden to Powder Mountain",
            },
            {
                "label": "SR-226 Snowbasin Rd",
                "value": ed_traf.get("sr226_aadt", "—"),
                "delta": ed_traf.get("sr226_delta", "UDOT Station"),
                "trend": ed_traf.get("sr226_trend", "flat"),
                "note": "Trappers Loop to Snowbasin",
            },
        ],
        "headline": ed_traf.get(
            "headline",
            "Canyon & Mountain Pass Traffic Volumes (SR-39, SR-167, SR-158 & SR-226)",
        ),
        "paragraphs": ed_traf.get(
            "paragraphs",
            [
                (
                    "UDOT continuous count stations and Annual Average Daily Traffic (AADT) datasets measure "
                    "vehicle inflow across Ogden Valley's four primary corridors: Ogden Canyon (SR-39), "
                    "Trappers Loop (SR-167), Powder Mountain Road (SR-158), and Snowbasin Road (SR-226)."
                ),
                (
                    "Note that upper Monte Cristo Highway (SR-39 east of Huntsville from MP 37 to MP 56) "
                    "closes seasonally each winter, concentrating all non-resident Valley access through "
                    "Ogden Canyon, Trappers Loop, and North Ogden Divide."
                ),
            ],
        ),
        "highlights": ed_traf.get(
            "highlights",
            [
                {"label": "SR-39 (Ogden Canyon)", "value": ed_traf.get("sr39_aadt", "See UDOT AADT")},
                {"label": "SR-167 (Trappers Loop)", "value": ed_traf.get("sr167_aadt", "See UDOT AADT")},
                {"label": "SR-158 (Powder Mtn Rd)", "value": ed_traf.get("sr158_aadt", "See UDOT AADT")},
                {"label": "SR-226 (Snowbasin Rd)", "value": ed_traf.get("sr226_aadt", "See UDOT AADT")},
                {"label": "Weber County Monthly VMT", "value": ed_traf.get("weber_vmt", "UDOT Monthly Sheet")},
            ],
        ),
    }

    # =========================================================================
    # TAB 6: SNOWPACK, PINEVIEW RESERVOIR & UTAH WATER RESOURCES / WATER RIGHTS
    # =========================================================================
    ben_swe, ben_med, ben_pct, ben_depth = 0.0, 0.0, 0.0, 0.0
    ben_history = []
    try:
        ben_rows = fetch_nrcs_station("332:UT:SNTL", "WTEQ::value,WTEQ::median_1991,SNWD::value")
        if ben_rows:
            last = ben_rows[-1]
            ben_swe = safe_float(last.get("Snow Water Equivalent (in) Start of Day Values"), 0.0)
            ben_med = safe_float(last.get("Snow Water Equivalent (in) Median (1991-2020)"), 0.0)
            ben_depth = safe_float(last.get("Snow Depth (in) Start of Day Values"), 0.0)
            ben_pct = (ben_swe / ben_med * 100) if ben_med else 0.0
            for r in ben_rows[-365:]:
                v = safe_float(r.get("Snow Water Equivalent (in) Start of Day Values"))
                if v is not None:
                    ben_history.append({"date": r["Date"], "value": v})
    except Exception as exc:
        print(f"  Warning: Ben Lomond SNOTEL fetch failed: {exc}", flush=True)

    mc_swe, mc_med, mc_pct, mc_depth = 0.0, 0.0, 0.0, 0.0
    mc_history = []
    try:
        mc_rows = fetch_nrcs_station("634:UT:SNTL", "WTEQ::value,WTEQ::median_1991,SNWD::value")
        if mc_rows:
            last = mc_rows[-1]
            mc_swe = safe_float(last.get("Snow Water Equivalent (in) Start of Day Values"), 0.0)
            mc_med = safe_float(last.get("Snow Water Equivalent (in) Median (1991-2020)"), 0.0)
            mc_depth = safe_float(last.get("Snow Depth (in) Start of Day Values"), 0.0)
            mc_pct = (mc_swe / mc_med * 100) if mc_med else 0.0
            for r in mc_rows[-365:]:
                v = safe_float(r.get("Snow Water Equivalent (in) Start of Day Values"))
                if v is not None:
                    mc_history.append({"date": r["Date"], "value": v})
    except Exception as exc:
        print(f"  Warning: Monte Cristo SNOTEL fetch failed: {exc}", flush=True)

    pv_storage_af = 0.0
    pv_pct_cap = 0.0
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
    except Exception as exc:
        print(f"  Warning: Pineview BOR/NRCS storage fetch failed: {exc}", flush=True)

    sf_ogden_cfs = 0.0
    try:
        usgs_map = fetch_usgs_daily("10137500")
        sf_pts = usgs_map.get("10137500:00060", [])
        if sf_pts:
            _, sf_ogden_cfs = sf_pts[-1]
    except Exception as exc:
        print(f"  Warning: USGS SF Ogden River fetch failed: {exc}", flush=True)

    ed_water = ed.get("water", {})
    tab_water = {
        "sources": [
            {"label": "NRCS SNOTEL (#332 & #634)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332"},
            {"label": "USBR / Utah Div. of Water Resources", "url": "https://water.utah.gov/reservoirlevels/"},
            {"label": "USGS / Utah Div. of Water Rights", "url": "https://waterrights.utah.gov/"},
        ],
        "cards": [
            {
                "label": "Pineview Storage",
                "value": f"{int(pv_storage_af):,} AF" if pv_storage_af else ed_water.get("pineview_af", "—"),
                "delta": f"{pv_pct_cap:.1f}% of capacity" if pv_storage_af else "110,150 AF full",
                "trend": "up" if pv_pct_cap >= 65 else ("down" if pv_pct_cap and pv_pct_cap < 40 else "flat"),
                "note": "USBR / NRCS 10139000:UT:BOR",
            },
            {
                "label": "Ben Lomond SWE",
                "value": f'{ben_swe:.1f}"' if ben_swe else "—",
                "delta": f"{ben_pct:.0f}% of 1991-2020 med" if ben_med else "7,690 ft SNOTEL",
                "trend": "up" if ben_pct >= 100 else ("down" if ben_pct and ben_pct < 80 else "flat"),
                "note": f'Snow depth: {int(ben_depth)}"' if ben_depth else "NRCS SNOTEL #332",
            },
            {
                "label": "Monte Cristo SWE",
                "value": f'{mc_swe:.1f}"' if mc_swe else "—",
                "delta": f"{mc_pct:.0f}% of 1991-2020 med" if mc_med else "8,930 ft SNOTEL",
                "trend": "up" if mc_pct >= 100 else ("down" if mc_pct and mc_pct < 80 else "flat"),
                "note": f'Snow depth: {int(mc_depth)}"' if mc_depth else "NRCS SNOTEL #634",
            },
            {
                "label": "S. Fork Ogden River",
                "value": f"{sf_ogden_cfs:.1f} cfs" if sf_ogden_cfs else "—",
                "delta": "Near Huntsville",
                "trend": "flat",
                "note": "USGS / Div. Water Rights #10137500",
            },
        ],
        "headline": ed_water.get(
            "headline",
            "Ogden Valley Snowpack, Pineview Reservoir & Watershed Accounting",
        ),
        "paragraphs": ed_water.get(
            "paragraphs",
            [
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
                    f"Distribution System accounting (WCAT), natural flow and storage releases are apportioned "
                    f"between Ogden River Water Users, Huntsville irrigation companies, and Weber Basin M&I contracts."
                ),
            ],
        ),
        "highlights": [
            {"label": "Pineview Full Pool Capacity", "value": "110,150 AF"},
            {"label": "Current Pineview Storage", "value": f"{int(pv_storage_af):,} AF ({pv_pct_cap:.1f}%)" if pv_storage_af else "—"},
            {"label": "Ben Lomond Peak SWE", "value": f'{ben_swe:.1f}" ({ben_pct:.0f}% med)' if ben_swe else "—"},
            {"label": "Monte Cristo SWE", "value": f'{mc_swe:.1f}" ({mc_pct:.0f}% med)' if mc_swe else "—"},
            {"label": "Div. Water Resources Outlook", "value": ed_water.get("dwre_outlook", "Weber Basin Monthly")},
            {"label": "Div. Water Rights (WCAT)", "value": ed_water.get("dwri_accounting", "Ogden River System #245")},
        ],
        "chart": {
            "title": "Ben Lomond Peak Snow Water Equivalent (12-Mo Daily, Inches)",
            "series": ben_history,
            "color": "#3b5fc0",
            "format": "in",
            "source": {"label": "NRCS SNOTEL (Ben Lomond Peak #332)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332"},
        },
        "chart2": {
            "title": "Monte Cristo Snow Water Equivalent (12-Mo Daily, Inches)",
            "series": mc_history,
            "color": "#2e7d32",
            "format": "in",
            "source": {"label": "NRCS SNOTEL (Monte Cristo #634)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=634"},
        },
        "chart3": {
            "title": "Pineview Reservoir Storage (12-Mo Daily, Acre-Feet)",
            "series": pv_history,
            "color": "#6d3ea8",
            "format": "af",
            "source": {"label": "USBR / NRCS (Pineview Reservoir 10139000)", "url": "https://water.utah.gov/reservoirlevels/"},
        },
    }

    # =========================================================================
    # ASSEMBLE COMPLETE MULTI-TAB PAYLOAD
    # =========================================================================
    payload = {
        "updated": now_str,
        "subtitle": ed.get("subtitle", "Ogden Valley City & Weber Basin Economic Indicators"),
        "tabs": {
            "real_estate": tab_real_estate,
            "employment": tab_employment,
            "licensing": tab_licensing,
            "taxes": tab_taxes,
            "traffic": tab_traffic,
            "water": tab_water,
        },
        "takeaway": ed.get(
            "takeaway",
            (
                f"ZIP {TARGET_ZIP} active inventory sits at {active_cnt:,} listings ({dom} median days on market) "
                f"while regional unemployment holds at {ur_val:.1f}% and Pineview Reservoir stands at {pv_pct_cap:.1f}% capacity."
            ),
        ),
        "sources": (
            "Sources: Realtor.com Economic Research (ZIP 84310), Federal Reserve Bank of St. Louis (FRED / BLS "
            "Ogden-Clearfield MSA & U.S. Census Building Permits), Ogden Valley City Municipal Records, "
            "Utah State Tax Commission, UDOT Traffic Statistics, NRCS SNOTEL (#332 Ben Lomond Peak & #634 Monte Cristo), "
            "U.S. Bureau of Reclamation / NRCS (#10139000 Pineview), USGS (#10137500 SF Ogden River), "
            "Utah Division of Water Resources, and Utah Division of Water Rights."
        ),
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    print(f"Updated {OUTPUT_FILE} successfully with all 6 tabs and structured sources.", flush=True)


if __name__ == "__main__":
    main()
