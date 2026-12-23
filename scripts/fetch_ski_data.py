import html
import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

UDOT_API_KEY = os.environ.get("UDOT_API_KEY", "").strip()
TOMTOM_API_KEY = os.environ.get("TOMTOM_API_KEY", "").strip()
UDOT_BASE = "https://www.udottraffic.utah.gov/api/v2/get"
TOMTOM_FLOW_BASE = "https://api.tomtom.com/traffic/services/4/flowSegmentData/relative0/10/json"
SNOTEL_BASE = "https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data"
NWS_HEADERS = {
    "User-Agent": "(ogdenvalleynews.com, contact@ogdenvalleynews.com)",
    "Accept": "application/geo+json",
}

# Bounding box covering Ogden Valley, Ogden Canyon, Weber Canyon, and North Ogden Divide
BBOX = {"min_lat": 41.12, "max_lat": 41.45, "min_lon": -112.02, "max_lon": -111.60}

# Key Ogden Valley & approach corridors for TomTom Flow Segment Data (8 calls per run)
TOMTOM_CORRIDORS = [
    {"id": "ogden_canyon", "name": "Ogden Canyon (SR-39)", "lat": 41.2425, "lon": -111.8835},
    {"id": "trappers_loop", "name": "Trappers Loop (SR-167)", "lat": 41.1865, "lon": -111.8255},
    {"id": "north_ogden_divide", "name": "North Ogden Divide", "lat": 41.3450, "lon": -111.9300},
    {"id": "huntsville_sr39", "name": "Huntsville (SR-39)", "lat": 41.2610, "lon": -111.7710},
    {"id": "eden_sr158", "name": "Eden / Powder Mtn Rd (SR-158)", "lat": 41.3265, "lon": -111.8125},
    {"id": "i84_weber_canyon", "name": "I-84 Weber Canyon", "lat": 41.1380, "lon": -111.8350},
    {"id": "i15_12th_st", "name": "I-15 Ogden (12th St)", "lat": 41.2445, "lon": -112.0110},
    {"id": "i15_2700_n", "name": "I-15 Pleasant View (2700 N)", "lat": 41.3075, "lon": -112.0125},
]

# UDOT Cameras for route map
REQUIRED_CCTV_IDS = {
    "177630", "178584", "178027", "179250",
    "179778", "177560", "180009", "178367", "179622",
    "178202", "179479", "178954", "178920",
    "179759", "179677",
    "177583", "179879", "179625", "178351",
}

# Required VMS signs (matched by roadway + milepost in Name/Roadway)
REQUIRED_VMS_SIGNS = [
    ("I-80", "170.44"),  # I-80 WB @ Echo Canyon / Rest Stop / MP 170.44, SU
    ("I-15", "348.23"),  # I-15 SB @ 1800 N / Harrisville Rd / MP 348.23, FRW
    ("I-15", "340.76"),  # I-15 NB @ 4000 S / MP 340.76, RDL
]

# Target corridors and keywords
CORRIDOR_KEYWORDS = [
    "SR-39", "SR-158", "SR-226", "SR-167", "I-84", "I-15", "I-80",
    "OGDEN CANYON", "POWDER MOUNTAIN", "SNOWBASIN",
    "TRAPPERS LOOP", "NORTH OGDEN", "HUNTSVILLE", "EDEN", "WEBER CANYON",
    "ECHO CANYON", "STATE ST",
]

RESORTS = {
    "snowbasin": {"name": "Snowbasin", "lat": 41.2160, "lon": -111.8569},
    "powder_mountain": {"name": "Powder Mountain", "lat": 41.3790, "lon": -111.7803},
    "nordic_valley": {"name": "Nordic Valley", "lat": 41.3106, "lon": -111.8648},
    "ogden_nordic": {"name": "Ogden Nordic", "lat": 41.3660, "lon": -111.9110},
}

SNOTEL_STATIONS = {
    "ben_lomond_peak": {
        "triplet": "332:UT:SNTL",
        "name": "Ben Lomond Peak",
        "elevation_ft": 7690,
        "reference_for": "Snowbasin / Nordic Valley",
    },
    "monte_cristo": {
        "triplet": "634:UT:SNTL",
        "name": "Monte Cristo",
        "elevation_ft": 8960,
        "reference_for": "Powder Mountain / Upper Valley",
    },
}

PWS_STATIONS = ["KUTEDEN87", "KUTHUNTS42", "KUTLIBER12", "KUTEDEN88", "KUTEDEN21", "KUTOGDEN335"]

SKI_UTAH_SLUGS = {
    "snowbasin": "snowbasin",
    "powder_mountain": "powder-mountain",
    "nordic_valley": "nordic-valley",
}

RESORT_WEATHER_URLS = {
    "powder_mountain": "https://powdermountain.com/api/header-conditions",
    "nordic_valley": "https://www.nordicvalley.ski/wp-content/uploads/sites/10/m-json/weather.json",
}

SNOWBASIN_REPORT_URL = "https://www.snowbasin.com/the-mountain/mountain-report/"
POWDER_MOUNTAIN_CONDITIONS_URL = "https://powdermountain.com/conditions"
POWDER_MOUNTAIN_API_URL = "https://powdermountain.com/api/header-conditions"
NORDIC_VALLEY_REPORT_URL = "https://www.nordicvalley.ski/nordic-valley-weather-conditions-webcams/"
OGDEN_NORDIC_REPORT_URL = "https://nordic-pulse.com/ski-areas/US/UT/Ogden-Nordic"

SNOWBASIN_CONDITIONS_RE = re.compile(
    r"\b("
    r"Heavy Snow|Light Snow|Snow Showers|Snowing|Snow|Flurries|"
    r"Partly Cloudy|Mostly Cloudy|Partly Sunny|Mostly Sunny|"
    r"Mostly Clear|Clear|Sunny|Cloudy|Overcast|Fog|Windy|Rain|Mixed"
    r")\b",
    re.IGNORECASE,
)

# Manual overrides for all 4 resorts.
# Leave any field as None to use the automatic live feed.
MANUAL_RESORT_OVERRIDES = {
    "snowbasin": {
        "status": None,
        "projected_opening": None,
        "snow_24h": None,
        "base_depth": None,
        "season_total": None,
        "lifts_open": None,
    },
    "powder_mountain": {
        "status": None,
        "projected_opening": None,
        "snow_24h": None,
        "base_depth": None,
        "season_total": None,
        "lifts_open": None,
    },
    "nordic_valley": {
        "status": None,
        "projected_opening": None,
        "snow_24h": None,
        "base_depth": None,
        "season_total": None,
        "lifts_open": None,
    },
    "ogden_nordic": {
        "status": None,
        "projected_opening": None,
        "snow_24h": None,
        "base_depth": None,
        "season_total": None,
        "lifts_open": None,
    },
}


def _build_session():
    """Create a shared requests session with automatic retries for transient API errors."""
    s = requests.Session()
    retry = Retry(
        total=2,
        backoff_factor=1.5,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["GET"],
    )
    adapter = HTTPAdapter(max_retries=retry)
    s.mount("https://", adapter)
    s.mount("http://", adapter)
    return s


SESSION = _build_session()


