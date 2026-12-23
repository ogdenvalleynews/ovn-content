import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

OUTPUT_FILE = "ovn-traffic-aadt.json"
EDITORIAL_OVERRIDE_FILE = "ovn-economy-editorial.json"

# Retry schedules that skip automatically if the Monday primary run succeeded cleanly
RETRY_CRONS = {"5 14 * * 1", "5 13 * * 2"}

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

MONTE_CRISTO_OPEN_DAYS = 210.0  # ~7 months open; ratio = 365 / 210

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
    event_name = os.environ.get("GITHUB_EVENT_NAME", "").strip()
    event_schedule = os.environ.get("GITHUB_EVENT_SCHEDULE", "").strip()
    if event_name != "schedule" or event_schedule not in RETRY_CRONS:
        return False

    meta = prev_data.get("_meta", {})
    degraded = meta.get("degraded_feeds") or []
    last_ok_str = meta.get("last_full_success_utc", "")
    if degraded or not last_ok_str:
        return False

    try:
        last_ok = datetime.fromisoformat(last_ok_str.replace("Z", "+00:00"))
    except ValueError:
        return False

    monday_window_start = (now_utc - timedelta(days=now_utc.weekday())).replace(
        hour=12, minute=0, second=0, microsecond=0
    )
    if last_ok >= monday_window_start:
        print(f"Skipping retry run ({event_schedule}): clean update already completed at {last_ok_str}.", flush=True)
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
                    if _score_divide_candidate(seg) >= 8:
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

    return selected


def main():
    now_utc = datetime.now(timezone.utc)
    prev_data = load_json_if_exists(OUTPUT_FILE)
    prev_traf = prev_data.get("tab", {})

    if should_skip_retry_run(prev_data, now_utc):
        return

    ed = load_json_if_exists(EDITORIAL_OVERRIDE_FILE)
    ed_traf = ed.get("traffic", {})
    now_str = now_utc.strftime("%B %d, %Y").replace(" 0", " ")
    degraded_feeds = []

    udot_corridors = {}
    try:
        udot_corridors = fetch_udot_aadt()
    except Exception as exc:
        print(f"  Warning: UDOT live AADT fetch failed ({exc}); carrying forward prior traffic data.", flush=True)

    missing_state_routes = [r for r in ("39", "167", "158", "226", "39_upper") if r not in udot_corridors]
    if missing_state_routes:
        degraded_feeds.append("udot_aadt")
    if not udot_corridors and not prev_traf:
        raise RuntimeError("UDOT AADT fetch failed with no prior data to fall back to.")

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
            p2_parts.append(f"Powder Mountain Road (SR-158) recorded {sr158['aadt']:,} AADT ({sr158['delta']}).")
        elif sr226:
            p2_parts.append(f"Snowbasin Road (SR-226) recorded {sr226['aadt']:,} AADT ({sr226['delta']}).")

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
            ],
        )
        combined_hl = get_prev_highlight(prev_traf, "combined") or {"label": "Combined Gateway Flow", "value": "—"}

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
        "headline": ed_traf.get("headline") or default_traf_headline,
        "paragraphs": ed_traf.get("paragraphs") or default_traf_paragraphs,
        "takeaway": (ed_traf.get("takeaway") or "").strip(),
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
        "tab": tab_traffic,
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    if degraded_feeds:
        print(f"Updated {OUTPUT_FILE} with carried-forward fallback data for: {', '.join(degraded_feeds)}.", flush=True)
    else:
        print(f"Updated {OUTPUT_FILE} cleanly across all 6 corridors.", flush=True)


if __name__ == "__main__":
    main()