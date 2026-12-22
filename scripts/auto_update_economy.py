import codecs
import csv
import io
import json
import os
import re
import time
import urllib.parse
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
NRCS_DAILY_CSV_URL = (
    "https://wcc.sc.egov.usda.gov/reportGenerator/view_csv/"
    "customSingleStationReport/daily/{triplet}/-370,0/{elements}"
)
USGS_DV_JSON_URL = (
    "https://waterservices.usgs.gov/nwis/dv/?format=json"
    "&sites={sites}&period=P370D&siteStatus=all"
)

UDOT_CENTRAL_AADT_DIR = "https://maps.udot.utah.gov/central/rest/services/AADT?f=pjson"
UDOT_AADT_SEARCH_URLS = [
    (
        "https://www.arcgis.com/sharing/rest/search"
        "?q=orgid%3ApA2nEVnB6tquxgOW+title%3A%22AADT%22+type%3A%22Feature+Service%22&num=20&f=json"
    ),
    (
        "https://www.arcgis.com/sharing/rest/search"
        "?q=title%3A%22AADT+Unrounded%22+type%3A%22Feature+Service%22&num=10&f=json"
    ),
    (
        "https://www.arcgis.com/sharing/rest/search"
        "?q=title%3A%22AADT+Rounded%22+type%3A%22Feature+Service%22&num=10&f=json"
    ),
]

TARGET_ZIP = "84310"
PINEVIEW_CAPACITY_AF = 110150.0  # Full conservation pool (acre-feet)
MONTE_CRISTO_OPEN_DAYS = 210.0   # ~7 months open; ratio = 365 / 210

# Corridor milepost windows: (target_midpoint_mp, min_mp, max_mp, fallback_keywords)
OV_CORRIDORS = {
    "39":       (11.0, 8.0,  14.0, ("CANYON",)),                                    # SR-39 Ogden Canyon
    "167":      (5.5,  1.0,  11.0, ("TRAPPERS",)),                                  # SR-167 Trappers Loop
    "divide":   (3.0,  0.0,   8.5, ("DIVIDE", "NORTH OGDEN")),                      # FA-3464 North Ogden Divide
    "158":      (3.0,  0.0,  11.7, ("EDEN", "POWDER")),                             # SR-158 Powder Mountain Rd
    "226":      (1.5,  0.0,   3.5, ("SNOWBASIN",)),                                 # SR-226 Snowbasin Rd
    "39_upper": (45.0, 37.0, 56.0, ("MONTE CRISTO", "WOODRUFF", "CAUSEY", "ANT")),  # SR-39 Monte Cristo (Seasonal)
}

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


def _pick_field(field_lookup, names):
    for n in names:
        if n.upper() in field_lookup:
            return field_lookup[n.upper()]["name"]
    return None