def load_previous_data(path="ovn-ski-data.json"):
    """Load the existing JSON payload so transient API failures don't blank out the dashboard."""
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def in_valley_bbox(lat, lon):
    try:
        lat, lon = float(lat), float(lon)
        return BBOX["min_lat"] <= lat <= BBOX["max_lat"] and BBOX["min_lon"] <= lon <= BBOX["max_lon"]
    except (TypeError, ValueError):
        return False


def matches_corridor(text):
    upper = (text or "").upper()
    return any(kw in upper for kw in CORRIDOR_KEYWORDS)


def fetch_udot(endpoint):
    if not UDOT_API_KEY:
        print(f"Skipping UDOT {endpoint}: UDOT_API_KEY not set.")
        return []
    url = f"{UDOT_BASE}/{endpoint}"
    try:
        resp = SESSION.get(url, params={"key": UDOT_API_KEY, "format": "json"}, timeout=20)
        resp.raise_for_status()
        data = resp.json()
        if not isinstance(data, list):
            print(f"UDOT {endpoint} unexpected payload type: {type(data).__name__}")
            return []
        return data
    except Exception as e:
        print(f"UDOT {endpoint} error: {e}")
        return []
    finally:
        time.sleep(1)  # Respect UDOT 10 calls / 60s throttle


def get_udot_data():
    raw_cams = fetch_udot("cameras")
    cameras = []
    for c in raw_cams:
        loc = f"{c.get('Location', '')} {c.get('Roadway', '')}"
        views = c.get("Views") or []

        matched_view = None
        cctv_id = None
        for v in views:
            v_url = v.get("Url", "")
            m = re.search(r"/Cctv/(\d+)", v_url, re.IGNORECASE)
            if m and m.group(1) in REQUIRED_CCTV_IDS:
                matched_view = v
                cctv_id = m.group(1)
                break

        if not matched_view:
            img_url = views[0].get("Url") if views else c.get("Url", "")
            m = re.search(r"/Cctv/(\d+)", img_url or "", re.IGNORECASE)
            cctv_id = m.group(1) if m else None
        else:
            img_url = matched_view.get("Url", "")

        is_required = cctv_id in REQUIRED_CCTV_IDS
        if img_url and (is_required or in_valley_bbox(c.get("Latitude"), c.get("Longitude")) or matches_corridor(loc)):
            cameras.append({
                "id": c.get("Id"),
                "cctv_id": cctv_id,
                "name": c.get("Location") or c.get("Roadway"),
                "roadway": c.get("Roadway", ""),
                "url": img_url,
                "lat": c.get("Latitude"),
                "lon": c.get("Longitude"),
            })

    raw_signs = fetch_udot("messagesigns")
    signs = []
    for s in raw_signs:
        loc = f"{s.get('Name', '')} {s.get('Roadway', '')}"
        upper_loc = loc.upper()
        is_required_vms = any(rw in upper_loc and mp in upper_loc for rw, mp in REQUIRED_VMS_SIGNS)

        if is_required_vms or in_valley_bbox(s.get("Latitude"), s.get("Longitude")) or matches_corridor(loc):
            messages = s.get("Messages") or []
            if messages or is_required_vms:
                signs.append({
                    "name": s.get("Name"),
                    "roadway": s.get("Roadway", ""),
                    "messages": messages if messages else ["No active message"],
                    "lat": s.get("Latitude"),
                    "lon": s.get("Longitude"),
                })

    raw_rwis = fetch_udot("weatherstations")
    rwis = []
    for w in raw_rwis:
        loc = f"{w.get('StationName', '')} {w.get('Roadway', '')}"
        if in_valley_bbox(w.get("Latitude"), w.get("Longitude")) or matches_corridor(loc):
            rwis.append({
                "station": w.get("StationName"),
                "roadway": w.get("Roadway", ""),
                "lat": w.get("Latitude"),
                "lon": w.get("Longitude"),
                "air_temp": w.get("AirTemperature"),
                "surface_temp": w.get("SurfaceTemp"),
                "surface_status": w.get("SurfaceStatus"),
                "wind_speed": w.get("WindSpeedAvg"),
                "wind_gust": w.get("WindSpeedGust"),
            })

    raw_roads = fetch_udot("roadconditions")
    roads = []
    for r in raw_roads:
        name = r.get("RoadwayName") or r.get("Roadway") or ""
        desc = f"{name} {r.get('RoadCondition') or r.get('Condition') or ''} {r.get('Restriction') or ''}"
        polyline = r.get("EncodedPolyline") or ""
        if polyline and (matches_corridor(desc) or any(k in name.upper() for k in ("I-80", "I-84", "I-15", "SR-39", "SR-158", "SR-167", "SR-226"))):
            roads.append({
                "roadway": name,
                "condition": r.get("RoadCondition") or r.get("Condition") or "Clear",
                "weather": r.get("WeatherCondition") or "",
                "restriction": r.get("Restriction") or "None",
                "polyline": polyline,
            })

    raw_plows = fetch_udot("servicevehicles")
    print(f"UDOT servicevehicles returned {len(raw_plows)} statewide vehicles.")
    plows = []
    for p in raw_plows:
        lat, lon = p.get("Latitude"), p.get("Longitude")
        bearing = p.get("Bearing") if p.get("Bearing") is not None else p.get("Heading")

        if lat is None or lon is None:
            states = p.get("States") or []
            if states:
                latest = states[-1]
                lat = latest.get("Latitude") or latest.get("Lat")
                lon = latest.get("Longitude") or latest.get("Lng") or latest.get("Lon")
                if bearing is None:
                    bearing = latest.get("Bearing") or latest.get("Heading")

        try:
            f_lat, f_lon = float(lat), float(lon)
        except (TypeError, ValueError):
            continue

        if 40.95 <= f_lat <= 41.45 and -112.05 <= f_lon <= -111.40:
            plows.append({
                "id": p.get("Id") or p.get("FleetId") or p.get("Name"),
                "name": p.get("Name") or f"UDOT Plow {p.get('Id', '')}".strip(),
                "lat": f_lat,
                "lon": f_lon,
                "bearing": bearing,
                "last_updated": p.get("LastUpdated"),
            })
    print(f"Matched {len(plows)} active plows in Ogden Valley / approach corridors.")

    # UDOT Traffic Events (accidents, closures, construction, lane restrictions)
    raw_events = fetch_udot("event")
    events = []
    for ev in raw_events:
        lat, lon = ev.get("Latitude"), ev.get("Longitude")
        roadway = ev.get("RoadwayName") or ev.get("Roadway") or ""
        desc = ev.get("Description") or ev.get("Comment") or ""
        if in_valley_bbox(lat, lon) or matches_corridor(f"{roadway} {desc}"):
            try:
                f_lat, f_lon = float(lat), float(lon)
            except (TypeError, ValueError):
                f_lat, f_lon = None, None
            events.append({
                "id": ev.get("ID") or ev.get("Id"),
                "type": ev.get("EventType") or "Incident",
                "subtype": ev.get("EventSubType") or "",
                "roadway": roadway,
                "direction": ev.get("DirectionOfTravel") or "",
                "description": desc,
                "severity": ev.get("Severity") or "",
                "is_full_closure": bool(ev.get("IsFullClosure")),
                "lat": f_lat,
                "lon": f_lon,
                "last_updated": ev.get("LastUpdated"),
            })
    print(f"Matched {len(events)} UDOT traffic events in Ogden Valley / approach corridors.")

    # UDOT Travel Alerts
    raw_alerts = fetch_udot("alerts")
    alerts = []
    for al in raw_alerts:
        msg = al.get("Message") or ""
        regions = al.get("Regions") or []
        regions_str = " ".join(str(r) for r in regions) if isinstance(regions, list) else str(regions)
        combined = f"{msg} {regions_str}".upper()
        if any(kw in combined for kw in ("REGION 1", "WEBER", "OGDEN", "SNOWBASIN", "POWDER", "SR-39", "SR-158", "SR-167", "I-84", "I-15")):
            alerts.append({
                "id": al.get("Id") or al.get("ID"),
                "message": msg,
                "high_importance": bool(al.get("HighImportance")),
            })
    print(f"Matched {len(alerts)} UDOT travel alerts.")

    return {
        "cameras": cameras,
        "signs": signs,
        "rwis": rwis,
        "roads": roads,
        "plows": plows,
        "events": events,
        "alerts": alerts,
    }


def get_tomtom_traffic_flow():
    """Fetch live TomTom Flow Segment Data for key Ogden Valley corridors."""
    if not TOMTOM_API_KEY:
        print("Skipping TomTom flow: TOMTOM_API_KEY not set.")
        return []

    segments = []
    for corr in TOMTOM_CORRIDORS:
        params = {
            "point": f"{corr['lat']},{corr['lon']}",
            "unit": "MPH",
            "key": TOMTOM_API_KEY,
        }
        try:
            resp = SESSION.get(TOMTOM_FLOW_BASE, params=params, timeout=15)
            resp.raise_for_status()
            fsd = resp.json().get("flowSegmentData") or {}
            coords_raw = (fsd.get("coordinates") or {}).get("coordinate") or []
            coords = [
                [round(float(c["latitude"]), 5), round(float(c["longitude"]), 5)]
                for c in coords_raw
                if "latitude" in c and "longitude" in c
            ]
            if not coords:
                continue
            segments.append({
                "id": corr["id"],
                "name": corr["name"],
                "current_speed": fsd.get("currentSpeed"),
                "free_flow_speed": fsd.get("freeFlowSpeed"),
                "current_travel_time": fsd.get("currentTravelTime"),
                "free_flow_travel_time": fsd.get("freeFlowTravelTime"),
                "confidence": fsd.get("confidence"),
                "road_closure": bool(fsd.get("roadClosure")),
                "coordinates": coords,
            })
        except Exception as e:
            print(f"TomTom flow error ({corr['id']}): {e}")
    print(f"Fetched {len(segments)}/{len(TOMTOM_CORRIDORS)} TomTom traffic flow corridors.")
    return segments


def get_nws_resort_weather():
    weather = {}
    for key, info in RESORTS.items():
        try:
            pt_url = f"https://api.weather.gov/points/{info['lat']},{info['lon']}"
            pt_resp = SESSION.get(pt_url, headers=NWS_HEADERS, timeout=15)
            pt_resp.raise_for_status()
            forecast_url = pt_resp.json()["properties"]["forecast"]

            fc_resp = SESSION.get(forecast_url, headers=NWS_HEADERS, timeout=15)
            fc_resp.raise_for_status()
            periods = fc_resp.json()["properties"]["periods"][:14]

            weather[key] = {
                "name": info["name"],
                "current_period": periods[0] if periods else None,
                "upcoming": [
                    {
                        "name": p["name"],
                        "temp": p["temperature"],
                        "unit": p["temperatureUnit"],
                        "wind": p["windSpeed"],
                        "short": p["shortForecast"],
                        "detail": p["detailedForecast"],
                    }
                    for p in periods
                ],
            }
        except Exception as e:
            print(f"NWS error for {key}: {e}")
            weather[key] = {"name": info["name"], "error": str(e)}

    alerts = []
    try:
        al_resp = SESSION.get(
            "https://api.weather.gov/alerts/active",
            params={"point": "41.3005,-111.8124"},
            headers=NWS_HEADERS,
            timeout=15,
        )
        al_resp.raise_for_status()
        for f in al_resp.json().get("features", []):
            props = f.get("properties", {})
            alerts.append({
                "event": props.get("event"),
                "headline": props.get("headline"),
                "severity": props.get("severity"),
                "expires": props.get("expires"),
            })
    except Exception as e:
        print(f"NWS alerts error: {e}")

    return {"resorts": weather, "alerts": alerts}


def get_snotel_data():
    """Fetch hourly (with daily fallback) Snow Depth (SNWD), SWE (WTEQ), and Temp (TOBS)."""
    now_utc = datetime.now(timezone.utc)
    begin_date = (now_utc - timedelta(days=2)).strftime("%Y-%m-%d")
    end_date = now_utc.strftime("%Y-%m-%d")

    triplets = ",".join(s["triplet"] for s in SNOTEL_STATIONS.values())

    def fetch_duration(duration):
        params = {
            "stationTriplets": triplets,
            "elements": "SNWD,WTEQ,TOBS",
            "duration": duration,
            "beginDate": begin_date,
            "endDate": end_date,
        }
        resp = SESSION.get(SNOTEL_BASE, params=params, timeout=25)
        resp.raise_for_status()
        return resp.json()

    results = {}
    try:
        raw_stations = fetch_duration("HOURLY")
        if not raw_stations:
            raw_stations = fetch_duration("DAILY")

        by_triplet = {item.get("stationTriplet"): item.get("data", []) for item in raw_stations}

        for key, meta in SNOTEL_STATIONS.items():
            series_list = by_triplet.get(meta["triplet"], [])
            parsed = {}
            for s in series_list:
                code = s.get("stationElement", {}).get("elementCode")
                vals = [v for v in s.get("values", []) if v.get("value") is not None]
                parsed[code] = vals

            snwd_vals = parsed.get("SNWD", [])
            wteq_vals = parsed.get("WTEQ", [])
            tobs_vals = parsed.get("TOBS", [])

            latest_depth = snwd_vals[-1]["value"] if snwd_vals else None
            latest_time = snwd_vals[-1]["date"] if snwd_vals else None

            snow_24h = None
            if len(snwd_vals) >= 2:
                idx_24h = max(0, len(snwd_vals) - 25)
                prior_depth = snwd_vals[idx_24h]["value"]
                snow_24h = max(0, round(latest_depth - prior_depth, 1))

            results[key] = {
                "name": meta["name"],
                "triplet": meta["triplet"],
                "elevation_ft": meta["elevation_ft"],
                "reference_for": meta["reference_for"],
                "snow_depth_in": latest_depth,
                "snow_24h_in": snow_24h,
                "swe_in": wteq_vals[-1]["value"] if wteq_vals else None,
                "temp_f": tobs_vals[-1]["value"] if tobs_vals else None,
                "observed_at": latest_time,
            }
    except Exception as e:
        print(f"SNOTEL fetch error: {e}")
        results["error"] = str(e)

    return results