def discover_udot_aadt_layer():
    """Find the newest historical UDOT AADT FeatureServer/MapServer layer (excluding forecasts)."""
    candidates = []
    exclude_terms = ("FORECAST", "PROJECT", "IMPACT", "FUTURE", "MODEL", "SCENARIO")
    max_historical_yr = datetime.now().year

    for search_url in UDOT_AADT_SEARCH_URLS:
        try:
            with urlopen_with_retry(search_url, timeout=25, retries=2) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            for item in data.get("results", []):
                svc_url = (item.get("url") or "").rstrip("/")
                title = (item.get("title") or "").upper()
                if not svc_url or ("FeatureServer" not in svc_url and "MapServer" not in svc_url):
                    continue
                if any(term in title or term in svc_url.upper() for term in exclude_terms):
                    continue
                is_udot = "pA2nEVnB6tquxgOW" in svc_url or "udot.utah.gov" in svc_url
                if title in ("AADT UNROUNDED", "AADT ROUNDED") and is_udot:
                    priority = 0 if "UNROUNDED" in title else 1
                elif is_udot and "AADT" in title:
                    priority = 2
                elif "AADT" in title:
                    priority = 3
                else:
                    priority = 4
                candidates.append((priority, title, svc_url))
        except Exception as exc:
            print(f"  UDOT ArcGIS search note: {exc}", flush=True)

    try:
        with urlopen_with_retry(UDOT_CENTRAL_AADT_DIR, timeout=25, retries=2) as resp:
            folder = json.loads(resp.read().decode("utf-8"))
        for svc in folder.get("services", []):
            name = svc.get("name", "")
            stype = svc.get("type", "")
            up_name = name.upper()
            if any(term in up_name for term in exclude_terms):
                continue
            if stype in ("FeatureServer", "MapServer") and "AADT" in up_name:
                svc_url = f"https://maps.udot.utah.gov/central/rest/services/{name}/{stype}"
                priority = 0 if "UNROUNDED" in up_name else 1
                candidates.append((priority, up_name, svc_url))
    except Exception as exc:
        print(f"  UDOT central directory note: {exc}", flush=True)

    candidates.sort(key=lambda x: x[0])

    best_match = None
    seen = set()
    for priority, title, base_url in candidates[:12]:
        if base_url in seen:
            continue
        seen.add(base_url)
        try:
            with urlopen_with_retry(f"{base_url}?f=pjson", timeout=25, retries=1) as resp:
                meta = json.loads(resp.read().decode("utf-8"))
            if "error" in meta:
                continue
            layers = meta.get("layers", [])
            layer_ids = [lyr["id"] for lyr in layers[:3]] if layers else [0]
            for lid in layer_ids:
                lyr_url = base_url if re.search(r"/\d+$", base_url) else f"{base_url}/{lid}"
                with urlopen_with_retry(f"{lyr_url}?f=pjson", timeout=25, retries=1) as resp:
                    lyr_meta = json.loads(resp.read().decode("utf-8"))
                if "error" in lyr_meta:
                    continue
                lyr_name = (lyr_meta.get("name") or "").upper()
                if any(term in lyr_name for term in exclude_terms):
                    continue

                fields = lyr_meta.get("fields", [])
                field_lookup = {f["name"].upper(): f for f in fields}
                route_field = _pick_field(
                    field_lookup,
                    ["RouteID", "ROUTE_ID", "ROUTE_NAME", "ROUTE", "RT_NAME", "FULL_ROUTE", "ROUTENAME"],
                )
                if not route_field:
                    continue

                year_fields = sorted(
                    [
                        (int(m.group(1)), f["name"])
                        for f in fields
                        for m in [re.match(r"^AADT_?((?:19|20)\d{2})$", f["name"], re.IGNORECASE)]
                        if m and int(m.group(1)) <= max_historical_yr
                    ]
                )
                if not year_fields:
                    year_fields = sorted(
                        [
                            (int(m.group(1)), f["name"])
                            for f in fields
                            for m in [re.match(r"^[FY]?((?:19|20)\d{2})$", f["name"], re.IGNORECASE)]
                            if m and int(m.group(1)) <= max_historical_yr
                        ]
                    )
                if not year_fields:
                    continue

                latest_yr = year_fields[-1][0]
                is_unrounded = 1 if "UNROUNDED" in title or "UNROUNDED" in lyr_url.upper() else 0
                score = (-priority, latest_yr, is_unrounded, len(year_fields))
                if best_match is None or score > best_match[0]:
                    best_match = (score, lyr_url, fields, year_fields)
        except Exception:
            continue

    if best_match:
        _, lyr_url, fields, year_fields = best_match
        return lyr_url, fields, year_fields

    raise RuntimeError("Could not locate an active UDOT AADT FeatureServer/MapServer layer.")


def _query_arcgis_features(lyr_url, where_clause, paginate=False):
    all_features = []
    offset = 0
    page_size = 2000

    for _ in range(10):
        query_params = {
            "where": where_clause,
            "outFields": "*",
            "returnGeometry": "false",
            "resultRecordCount": page_size,
            "f": "json",
        }
        if paginate and offset > 0:
            query_params["resultOffset"] = offset

        url = f"{lyr_url}/query?{urllib.parse.urlencode(query_params)}"
        with urlopen_with_retry(url, timeout=45, retries=2) as resp:
            data = json.loads(resp.read().decode("utf-8"))

        if "error" in data:
            raise RuntimeError(f"ArcGIS query error: {data['error']}")

        feats = data.get("features", [])
        all_features.extend(feats)
        if not paginate or not data.get("exceededTransferLimit") or not feats:
            break
        offset += len(feats)

    return all_features


def _extract_aadt_segment(attrs, route_field, beg_field, end_field, desc_field, year_fields):
    series = []
    for yr, fname in year_fields:
        val = safe_float(attrs.get(fname))
        if val is not None and val > 0:
            series.append({"date": str(yr), "value": int(round(val))})
    if not series:
        return None

    raw_rt = str(attrs.get(route_field, "")).strip().upper()
    cleaned = re.sub(r"[^A-Z0-9]", "", raw_rt)
    is_positive = not cleaned.endswith(("N", "NM"))
    beg_mp = safe_float(attrs.get(beg_field)) if beg_field else None
    end_mp = safe_float(attrs.get(end_field)) if end_field else None
    mid_mp = ((beg_mp + end_mp) / 2.0) if (beg_mp is not None and end_mp is not None) else beg_mp
    desc = str(attrs.get(desc_field) or "").strip() if desc_field else ""

    return {
        "route": raw_rt,
        "cleaned": cleaned,
        "is_positive": is_positive,
        "beg_mp": beg_mp,
        "end_mp": end_mp,
        "mid_mp": mid_mp,
        "desc": desc,
        "series": series,
    }