def _normalize_fraction(val):
    """Normalize lift/trail strings like '1 of 8' or '1 / 8' into '1/8'."""
    if not val:
        return None
    s = str(val).strip()
    m = re.search(r"(\d+)\s*(?:/|of)\s*(\d+)", s, re.IGNORECASE)
    if m:
        return f"{int(m.group(1))}/{int(m.group(2))}"
    return s


def _parse_open_count(val):
    """Extract the leading open count integer from strings like '1/8' or '2 of 9', or None."""
    if val is None:
        return None
    m = re.match(r"^\s*(\d+)", str(val))
    return int(m.group(1)) if m else None


def _parse_total_count(val):
    """Extract the denominator total integer from strings like '1/8', or None."""
    if val is None:
        return None
    m = re.search(r"(?:/|of)\s*(\d+)", str(val), re.IGNORECASE)
    return int(m.group(1)) if m else None


def _parse_snow_num(val):
    """Extract a clean numeric snowfall string (e.g. '13' or '13.5') from API/HTML values."""
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return str(int(val)) if float(val).is_integer() else str(round(float(val), 1))
    m = re.search(r"\d+(?:\.\d+)?", str(val))
    return m.group(0) if m else None


def _is_future_date_str(date_str):
    """Return True if a parsed opening date string (e.g. 'December 12, 2026') is in the future."""
    if not date_str:
        return False
    s = re.sub(r"\s+", " ", str(date_str).strip())
    today = datetime.now(timezone.utc).date()
    for fmt in ("%B %d, %Y", "%b %d, %Y", "%B %d %Y", "%b %d %Y"):
        try:
            return datetime.strptime(s, fmt).date() > today
        except ValueError:
            pass
    for fmt in ("%B %d", "%b %d"):
        try:
            dt = datetime.strptime(s, fmt).replace(year=today.year).date()
            return dt > today
        except ValueError:
            pass
    return True


def _extract_powder_mountain_from_json(data):
    """Extract snow totals, lift/trail counts, and open status from Powder Mountain JSON data."""
    if not isinstance(data, (dict, list)):
        return {}

    lifts_open = None
    runs_open = None
    explicit_status = None

    # 1. Look for scalar lift fraction or separate open/total counts
    raw_lifts = _find_first_key(data, {
        "lifts_open", "liftsopen", "open_lifts", "openlifts", "lifts_open_count", "openliftcount",
    })
    raw_lifts_total = _find_first_key(data, {
        "lifts_total", "liftstotal", "total_lifts", "totallifts", "lift_count", "liftcount",
    })
    if raw_lifts is not None:
        s = str(raw_lifts).strip()
        if re.search(r"\d+\s*(?:/|of)\s*\d+", s, re.IGNORECASE):
            lifts_open = _normalize_fraction(s)
        elif re.match(r"^\d+$", s):
            if raw_lifts_total is not None and re.match(r"^\d+$", str(raw_lifts_total).strip()):
                lifts_open = f"{int(s)}/{int(str(raw_lifts_total).strip())}"
            else:
                lifts_open = s

    # 2. Look for lift arrays (e.g. lifts: [{name: ..., status: "open"}, ...])
    def find_status_list(obj, list_keys):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k.lower() in list_keys and isinstance(v, list) and v and isinstance(v[0], dict):
                    return v
                found = find_status_list(v, list_keys)
                if found is not None:
                    return found
        elif isinstance(obj, list):
            for item in obj:
                found = find_status_list(item, list_keys)
                if found is not None:
                    return found
        return None

    if not lifts_open:
        lift_objs = find_status_list(data, {"lifts", "chairlifts", "lift_statuses", "liftstatuses"})
        if lift_objs:
            open_n = 0
            valid_n = 0
            for lf in lift_objs:
                st = lf.get("status") or lf.get("state") or lf.get("liftStatus") or lf.get("isOpen")
                if st is None:
                    continue
                valid_n += 1
                if st is True or str(st).strip().lower() in ("open", "operating", "on hold", "scheduled"):
                    if str(st).strip().lower() in ("open", "operating") or st is True:
                        open_n += 1
            if valid_n > 0:
                lifts_open = f"{open_n}/{valid_n}"

    # 3. Trails / runs open
    raw_runs = _find_first_key(data, {
        "runs_open", "runsopen", "open_runs", "openruns",
        "trails_open", "trailsopen", "open_trails", "opentrails",
    })
    raw_runs_total = _find_first_key(data, {
        "runs_total", "runstotal", "total_runs", "totalruns",
        "trails_total", "trailstotal", "total_trails", "totaltrails",
    })
    if raw_runs is not None:
        s = str(raw_runs).strip()
        if re.search(r"\d+\s*(?:/|of)\s*\d+", s, re.IGNORECASE):
            runs_open = _normalize_fraction(s)
        elif re.match(r"^\d+$", s):
            if raw_runs_total is not None and re.match(r"^\d+$", str(raw_runs_total).strip()):
                runs_open = f"{int(s)}/{int(str(raw_runs_total).strip())}"
            else:
                runs_open = s

    # 4. Snowfall metrics
    snow_24h = _parse_snow_num(_find_first_key(data, {
        "snow_24h", "snow24h", "snow_24", "snow24", "snow24hr", "snow_24hr",
        "snowfall_24h", "snowfall24h", "snowfall24", "past_24", "past24",
        "last24", "last_24", "new_snow", "newsnow", "snow_overnight", "overnight_snow",
    }))
    base_depth = _parse_snow_num(_find_first_key(data, {
        "base_depth", "basedepth", "base", "snow_base", "snowbase", "base_snow", "basesnow",
    }))
    season_total = _parse_snow_num(_find_first_key(data, {
        "season_total", "seasontotal", "season", "snow_season", "snowseason",
        "ytd", "year_to_date", "yeartodate", "season_snowfall", "seasonsnowfall",
    }))

    # 5. Explicit resort open/closed flag or status string
    raw_is_open = _find_first_key(data, {"is_open", "isopen", "resort_open", "resortopen", "mountain_open", "mountainopen"})
    if isinstance(raw_is_open, bool):
        explicit_status = "Open" if raw_is_open else "Closed"
    else:
        raw_status = _find_first_key(data, {
            "resort_status", "resortstatus", "mountain_status", "mountainstatus",
            "operating_status", "operatingstatus", "operations_status", "operationsstatus",
        })
        if raw_status is not None:
            low = str(raw_status).strip().lower()
            if low in ("open", "operating", "open daily", "now open") or low.startswith("open"):
                explicit_status = "Open"
            elif low in ("closed", "closed for the season") or low.startswith("closed"):
                explicit_status = "Closed"

    return {
        "status": explicit_status,
        "snow_24h": snow_24h,
        "base_depth": base_depth,
        "season_total": season_total,
        "lifts_open": lifts_open,
        "runs_open": runs_open,
    }


def fetch_snowbasin_direct_report():
    """Scrape live lifts, trails, and snow totals directly from Snowbasin's Mountain Report."""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9",
    }
    try:
        resp = SESSION.get(SNOWBASIN_REPORT_URL, headers=headers, timeout=20)
        resp.raise_for_status()
    except Exception as e:
        print(f"Snowbasin direct report error: {e}")
        return None

    cleaned = re.sub(
        r"<(script|style|noscript)\b[^>]*>.*?</\1>",
        " ",
        resp.text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    text = html.unescape(re.sub(r"<[^>]+>", " ", cleaned))
    text = re.sub(r"\s+", " ", text).strip()

    def grab(pattern):
        m = re.search(pattern, text, re.IGNORECASE)
        return m.group(1).strip() if m else None

    lifts = (
        grab(r"(\d+\s*/\s*[1-9]\d*)\s*Lifts\s*Open")
        or grab(r"Lifts\s*Open\s*(\d+\s*/\s*[1-9]\d*)")
        or grab(r"(\d+\s*/\s*13)\b")
    )
    runs = (
        grab(r"(\d+\s*/\s*[1-9]\d*)\s*Trails\s*Open")
        or grab(r"Trails\s*Open\s*(\d+\s*/\s*[1-9]\d*)")
    )
    snow_24h = grab(r"24\s*hours?\s*(\d+)\s*[\"”']") or grab(r"(\d+)\s*[\"”']\s*24\s*hours?")
    base_depth = grab(r"Base\s*(\d+)\s*[\"”']") or grab(r"(\d+)\s*[\"”']\s*Base")
    season_total = grab(r"Season\s*(\d+)\s*[\"”']") or grab(r"(\d+)\s*[\"”']\s*Season")

    if not any([lifts, base_depth, season_total]):
        return None

    status = None
    if lifts:
        open_count = _parse_open_count(lifts)
        status = "Open" if (open_count and open_count > 0) else "Closed"

    return {
        "status": status,
        "projected_opening": None,
        "snow_24h": snow_24h,
        "base_depth": base_depth,
        "season_total": season_total,
        "lifts_open": _normalize_fraction(lifts),
        "runs_open": _normalize_fraction(runs),
        "source_url": SNOWBASIN_REPORT_URL,
    }


def fetch_powder_mountain_direct_report():
    """Fetch snow totals, lifts, and open status from Powder Mountain's API and conditions page."""
    browser_headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9",
    }

    api_parsed = {}
    try:
        api_resp = SESSION.get(
            POWDER_MOUNTAIN_API_URL,
            params={"nocache": int(time.time())},
            headers={**browser_headers, "Accept": "application/json, text/plain, */*"},
            timeout=20,
        )
        if api_resp.ok:
            api_parsed = _extract_powder_mountain_from_json(api_resp.json())
    except Exception as e:
        print(f"Powder Mountain API conditions error: {e}")

    html_raw = ""
    next_parsed = {}
    try:
        resp = SESSION.get(POWDER_MOUNTAIN_CONDITIONS_URL, headers=browser_headers, timeout=20)
        resp.raise_for_status()
        html_raw = resp.text

        # Check embedded Next.js / JSON state before stripping <script> tags
        next_m = re.search(
            r'<script[^>]+id="__NEXT_DATA__"[^>]*>(.*?)</script>',
            html_raw,
            flags=re.IGNORECASE | re.DOTALL,
        )
        if next_m:
            try:
                next_parsed = _extract_powder_mountain_from_json(json.loads(next_m.group(1)))
            except Exception:
                pass
    except Exception as e:
        print(f"Powder Mountain direct report error: {e}")

    cleaned = re.sub(
        r"<(script|style|noscript)\b[^>]*>.*?</\1>",
        " ",
        html_raw,
        flags=re.IGNORECASE | re.DOTALL,
    )
    text = html.unescape(re.sub(r"<[^>]+>", " ", cleaned))
    text = re.sub(r"\s+", " ", text).strip()

    def grab(pattern):
        m = re.search(pattern, text, re.IGNORECASE)
        return m.group(1).strip() if m else None

    lifts_html = (
        grab(r"Lifts?\s*Open[\s:\-]*(\d+\s*(?:/|of)\s*[1-9]\d*)")
        or grab(r"(\d+\s*(?:/|of)\s*[1-9]\d*)\s*Lifts?(?:\s*Open)?")
        or grab(r"Open\s*Lifts?[\s:\-]*(\d+\s*(?:/|of)\s*[1-9]\d*)")
    )
    runs_html = (
        grab(r"(?:Trails?|Runs?)\s*Open[\s:\-]*(\d+\s*(?:/|of)\s*[1-9]\d*)")
        or grab(r"(\d+\s*(?:/|of)\s*[1-9]\d*)\s*(?:Trails?|Runs?)(?:\s*Open)?")
    )
    snow_24h_html = (
        grab(r"24\s*(?:HR|Hour)s?\s*(?:Snowfall|Snow)?[\s:\-]*(\d+)\s*[\"”']?")
        or grab(r"Past\s*24\s*HR[\s:\-]*(\d+)\s*[\"”']?")
        or grab(r"(\d+)\s*[\"”']\s*24\s*(?:HR|Hour)s?")
    )
    base_depth_html = (
        grab(r"Base\s*Depth[\s:\-]*(\d+)\s*[\"”']?")
        or grab(r"(\d+)\s*[\"”']\s*Base\s*Depth")
    )
    season_total_html = (
        grab(r"(?:Current\s*Season|Season\s*Total|Year\s*to\s*Date)[\s:\-]*(\d+)\s*[\"”']?")
        or grab(r"(\d+)\s*[\"”']\s*(?:Season\s*Total|Current\s*Season)")
    )
    projected_opening = (
        grab(r"(?:opens\s+to\s+everyone\s+for\s+the\s+season\s+on|opening\s+day\s*(?:is|:)?)\s*([A-Za-z]+\s+\d{1,2}(?:,\s*\d{4})?)")
        or grab(r"On\s+([A-Za-z]+\s+\d{1,2},\s*\d{4}),\s*Powder\s+Mountain\s+opens")
    )
    if projected_opening and not _is_future_date_str(projected_opening):
        projected_opening = None

    lifts = _normalize_fraction(api_parsed.get("lifts_open") or next_parsed.get("lifts_open") or lifts_html)
    runs = _normalize_fraction(api_parsed.get("runs_open") or next_parsed.get("runs_open") or runs_html)
    snow_24h = api_parsed.get("snow_24h") or next_parsed.get("snow_24h") or snow_24h_html
    base_depth = api_parsed.get("base_depth") or next_parsed.get("base_depth") or base_depth_html
    season_total = api_parsed.get("season_total") or next_parsed.get("season_total") or season_total_html

    if not any([lifts, runs, snow_24h, base_depth, season_total, projected_opening, api_parsed.get("status"), next_parsed.get("status")]):
        return None

    lift_open_n = _parse_open_count(lifts)
    lift_total_n = _parse_total_count(lifts)
    run_open_n = _parse_open_count(runs)

    # Only mark "Closed" when we have a positive closed signal (e.g. 0/N lifts or explicit closed flag).
    # Leaving status=None when indeterminate allows Ski Utah's live Open status to be preserved on merge.
    status = None
    if (lift_open_n is not None and lift_open_n > 0) or (run_open_n is not None and run_open_n > 0):
        status = "Open"
    elif api_parsed.get("status") == "Open" or next_parsed.get("status") == "Open":
        status = "Open"
    elif re.search(r"\b(now\s+open|open\s+daily|open\s+for\s+the\s+season|lifts\s+are\s+open)\b", text, re.IGNORECASE):
        status = "Open"
    elif lift_open_n == 0 and lift_total_n and lift_total_n > 0:
        status = "Closed"
    elif api_parsed.get("status") == "Closed" or next_parsed.get("status") == "Closed":
        status = "Closed"
    elif re.search(r"\b(currently\s+closed|closed\s+for\s+the\s+season)\b", text, re.IGNORECASE):
        status = "Closed"

    if status == "Open":
        projected_opening = None

    return {
        "status": status,
        "projected_opening": projected_opening,
        "snow_24h": snow_24h,
        "base_depth": base_depth,
        "season_total": season_total,
        "lifts_open": lifts,
        "runs_open": runs,
        "source_url": POWDER_MOUNTAIN_CONDITIONS_URL,
    }