def _score_divide_candidate(seg):
    """Score Federal-Aid segments for North Ogden Divide / North Ogden Canyon Rd."""
    d = seg["desc"].upper()
    c = seg["cleaned"]
    score = 0

    if "3464" in c:
        score += 10
    if "NORTH OGDEN CANYON" in d or "N OGDEN CANYON" in d or "N. OGDEN CANYON" in d:
        score += 12
    if "NORTH OGDEN DIVIDE" in d or "N OGDEN DIVIDE" in d or "N. OGDEN DIVIDE" in d:
        score += 12
    if "DIVIDE" in d and ("OGDEN" in d or "LIBERTY" in d or "EDEN" in d or "WEBER" in d):
        score += 9
    if ("NORTH OGDEN" in d or "N OGDEN" in d) and ("LIBERTY" in d or "CANYON" in d or "PASS" in d or "SUMMIT" in d):
        score += 8
    if "LIBERTY" in d and "34" in c:
        score += 5
    if re.match(r"^(?:FA|CR|CO)?0*34\d{2}(?:P|PM|M)?$", c):
        score += 2
    return score


def fetch_udot_aadt():
    """Query UDOT AADT for SR-39 (Canyon & Monte Cristo), SR-167, North Ogden Divide, SR-158, and SR-226."""
    lyr_url, fields, year_fields = discover_udot_aadt_layer()
    field_lookup = {f["name"].upper(): f for f in fields}

    route_field = _pick_field(
        field_lookup,
        ["RouteID", "ROUTE_ID", "ROUTE_NAME", "ROUTE", "RT_NAME", "FULL_ROUTE", "ROUTENAME"],
    )
    beg_field = _pick_field(
        field_lookup,
        ["BeginPoint", "START_ACCUM", "BEG_MILEPO", "BEG_MP", "FROM_MEASURE", "BEGIN_MP", "START_MP"],
    )
    end_field = _pick_field(
        field_lookup,
        ["EndPoint", "END_ACCUM", "END_MILEPO", "END_MP", "TO_MEASURE", "STOP_MP"],
    )
    desc_field = _pick_field(
        field_lookup,
        ["DESC", "DESC_", "DESCRIPTION", "LOCATION", "STATION_DESC", "ROAD_NAME"],
    )

    if not route_field:
        raise RuntimeError(f"UDOT AADT layer missing route field: {lyr_url}")

    route_type = field_lookup[route_field.upper()].get("type", "")
    is_string_route = "String" in route_type
    if is_string_route:
        where_clause = " OR ".join([
            f"{route_field} LIKE '%39%'",
            f"{route_field} LIKE '%167%'",
            f"{route_field} LIKE '%158%'",
            f"{route_field} LIKE '%226%'",
            f"{route_field} LIKE '%3464%'",
        ])
    else:
        where_clause = f"{route_field} IN (39, 167, 158, 226, 3464)"

    print(
        f"Fetching UDOT AADT from {lyr_url} "
        f"(route={route_field}, mp={beg_field}/{end_field}, desc={desc_field}, latest={year_fields[-1][0]})...",
        flush=True,
    )

    features = []
    try:
        features = _query_arcgis_features(lyr_url, where_clause, paginate=True)
    except Exception as exc:
        print(f"  Targeted UDOT query failed ({exc}); retrying full table scan...", flush=True)

    if not features:
        features = _query_arcgis_features(lyr_url, "1=1", paginate=True)

    if not features:
        raise RuntimeError("UDOT AADT query returned 0 features.")

    by_route = {k: [] for k in OV_CORRIDORS}
    for feat in features:
        attrs = feat.get("attributes", {})
        seg = _extract_aadt_segment(attrs, route_field, beg_field, end_field, desc_field, year_fields)
        if not seg:
            continue

        m = re.match(r"^(?:SR|US|I|FA|CR|CO)?0*(39|167|158|226|3464)(P|PM|M|N|NM)?$", seg["cleaned"])
        if not m:
            continue
        code = m.group(1)
        if code == "39":
            by_route["39"].append(seg)
            by_route["39_upper"].append(seg)
        elif code == "3464":
            by_route["divide"].append(seg)
        else:
            by_route[code].append(seg)

    # Secondary discovery for North Ogden Divide if Route 3464 was renumbered in UDOT's table
    divide_diag_candidates = []
    if not by_route["divide"] and desc_field:
        print("  Route 3464 not found directly; searching UDOT descriptions for North Ogden Divide...", flush=True)
        desc_where = " OR ".join([
            f"{desc_field} LIKE '%DIVIDE%'",
            f"{desc_field} LIKE '%Divide%'",
            f"{desc_field} LIKE '%NORTH OGDEN%'",
            f"{desc_field} LIKE '%North Ogden%'",
            f"{desc_field} LIKE '%N OGDEN%'",
            f"{desc_field} LIKE '%N. OGDEN%'",
            f"{desc_field} LIKE '%LIBERTY%'",
            f"{desc_field} LIKE '%Liberty%'",
        ])
        try:
            extra_feats = _query_arcgis_features(lyr_url, desc_where, paginate=True)
            for feat in extra_feats:
                attrs = feat.get("attributes", {})
                seg = _extract_aadt_segment(attrs, route_field, beg_field, end_field, desc_field, year_fields)
                if not seg:
                    continue
                if re.match(r"^(?:SR|US|I)?0*(39|167|158|226)(P|PM|M|N|NM)?$", seg["cleaned"]):
                    continue
                if re.match(r"^(?:FA|CR|CO)?0*\d{4}(P|PM|M|N|NM)?$", seg["cleaned"]):
                    sc = _score_divide_candidate(seg)
                    divide_diag_candidates.append((sc, seg))
                    if sc >= 8:
                        by_route["divide"].append(seg)
        except Exception as exc:
            print(f"  North Ogden Divide description search note: {exc}", flush=True)

    selected = {}
    for rt_key, (target_mp, min_mp, max_mp, keywords) in OV_CORRIDORS.items():
        segs = by_route.get(rt_key, [])
        if not segs:
            continue

        pos_segs = [s for s in segs if s["is_positive"]] or segs
        if rt_key == "divide":
            best = max(
                pos_segs,
                key=lambda s: (
                    _score_divide_candidate(s),
                    1 if (s["mid_mp"] is not None and min_mp <= s["mid_mp"] <= max_mp) else 0,
                    -(abs(s["mid_mp"] - target_mp) if s["mid_mp"] is not None else 999),
                ),
            )
        else:
            in_window = [
                s for s in pos_segs
                if s["mid_mp"] is not None and min_mp <= s["mid_mp"] <= max_mp
            ]
            if in_window:
                best = min(in_window, key=lambda s: abs(s["mid_mp"] - target_mp))
            else:
                kw_matches = [
                    s for s in pos_segs
                    if any(kw in s["desc"].upper() for kw in keywords)
                ]
                pool = kw_matches or pos_segs
                with_mp = [s for s in pool if s["mid_mp"] is not None]
                best = min(with_mp, key=lambda s: abs(s["mid_mp"] - target_mp)) if with_mp else pool[0]

        latest = best["series"][-1]
        prev = best["series"][-2] if len(best["series"]) >= 2 else None
        if prev and prev["value"] > 0:
            yoy = (latest["value"] - prev["value"]) / prev["value"] * 100.0
            delta = f"{'+' if yoy > 0.05 else ''}{yoy:.1f}% YoY" if abs(yoy) > 0.05 else "Unchanged YoY"
            trend = "up" if yoy > 0.5 else ("down" if yoy < -0.5 else "flat")
        else:
            delta, trend = f"UDOT {latest['date']}", "flat"

        raw_aadt = latest["value"]
        has_mp = best["beg_mp"] is not None and best["end_mp"] is not None

        if rt_key == "divide":
            m_fa = re.search(r"(\d{4})", best["cleaned"])
            route_label = f"FA-{m_fa.group(1)}" if m_fa else best["route"]
            mp_part = (
                f"{route_label} MP {best['beg_mp']:.1f}–{best['end_mp']:.1f} ({latest['date']})"
                if has_mp
                else f"{route_label} ({latest['date']})"
            )
            display_aadt = raw_aadt
            aadt_str = f"{display_aadt:,} AADT"
            tile_delta = delta
            mp_note = f"(Annual Average Daily Traffic) • {mp_part}"
            chart_source_note = mp_part
            series_10yr = best["series"][-10:]
            log_tag = f"North Ogden Divide ({route_label})"
        elif rt_key == "39_upper":
            route_label = "SR-39"
            ratio = 365.0 / MONTE_CRISTO_OPEN_DAYS
            display_aadt = int(round(raw_aadt * ratio))
            mp_part = (
                f"MP {best['beg_mp']:.1f}–{best['end_mp']:.1f} ({latest['date']})"
                if has_mp
                else f"UDOT ({latest['date']})"
            )
            aadt_str = f"~{display_aadt:,} AADT"
            tile_delta = f"{delta} • 7-Mo Open Est."
            mp_note = (
                f"(Annual Average Daily Traffic) • Est. 7-month AADT (×365/210) based on UDOT's "
                f"{latest['date']} annual AADT ({raw_aadt:,}), which averages over the winter closure period • {mp_part}"
            )
            chart_source_note = (
                f"Est. 7-month AADT (×365/210) from UDOT annual AADT ({raw_aadt:,}), "
                f"which averages over the winter closure • {mp_part}"
            )
            series_10yr = [
                {"date": pt["date"], "value": int(round(pt["value"] * ratio))}
                for pt in best["series"][-10:]
            ]
            log_tag = f"SR-39 Monte Cristo (7-Mo Est. from {raw_aadt:,} annual)"
        else:
            route_label = f"SR-{rt_key}"
            mp_part = (
                f"MP {best['beg_mp']:.1f}–{best['end_mp']:.1f} ({latest['date']})"
                if has_mp
                else f"UDOT AADT ({latest['date']})"
            )
            display_aadt = raw_aadt
            aadt_str = f"{display_aadt:,} AADT"
            tile_delta = delta
            mp_note = f"(Annual Average Daily Traffic) • {mp_part}"
            chart_source_note = mp_part
            series_10yr = best["series"][-10:]
            log_tag = route_label

        selected[rt_key] = {
            "route_label": route_label,
            "latest_year": latest["date"],
            "aadt": display_aadt,
            "raw_aadt": raw_aadt,
            "aadt_str": aadt_str,
            "delta": delta,
            "tile_delta": tile_delta,
            "trend": trend,
            "mp_note": mp_note,
            "chart_source_note": chart_source_note,
            "desc": best["desc"],
            "series_10yr": series_10yr,
        }
        print(
            f"  ✓ {log_tag}: {display_aadt:,} AADT ({delta}) [{chart_source_note}] {best['desc']}",
            flush=True,
        )

    if "divide" not in selected:
        print("  ! North Ogden Divide (FA-3464) was not matched automatically.", flush=True)
        if divide_diag_candidates:
            divide_diag_candidates.sort(key=lambda x: x[0], reverse=True)
            print("  ! Candidate North Ogden / Liberty / Divide Federal-Aid segments found:", flush=True)
            for sc, seg in divide_diag_candidates[:12]:
                lat = seg["series"][-1]
                print(
                    f"      RouteID={seg['route']} | MP={seg['beg_mp']}–{seg['end_mp']} | "
                    f"{lat['date']}={lat['value']:,} | score={sc} | DESC={seg['desc']}",
                    flush=True,
                )

    return selected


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
    active_cnt, dom = None, None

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
        re_headline = ed_re.get(
            "headline",
            f"ZIP {TARGET_ZIP} Inventory Stands at {active_cnt:,} Listings ({valley_premium:.2f}x Weber County Median)",
        )
        re_paragraphs = ed_re.get(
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
        )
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
            re_headline = ed_re.get("headline", prev_re.get("headline", ""))
            re_paragraphs = ed_re.get("paragraphs", prev_re.get("paragraphs", []))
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
    ur_val = None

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
        emp_headline = ed_emp.get(
            "headline",
            f"Ogden-Clearfield Unemployment at {ur_val:.1f}% as Metro Payrolls Reach {nf_val:.1f}k",
        )
        emp_paragraphs = ed_emp.get(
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
        )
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
            emp_headline = ed_emp.get("headline", prev_emp.get("headline", ""))
            emp_paragraphs = ed_emp.get("paragraphs", prev_emp.get("paragraphs", []))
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
                    "across Eden, Liberty, and the surrounding valley."
                ),
                (
                    "Active license totals and monthly application figures are updated as Ogden Valley City "
                    "publishes new municipal records."
                ),
            ],
        ),
        "highlights": ed_lic.get(
            "highlights",
            [
                {"label": "Reporting Period", "value": ed_lic.get("period", "Pending release")},
                {"label": "Active STR Permits", "value": ed_lic.get("active_str", "—")},
                {"label": "Commercial Business Licenses", "value": ed_lic.get("commercial_active", "—")},
                {"label": "Home-Occupation Licenses", "value": ed_lic.get("home_occ_active", "—")},
                {"label": "STR Administration", "value": ed_lic.get("cap_notes", "Ogden Valley City")},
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
                {"label": "Tax Commission Period", "value": ed_tax.get("period", "Pending release")},
                {"label": "OVC Sales & Use Payout", "value": ed_tax.get("sales_tax_dist", "—")},
                {"label": "OVC Municipal TRT (1%)", "value": ed_tax.get("municipal_trt", "—")},
                {"label": "Huntsville Sales Tax Payout", "value": ed_tax.get("huntsville_sales_tax", "—")},
                {"label": "OVC Certified Property Rate", "value": ed_tax.get("property_tax_rate", "—")},
            ],
        ),
    }

    # =========================================================================
    # TAB 5: CANYON & PASS TRAFFIC COUNTS (UDOT LIVE AADT — 6 CORRIDORS)
    # =========================================================================
    prev_traf = prev_tabs.get("traffic", {})
    ed_traf = ed.get("traffic", {})
    udot_corridors = {}
    try:
        udot_corridors = fetch_udot_aadt()
    except Exception as exc:
        print(f"  Warning: UDOT live AADT fetch failed ({exc}); carrying forward prior traffic data.", flush=True)

    missing_state_routes = [r for r in ("39", "167", "158", "226", "39_upper") if r not in udot_corridors]
    if missing_state_routes:
        degraded_feeds.append("udot_aadt")

    def corridor_card(rt_key, label, match_hint, default_note, ed_val_key, ed_delta_key, ed_trend_key):
        live = udot_corridors.get(rt_key)
        if live:
            return {
                "label": label,
                "value": live["aadt_str"],
                "delta": live["tile_delta"],
                "trend": live["trend"],
                "note": live["mp_note"],
            }
        prev_c = get_prev_card(prev_traf, label_contains=match_hint)
        if prev_c:
            return prev_c
        return {
            "label": label,
            "value": ed_traf.get(ed_val_key, "—"),
            "delta": ed_traf.get(ed_delta_key, "UDOT AADT"),
            "trend": ed_traf.get(ed_trend_key, "flat"),
            "note": f"(Annual Average Daily Traffic) • {default_note}",
        }

    def corridor_highlight(rt_key, label, match_hint, ed_val_key):
        live = udot_corridors.get(rt_key)
        if live:
            if rt_key == "39_upper":
                return {
                    "label": f"{label} ({live['latest_year']})",
                    "value": f"~{live['aadt']:,} (UDOT annual: {live['raw_aadt']:,})",
                }
            return {
                "label": f"{label} ({live['latest_year']})",
                "value": f"{live['aadt']:,} ({live['delta']})",
            }
        prev_h = get_prev_highlight(prev_traf, match_hint)
        if prev_h:
            return prev_h
        return {"label": label, "value": ed_traf.get(ed_val_key, "—")}

    sr39 = udot_corridors.get("39")
    sr167 = udot_corridors.get("167")
    divide = udot_corridors.get("divide")
    sr158 = udot_corridors.get("158")
    sr226 = udot_corridors.get("226")
    sr39_upper = udot_corridors.get("39_upper")
    aadt_year = (sr39 or sr167 or divide or sr158 or sr226 or sr39_upper or {}).get("latest_year", "latest")

    if sr39 and sr167:
        if divide:
            combined_gateway = sr39["aadt"] + sr167["aadt"] + divide["aadt"]
            default_traf_headline = (
                f"Valley Gateways Carry {combined_gateway:,} Vehicles Daily Across "
                f"Ogden Canyon, Trappers Loop & North Ogden Divide ({aadt_year} AADT)"
            )
            p1_traf = (
                f"UDOT's {aadt_year} Annual Average Daily Traffic (AADT) dataset recorded "
                f"{sr39['aadt']:,} vehicles per day through Ogden Canyon on SR-39 ({sr39['delta']}), "
                f"{sr167['aadt']:,} vehicles per day along Trappers Loop on SR-167 ({sr167['delta']}), "
                f"and {divide['aadt']:,} vehicles per day over North Ogden Divide ({divide['route_label']}, "
                f"{divide['delta']})—a combined {combined_gateway:,} daily vehicle trips across Ogden "
                f"Valley's three primary year-round access corridors."
            )
            combined_hl = {"label": "Combined 3-Gateway Flow", "value": f"{combined_gateway:,} / day"}
        else:
            combined_gateway = sr39["aadt"] + sr167["aadt"]
            default_traf_headline = (
                f"Ogden Canyon ({sr39['aadt']:,}) & Trappers Loop ({sr167['aadt']:,}) "
                f"Carry {combined_gateway:,} Vehicles Daily ({aadt_year} AADT)"
            )
            p1_traf = (
                f"UDOT's {aadt_year} Annual Average Daily Traffic (AADT) dataset recorded "
                f"{sr39['aadt']:,} vehicles per day through Ogden Canyon on SR-39 ({sr39['delta']}) "
                f"and {sr167['aadt']:,} vehicles per day along Trappers Loop on SR-167 ({sr167['delta']}), "
                f"accounting for {combined_gateway:,} combined daily vehicle trips across Ogden Valley's "
                f"two primary state highway gateways."
            )
            combined_hl = {"label": "Combined Gateway Flow", "value": f"{combined_gateway:,} / day"}

        p2_parts = []
        if sr158 and sr226:
            p2_parts.append(
                f"Resort corridor volumes measured {sr158['aadt']:,} AADT on Powder Mountain Road "
                f"(SR-158, {sr158['delta']}) and {sr226['aadt']:,} AADT on Snowbasin Road "
                f"(SR-226, {sr226['delta']})."
            )
        elif sr158:
            p2_parts.append(
                f"Powder Mountain Road (SR-158) recorded {sr158['aadt']:,} AADT ({sr158['delta']})."
            )
        elif sr226:
            p2_parts.append(
                f"Snowbasin Road (SR-226) recorded {sr226['aadt']:,} AADT ({sr226['delta']})."
            )

        if sr39_upper:
            p2_parts.append(
                f"Upper SR-39 over Monte Cristo carries an estimated 7-month open-season AADT of "
                f"{sr39_upper['aadt']:,} vehicles per day ({sr39_upper['delta']}), calculated by "
                f"ratioing UDOT's {sr39_upper['latest_year']} annual AADT ({sr39_upper['raw_aadt']:,}) "
                f"by 365/210 to account for the roughly 5-month winter closure period included in the "
                f"annualized figure. While Monte Cristo (MP 37–56) is closed each winter, non-resident "
                f"Valley access concentrates through Ogden Canyon, Trappers Loop, and North Ogden Divide."
            )
        else:
            p2_parts.append(
                "Upper Monte Cristo Highway (SR-39 east of Huntsville) closes seasonally each winter, "
                "concentrating all non-resident Valley access through Ogden Canyon, Trappers Loop, and North Ogden Divide."
            )
        default_traf_paragraphs = [p1_traf, " ".join(p2_parts)]
        aadt_year_int = int(aadt_year) if str(aadt_year).isdigit() else 0
        if aadt_year_int < 2025:
            default_traf_paragraphs.append(
                "UDOT's 2025 Annual Average Daily Traffic (AADT) data is currently pending release. "
                "Annual traffic counts are finalized after statewide seasonal adjustments and federal "
                "reporting reviews are completed, and this dashboard will automatically update to "
                "2025 figures once UDOT publishes the new dataset."
            )
    else:
        default_traf_headline = prev_traf.get(
            "headline",
            "Canyon & Mountain Pass Traffic Volumes (SR-39, SR-167, Divide, SR-158, SR-226 & Monte Cristo)",
        )
        default_traf_paragraphs = prev_traf.get(
            "paragraphs",
            [
                (
                    "UDOT Annual Average Daily Traffic (AADT) datasets measure vehicle inflow across Ogden "
                    "Valley's primary corridors: Ogden Canyon (SR-39), Trappers Loop (SR-167), North Ogden "
                    "Divide (North Ogden Canyon Rd), Powder Mountain Road (SR-158), Snowbasin Road (SR-226), "
                    "and seasonal Monte Cristo Highway (upper SR-39)."
                ),
                (
                    "Upper Monte Cristo Highway (SR-39 east of Huntsville) closes seasonally each winter, "
                    "concentrating non-resident Valley access through Ogden Canyon, Trappers Loop, and North Ogden Divide."
                ),
            ],
        )
        combined_hl = get_prev_highlight(prev_traf, "combined") or {
            "label": "Combined Gateway Flow",
            "value": "—",
        }

    tab_traffic = {
        "sources": [
            {
                "label": "Utah Department of Transportation (UDOT Traffic Statistics)",
                "url": "https://connect.udot.utah.gov/business/traffic-data/traffic-statistics/",
            },
        ],
        "cards": [
            corridor_card("39",       "SR-39 Ogden Canyon",   "Ogden Canyon",       "Primary canyon gateway",     "sr39_aadt",       "sr39_delta",       "sr39_trend"),
            corridor_card("167",      "SR-167 Trappers Loop", "SR-167",             "I-84 / Mountain Green link", "sr167_aadt",      "sr167_delta",      "sr167_trend"),
            corridor_card("divide",   "North Ogden Divide",   "North Ogden Divide", "North Ogden Canyon Rd",      "divide_aadt",     "divide_delta",     "divide_trend"),
            corridor_card("158",      "SR-158 Powder Mtn Rd", "SR-158",             "Eden to Powder Mountain",    "sr158_aadt",      "sr158_delta",      "sr158_trend"),
            corridor_card("226",      "SR-226 Snowbasin Rd",  "SR-226",             "Trappers Loop to Snowbasin", "sr226_aadt",      "sr226_delta",      "sr226_trend"),
            corridor_card("39_upper", "SR-39 Monte Cristo",   "Monte Cristo",       "Est. 7-month AADT (×365/210) based on annual UDOT AADT averaging over winter closure • MP 37.0–56.0", "sr39_upper_aadt", "sr39_upper_delta", "sr39_upper_trend"),
        ],
        "headline": ed_traf.get("headline", default_traf_headline),
        "paragraphs": ed_traf.get("paragraphs", default_traf_paragraphs),
        "highlights": [
            corridor_highlight("39",       "SR-39 Ogden Canyon",            "Ogden Canyon",       "sr39_aadt"),
            corridor_highlight("167",      "SR-167 Trappers Loop",          "SR-167",             "sr167_aadt"),
            corridor_highlight("divide",   "North Ogden Divide",            "North Ogden Divide", "divide_aadt"),
            corridor_highlight("158",      "SR-158 Powder Mtn Rd",          "SR-158",             "sr158_aadt"),
            corridor_highlight("226",      "SR-226 Snowbasin Rd",           "SR-226",             "sr226_aadt"),
            corridor_highlight("39_upper", "SR-39 Monte Cristo (7-Mo Est.)", "Monte Cristo",      "sr39_upper_aadt"),
            combined_hl,
        ],
    }

    if sr39 and len(sr39["series_10yr"]) >= 2:
        tab_traffic["chart"] = {
            "title": "SR-39 Ogden Canyon Daily Traffic (10-Yr AADT)",
            "series": sr39["series_10yr"],
            "color": "#3b5fc0",
            "format": "vpd",
            "source": {
                "label": f"UDOT AADT ({sr39['chart_source_note']})",
                "url": "https://connect.udot.utah.gov/business/traffic-data/traffic-statistics/",
            },
        }
    elif get_prev_chart(prev_traf, "chart"):
        tab_traffic["chart"] = get_prev_chart(prev_traf, "chart")

    if sr167 and len(sr167["series_10yr"]) >= 2:
        tab_traffic["chart2"] = {
            "title": "SR-167 Trappers Loop Daily Traffic (10-Yr AADT)",
            "series": sr167["series_10yr"],
            "color": "#2e7d32",
            "format": "vpd",
            "source": {
                "label": f"UDOT AADT ({sr167['chart_source_note']})",
                "url": "https://connect.udot.utah.gov/business/traffic-data/traffic-statistics/",
            },
        }
    elif get_prev_chart(prev_traf, "chart2"):
        tab_traffic["chart2"] = get_prev_chart(prev_traf, "chart2")

    if divide and len(divide["series_10yr"]) >= 2:
        tab_traffic["chart3"] = {
            "title": "North Ogden Divide Daily Traffic (10-Yr AADT)",
            "series": divide["series_10yr"],
            "color": "#6d3ea8",
            "format": "vpd",
            "source": {
                "label": f"UDOT AADT ({divide['chart_source_note']})",
                "url": "https://connect.udot.utah.gov/business/traffic-data/traffic-statistics/",
            },
        }
    elif get_prev_chart(prev_traf, "chart3"):
        tab_traffic["chart3"] = get_prev_chart(prev_traf, "chart3")

    if sr39_upper and len(sr39_upper["series_10yr"]) >= 2:
        tab_traffic["chart4"] = {
            "title": "SR-39 Monte Cristo Daily Traffic (10-Yr Est. 7-Mo AADT)",
            "series": sr39_upper["series_10yr"],
            "color": "#b45309",
            "format": "vpd",
            "source": {
                "label": f"UDOT AADT — {sr39_upper['chart_source_note']}",
                "url": "https://connect.udot.utah.gov/business/traffic-data/traffic-statistics/",
            },
        }
    elif get_prev_chart(prev_traf, "chart4"):
        tab_traffic["chart4"] = get_prev_chart(prev_traf, "chart4")

    # =========================================================================
    # TAB 6: SNOWPACK, PINEVIEW RESERVOIR & UTAH WATER RESOURCES / WATER RIGHTS
    # =========================================================================
    prev_water = prev_tabs.get("water", {})
    ed_water = ed.get("water", {})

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

    sf_ok = False
    sf_ogden_cfs = 0.0
    try:
        usgs_map = fetch_usgs_daily("10137500")
        sf_pts = usgs_map.get("10137500:00060", [])
        if sf_pts:
            _, sf_ogden_cfs = sf_pts[-1]
            sf_ok = True
    except Exception as exc:
        print(f"  Warning: USGS SF Ogden River fetch failed ({exc}); carrying forward prior data.", flush=True)
    if not sf_ok:
        degraded_feeds.append("usgs_sf_ogden")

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
                "value": ed_water.get("pineview_af", "—"),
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
        "sources": [
            {"label": "NRCS SNOTEL (#332 & #634)", "url": "https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=332"},
            {"label": "USBR / Utah Div. of Water Resources", "url": "https://water.utah.gov/reservoirlevels/"},
            {"label": "USGS / Utah Div. of Water Rights", "url": "https://waterrights.utah.gov/"},
        ],
        "cards": [pv_card, ben_card, mc_card, sf_card],
        "headline": ed_water.get(
            "headline",
            "Ogden Valley Snowpack, Pineview Reservoir & Watershed Accounting",
        ),
        "paragraphs": ed_water.get("paragraphs", default_water_paragraphs),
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
            {"label": "Div. Water Resources Outlook", "value": ed_water.get("dwre_outlook", "Weber Basin Supply Report")},
            {"label": "Div. Water Rights Accounting", "value": ed_water.get("dwri_accounting", "Ogden River Distribution System")},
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

    # =========================================================================
    # ASSEMBLE COMPLETE MULTI-TAB PAYLOAD
    # =========================================================================
    if ed.get("takeaway"):
        takeaway_text = ed["takeaway"]
    elif re_core_ok and emp_core_ok and pv_ok:
        takeaway_text = (
            f"ZIP {TARGET_ZIP} active inventory sits at {active_cnt:,} listings ({dom} median days on market) "
            f"while regional unemployment holds at {ur_val:.1f}% and Pineview Reservoir stands at {pv_pct_cap:.1f}% capacity."
        )
    elif prev_data.get("takeaway"):
        takeaway_text = prev_data["takeaway"]
    else:
        takeaway_text = (
            "Ogden Valley's local economy reflects seasonal shifts in residential inventory, regional metro "
            "employment, canyon traffic volumes, and Weber Basin water supply."
        )

    prev_meta = prev_data.get("_meta", {})
    last_full_success_utc = (
        now_utc.isoformat()
        if not degraded_feeds
        else prev_meta.get("last_full_success_utc", "")
    )

    payload = {
        "updated": now_str,
        "subtitle": ed.get("subtitle", "Ogden Valley City & Weber Basin Economic Indicators"),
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
            "traffic": tab_traffic,
            "water": tab_water,
        },
        "takeaway": takeaway_text,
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

    if degraded_feeds:
        print(
            f"Updated {OUTPUT_FILE} with carried-forward fallback data for: {', '.join(degraded_feeds)}.",
            flush=True,
        )
    else:
        print(f"Updated {OUTPUT_FILE} cleanly across all 6 tabs.", flush=True)


if __name__ == "__main__":
    main()