def fetch_nordic_valley_direct_report():
    """Scrape snow totals, lifts, trails, and opening date directly from nordicvalley.ski."""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9",
    }
    try:
        resp = SESSION.get(NORDIC_VALLEY_REPORT_URL, headers=headers, timeout=20)
        resp.raise_for_status()
    except Exception as e:
        print(f"Nordic Valley direct report error: {e}")
        return None

    cleaned = re.sub(
        r"<(script|style|noscript)\b[^>]*>.*?</\1>",
        " ",
        resp.text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    text = html.unescape(re.sub(r"<[^>]+>", " ", cleaned))
    text = re.sub(r"\s+", " ", text).strip()

    def grab(pattern):
        m = re.search(pattern, text, re.IGNORECASE)
        return m.group(1).strip() if m else None

    snow_24h = grab(r"(\d+(?:\.\d+)?)\s*[\"”″']\s*24\s*Hr")
    base_depth = grab(r"(\d+(?:\.\d+)?)\s*[\"”″']\s*Base\s*Depth")
    season_total = grab(r"(\d+(?:\.\d+)?)\s*[\"”″']\s*Season\s*Total")

    lifts_raw = (
        grab(r"(\d+\s*/\s*\d+)\s*Lifts?\s*Open")
        or grab(r"(\d+)\s*Lifts?\s*Open")
    )
    runs_raw = (
        grab(r"(\d+\s*/\s*\d+)\s*Trails?\s*Open")
        or grab(r"(\d+)\s*Trails?\s*Open")
    )
    projected_opening = grab(
        r"scheduled\s+opening\s+day\s+is\s+(?:[A-Za-z]+,\s*)?([A-Za-z]+\s+\d{1,2}(?:,\s*\d{4})?)"
    )

    if not any([lifts_raw, base_depth, season_total, projected_opening]):
        return None

    lifts_open = None
    open_count = 0
    if lifts_raw:
        clean_lifts = lifts_raw.replace(" ", "")
        if "/" in clean_lifts:
            lifts_open = clean_lifts
            open_count = int(clean_lifts.split("/")[0])
        else:
            open_count = int(clean_lifts)
            lifts_open = f"{open_count}/5"

    if re.search(r"currently\s+closed", text, re.IGNORECASE):
        status = "Closed"
    elif open_count > 0:
        status = "Open"
    elif lifts_raw:
        status = "Closed"
    else:
        status = None

    if status == "Open":
        projected_opening = None

    return {
        "status": status,
        "projected_opening": projected_opening,
        "snow_24h": snow_24h,
        "base_depth": base_depth,
        "season_total": season_total,
        "lifts_open": lifts_open if status == "Open" else None,
        "runs_open": runs_raw.replace(" ", "") if runs_raw else None,
        "source_url": NORDIC_VALLEY_REPORT_URL,
    }


def fetch_ogden_nordic_direct_report():
    """Scrape trail status and groomed count/km directly from Ogden Nordic's Nordic Pulse page."""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9",
    }
    try:
        resp = SESSION.get(OGDEN_NORDIC_REPORT_URL, headers=headers, timeout=20)
        resp.raise_for_status()
    except Exception as e:
        print(f"Ogden Nordic direct report error: {e}")
        return None

    cleaned = re.sub(
        r"<(script|style|noscript)\b[^>]*>.*?</\1>",
        " ",
        resp.text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    text = html.unescape(re.sub(r"<[^>]+>", " ", cleaned))
    text = re.sub(r"\s+", " ", text).strip()

    km_matches = [float(x) for x in re.findall(r"\b(\d+(?:\.\d+)?)\s*km\b", text, re.IGNORECASE)]
    groomed_hits = len(re.findall(r"\b(?:Groomed|Trackset|Packed)\b", text, re.IGNORECASE))
    open_hits = len(re.findall(r"\bOpen\b", text, re.IGNORECASE))
    closed_all = bool(re.search(r"\b(?:Closed\s+for\s+the\s+season|All\s+trails\s+closed)\b", text, re.IGNORECASE))

    km_summary = re.search(r"(\d+(?:\.\d+)?)\s*km\s*(?:Groomed|Open)", text, re.IGNORECASE)

    if not km_matches and not km_summary and not groomed_hits:
        return None

    status = "Open" if (not closed_all and (km_summary or open_hits > 0 or groomed_hits > 2)) else "Closed"

    trails_display = None
    if km_summary:
        trails_display = f"{km_summary.group(1)} km"
    elif status == "Open" and km_matches:
        trails_display = f"{round(sum(km_matches), 1)} km"

    return {
        "status": status,
        "projected_opening": None,
        "snow_24h": None,
        "base_depth": None,
        "season_total": None,
        "lifts_open": trails_display,
        "runs_open": None,
        "source_url": OGDEN_NORDIC_REPORT_URL,
    }


def _merge_resort_report(base, direct):
    """Merge a direct resort scrape onto Ski Utah's report without clobbering valid Open/lift data."""
    if not direct:
        return base
    if not base or base.get("error"):
        merged = dict(direct)
        if not merged.get("status"):
            open_n = _parse_open_count(merged.get("lifts_open")) or _parse_open_count(merged.get("runs_open")) or 0
            merged["status"] = "Open" if open_n > 0 else "Closed"
        if merged.get("status") == "Open":
            merged["projected_opening"] = None
        return merged

    merged = dict(base)
    for field in ("snow_24h", "base_depth", "season_total", "lifts_open", "runs_open", "source_url"):
        val = direct.get(field)
        if val not in (None, "", "--"):
            merged[field] = val

    direct_status = direct.get("status")
    base_status = base.get("status")
    merged_lift_open = _parse_open_count(merged.get("lifts_open"))
    merged_run_open = _parse_open_count(merged.get("runs_open"))
    direct_lift_open = _parse_open_count(direct.get("lifts_open"))
    direct_lift_total = _parse_total_count(direct.get("lifts_open"))

    if direct_status == "Open" or (merged_lift_open is not None and merged_lift_open > 0) or (merged_run_open is not None and merged_run_open > 0):
        merged["status"] = "Open"
    elif direct_status == "Closed" and (direct_lift_open == 0 and direct_lift_total and direct_lift_total > 0):
        # Direct report explicitly confirmed 0/N lifts open
        merged["status"] = "Closed"
    elif base_status == "Open":
        # Preserve Ski Utah's Open status if direct scrape had no lift/status data
        merged["status"] = "Open"
    elif direct_status:
        merged["status"] = direct_status
    else:
        merged["status"] = base_status or "Closed"

    if merged["status"] == "Open":
        merged["projected_opening"] = None
    elif direct.get("projected_opening"):
        merged["projected_opening"] = direct["projected_opening"]

    return merged


def get_resort_snow_reports():
    """Fetch snow stats, open/closed status, and projected opening dates from Ski Utah, then apply direct & manual overrides."""
    reports = {}
    headers = {"User-Agent": "Mozilla/5.0 (compatible; OgdenValleyNewsBot/1.0)"}

    for key, slug in SKI_UTAH_SLUGS.items():
        report_url = f"https://www.skiutah.com/members/{slug}/snowreport"
        info_url = f"https://www.skiutah.com/members/{slug}/"
        try:
            resp = SESSION.get(report_url, headers=headers, timeout=20)
            resp.raise_for_status()
            cleaned_su = re.sub(
                r"<(script|style|noscript)\b[^>]*>.*?</\1>",
                " ",
                resp.text,
                flags=re.IGNORECASE | re.DOTALL,
            )
            text = html.unescape(re.sub(r"<[^>]+>", " ", cleaned_su))
            text = re.sub(r"\s+", " ", text).strip()

            def grab(pattern, src=text):
                m = re.search(pattern, src, re.IGNORECASE)
                return m.group(1).strip() if m else None

            lifts = _normalize_fraction(
                grab(r"(\d+\s*/\s*[1-9]\d*)\s+lifts?\s*open")
                or grab(r"lifts?\s*open\s*[:\-]?\s*(\d+\s*/\s*[1-9]\d*)")
                or grab(r"(\d+\s*of\s*[1-9]\d*)\s+lifts?")
            )
            runs = _normalize_fraction(
                grab(r"(\d+\s*/\s*[1-9]\d*)\s+(?:runs?|trails?)(?:\s*open)?")
                or grab(r"(?:runs?|trails?)\s*open\s*[:\-]?\s*(\d+\s*/\s*[1-9]\d*)")
            )

            projected_opening = None
            try:
                info_resp = SESSION.get(info_url, headers=headers, timeout=15)
                if info_resp.ok:
                    cleaned_info = re.sub(
                        r"<(script|style|noscript)\b[^>]*>.*?</\1>",
                        " ",
                        info_resp.text,
                        flags=re.IGNORECASE | re.DOTALL,
                    )
                    info_text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", cleaned_info)))
                    projected_opening = (
                        grab(r"Winter\s+open\s+([A-Za-z]+\s+\d{1,2},\s*\d{4})", info_text)
                        or grab(r"Anticipated\s+Winter\s+Opening\s+Date\s*:\s*([A-Za-z]+\s+\d{1,2},\s*\d{4})", info_text)
                    )
                    if projected_opening and not _is_future_date_str(projected_opening):
                        projected_opening = None
            except Exception:
                pass

            lift_open_n = _parse_open_count(lifts)
            run_open_n = _parse_open_count(runs)
            status = "Closed"
            if (lift_open_n is not None and lift_open_n > 0) or (run_open_n is not None and run_open_n > 0):
                status = "Open"
            elif re.search(r"\b(resort\s+is\s+open|open\s+daily|now\s+open)\b", text, re.IGNORECASE):
                status = "Open"

            if status == "Open":
                projected_opening = None

            reports[key] = {
                "status": status,
                "projected_opening": projected_opening,
                "snow_24h": grab(r"Past 24 HR\s+(\d+)\s*[\"”']?"),
                "base_depth": grab(r"base depth\s+(\d+)\s*[\"”']?"),
                "season_total": grab(r"year to date\s+(\d+)\s*[\"”']?"),
                "lifts_open": lifts,
                "runs_open": runs,
                "source_url": report_url,
            }
        except Exception as e:
            print(f"Ski Utah report error for {key}: {e}")
            reports[key] = {"status": "Closed", "error": str(e), "source_url": report_url}

    sb_direct = fetch_snowbasin_direct_report()
    if sb_direct:
        reports["snowbasin"] = _merge_resort_report(reports.get("snowbasin"), sb_direct)

    pm_direct = fetch_powder_mountain_direct_report()
    if pm_direct:
        reports["powder_mountain"] = _merge_resort_report(reports.get("powder_mountain"), pm_direct)

    nv_direct = fetch_nordic_valley_direct_report()
    if nv_direct:
        reports["nordic_valley"] = _merge_resort_report(reports.get("nordic_valley"), nv_direct)

    on_direct = fetch_ogden_nordic_direct_report()
    if on_direct:
        reports["ogden_nordic"] = on_direct

    for key, overrides in MANUAL_RESORT_OVERRIDES.items():
        base = reports.get(key, {
            "status": "Closed",
            "projected_opening": None,
            "snow_24h": None,
            "base_depth": None,
            "season_total": None,
            "lifts_open": None,
            "runs_open": None,
            "source_url": "https://www.ogdennordic.com/" if key == "ogden_nordic" else None,
        })
        for field, val in overrides.items():
            if val is not None:
                base[field] = val
        if overrides.get("status") == "Closed" and overrides.get("lifts_open") is None:
            base["lifts_open"] = None
        if base.get("status") == "Open":
            base["projected_opening"] = None
        reports[key] = base
        print(
            f"Snow report [{key}]: status={base.get('status')}, "
            f"lifts={base.get('lifts_open')}, 24h={base.get('snow_24h')}, "
            f"base={base.get('base_depth')}, season={base.get('season_total')}"
        )

    return reports


def _find_first_key(obj, target_keys):
    """Recursively search dicts/lists for the first non-empty value matching any key."""
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k.lower() in target_keys and v not in (None, "", "--"):
                val_str = str(v).strip().lower()
                if (
                    not isinstance(v, (dict, list))
                    and "powered by" not in val_str
                    and not val_str.startswith(("http://", "https://"))
                ):
                    return v
        for v in obj.values():
            found = _find_first_key(v, target_keys)
            if found is not None:
                return found
    elif isinstance(obj, list):
        for item in obj:
            found = _find_first_key(item, target_keys)
            if found is not None:
                return found
    return None


def _parse_temp(val):
    if isinstance(val, (int, float)):
        return int(round(val))
    if isinstance(val, str):
        m = re.search(r"-?\d+", val)
        if m:
            return int(m.group(0))
    return None


def fetch_snowbasin_weather():
    """Scrape Snowbasin's live Mid Mountain (or Base) weather from mountain-report/."""
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9",
    }

    try:
        resp = SESSION.get(SNOWBASIN_REPORT_URL, headers=headers, timeout=20)
        resp.raise_for_status()
    except Exception as e:
        print(f"Snowbasin weather request error: {e}")
        return None

    cleaned = re.sub(
        r"<(script|style|noscript)\b[^>]*>.*?</\1>",
        " ",
        resp.text,
        flags=re.IGNORECASE | re.DOTALL,
    )
    text = html.unescape(re.sub(r"<[^>]+>", " ", cleaned))
    text = re.sub(r"\s+", " ", text).strip()

    anchor = re.search(r"\bMid[\s\-]?Mountain\b", text, re.IGNORECASE)
    if not anchor:
        anchor = re.search(r"\bBase(?:\s+Area)?\b", text, re.IGNORECASE)

    window = text[anchor.start() : anchor.start() + 350] if anchor else text[:1500]

    temp_f = None
    temp_match = re.search(r"(-?\d{1,3})\s*°\s*F?", window)
    if temp_match:
        temp_f = int(temp_match.group(1))

    wind = None
    wind_match = re.search(
        r"(\d{1,3}(?:\s*-\s*\d{1,3})?\s*mph(?:\s+[NSEW]{1,3})?)",
        window,
        re.IGNORECASE,
    )
    if wind_match:
        wind = wind_match.group(1).strip()

    condition = None
    cond_match = SNOWBASIN_CONDITIONS_RE.search(window)
    if cond_match:
        condition = cond_match.group(1).title()

    if temp_f is None:
        print(f"Snowbasin weather parsed no temp. Sample window: {window[:250]}")
        return None

    return {
        "temp_f": temp_f,
        "condition": condition,
        "wind": wind,
        "source_url": SNOWBASIN_REPORT_URL,
    }


def get_resort_current_weather():
    """Fetch current temp, condition, and wind from resort JSON endpoints and Snowbasin's report."""
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
    }
    results = {}

    for key, url in RESORT_WEATHER_URLS.items():
        try:
            resp = SESSION.get(url, params={"nocache": int(time.time())}, headers=headers, timeout=20)
            resp.raise_for_status()
            data = resp.json()

            raw_temp = _find_first_key(data, {
                "temp", "temp_f", "tempf", "temperature", "current_temp",
                "currenttemp", "current_temperature", "base_temp", "basetemp", "air_temp"
            })
            temp_f = _parse_temp(raw_temp)

            condition = _find_first_key(data, {
                "current_weather", "day_forecast", "condition", "conditions",
                "weather", "weather_condition", "weather_text", "weathertext",
                "current_condition", "currentcondition", "sky", "sky_condition",
                "sky_text", "short_forecast", "shortforecast", "phrase",
                "forecast", "description", "summary", "text"
            })
            if condition:
                cond_str = str(condition).strip()
                if "-" in cond_str or "_" in cond_str:
                    cond_str = cond_str.replace("-", " ").replace("_", " ").title()
            else:
                cond_str = None

            wind = _find_first_key(data, {
                "wind", "wind_speed", "windspeed", "wind_mph", "wind_desc", "wind_text"
            })

            if temp_f is not None:
                results[key] = {
                    "temp_f": temp_f,
                    "condition": cond_str,
                    "wind": str(wind).strip() if wind else None,
                    "source_url": url,
                }
            else:
                top_keys = list(data.keys()) if isinstance(data, dict) else type(data).__name__
                print(f"Resort JSON ({key}) parsed but no temp key matched. Top keys: {top_keys}")
        except Exception as e:
            print(f"Resort weather JSON error ({key}): {e}")

    snowbasin_wx = fetch_snowbasin_weather()
    if snowbasin_wx:
        results["snowbasin"] = snowbasin_wx

    return results


def fetch_pws_station(station_id):
    """Fetch current observations for a Weather Underground PWS station."""
    api_key = os.environ.get("WU_API_KEY", "").strip()
    if not api_key:
        print(f"Skipping PWS {station_id}: WU_API_KEY not set.")
        return None

    url = (
        "https://api.weather.com/v2/pws/observations/current"
        f"?stationId={station_id}&format=json&units=e&apiKey={api_key}"
    )
    try:
        resp = SESSION.get(url, timeout=15)
        resp.raise_for_status()
        obs_list = resp.json().get("observations") or []
        if not obs_list:
            return None
        obs = obs_list[0]
        imp = obs.get("imperial") or {}
        return {
            "station_id": station_id,
            "temp_f": imp.get("temp"),
            "wind_mph": imp.get("windSpeed"),
            "wind_gust_mph": imp.get("windGust"),
            "winddir": obs.get("winddir"),
            "humidity": obs.get("humidity"),
            "pressure_in": imp.get("pressure"),
            "precip_total_in": imp.get("precipTotal"),
            "obs_time_local": obs.get("obsTimeLocal"),
        }
    except Exception as e:
        print(f"PWS fetch error ({station_id}): {e}")
        return None


def main():
    prev = load_previous_data()

    # UDOT: preserve previous cameras, signs, rwis, and roads if a transient error returns empty
    udot = get_udot_data()
    prev_udot = prev.get("udot") or {}
    for key in ("cameras", "signs", "rwis", "roads"):
        if not udot.get(key) and prev_udot.get(key):
            print(f"UDOT {key} returned empty; retaining previous data.")
            udot[key] = prev_udot[key]

    # TomTom Traffic Flow: preserve previous segments if TomTom hiccups
    traffic_flow = get_tomtom_traffic_flow()
    prev_flow = prev.get("traffic_flow") or []
    if not traffic_flow and prev_flow:
        print("TomTom traffic flow returned empty; retaining previous data.")
        traffic_flow = prev_flow

    # NWS: preserve individual resort forecasts if a lookup errors out
    nws = get_nws_resort_weather()
    prev_nws_resorts = (prev.get("nws") or {}).get("resorts") or {}
    for key, val in nws.get("resorts", {}).items():
        if val.get("error") and key in prev_nws_resorts and not prev_nws_resorts[key].get("error"):
            print(f"NWS {key} failed; retaining previous forecast.")
            nws["resorts"][key] = prev_nws_resorts[key]

    # SNOTEL: preserve previous readings if the USDA API fails
    snotel = get_snotel_data()
    prev_snotel = prev.get("snotel") or {}
    if snotel.get("error") and prev_snotel and not prev_snotel.get("error"):
        print("SNOTEL fetch failed; retaining previous data.")
        snotel = prev_snotel

    # Resort snow reports: preserve previous report per resort on scrape error
    snow_reports = get_resort_snow_reports()
    prev_reports = prev.get("snow_reports") or {}
    for key, val in snow_reports.items():
        if val.get("error") and key in prev_reports and not prev_reports[key].get("error"):
            print(f"Snow report for {key} failed; retaining previous data.")
            snow_reports[key] = prev_reports[key]

    # Resort live weather: preserve previous per-resort reading if a fetch misses
    resort_weather = get_resort_current_weather()
    prev_resort_wx = prev.get("resort_weather") or {}
    for key, val in prev_resort_wx.items():
        if key not in resort_weather:
            resort_weather[key] = val

    # PWS: fetch all stations and preserve previous observation per station on error
    prev_pws = prev.get("pws") or {}
    pws_data = {}
    for station_id in PWS_STATIONS:
        obs = fetch_pws_station(station_id)
        if obs:
            pws_data[station_id] = obs
        elif station_id in prev_pws:
            print(f"PWS {station_id} failed; retaining previous observation.")
            pws_data[station_id] = prev_pws[station_id]

    payload = {
        "updated_utc": datetime.now(timezone.utc).isoformat(),
        "udot": udot,
        "traffic_flow": traffic_flow,
        "nws": nws,
        "snotel": snotel,
        "snow_reports": snow_reports,
        "resort_weather": resort_weather,
        "pws": pws_data,
    }
    with open("ovn-ski-data.json", "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    print("Saved ovn-ski-data.json successfully.")


if __name__ == "__main__":
    main()
