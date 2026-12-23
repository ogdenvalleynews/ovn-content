"""
sync_app_stats.py — Automated Google Play & Apple App Store Download Sync
Updates `ovn-app-stats.json` in `apollux57/ovn-content` for OVN Publisher v16
and the OVN Daily Email Digest.

Environment variables (configure as GitHub Repository Secrets):
  Google Play (optional — skipped if not set):
    GOOGLE_PLAY_BUCKET          e.g. pubsite_prod_rev_01234567890123456789
    GOOGLE_PLAY_SA_JSON         Full JSON string of the Google Cloud Service Account key
    GOOGLE_PLAY_PACKAGE         Default: com.ogdenvalleynews.ovn

  Apple App Store Connect (optional — skipped if not set):
    APPLE_ISSUER_ID             App Store Connect API Issuer ID (UUID)
    APPLE_KEY_ID                App Store Connect API Key ID (10 chars)
    APPLE_PRIVATE_KEY           Full contents of AuthKey_XXXXXXXXXX.p8
    APPLE_VENDOR_NUMBER         8-digit Vendor Number from Payments & Financial Reports
    APPLE_SKU                   Optional SKU filter (recommended if you publish multiple apps)
    APPLE_BUNDLE_ID             Default: com.ogdenvalleynews.ovn

Install dependencies:
    pip install google-cloud-storage pyjwt cryptography requests
"""

import csv
import gzip
import io
import json
import os
import re
import time
from datetime import date, datetime, timedelta, timezone

OUT_FILE = os.environ.get("OVN_APP_STATS_FILE", "ovn-app-stats.json")
ANDROID_PKG = os.environ.get("GOOGLE_PLAY_PACKAGE", "com.ogdenvalleynews.ovn").strip()
IOS_BUNDLE = os.environ.get("APPLE_BUNDLE_ID", "com.ogdenvalleynews.ovn").strip()
APPLE_SKU = os.environ.get("APPLE_SKU", "").strip()


def load_existing():
    if os.path.exists(OUT_FILE):
        try:
            with open(OUT_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return {"android": {}, "ios": {}, "daily": [], "snapshots": []}


def decode_bytes(raw_bytes):
    if raw_bytes.startswith((b"\xff\xfe", b"\xfe\xff")) or b"\x00" in raw_bytes[:200]:
        return raw_bytes.decode("utf-16")
    for enc in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            return raw_bytes.decode(enc)
        except Exception:
            continue
    return raw_bytes.decode("utf-8", errors="replace")


def parse_int(val):
    s = str(val or "").replace(",", "").strip()
    if not s or s == "-":
        return 0
    try:
        return int(float(s))
    except Exception:
        return 0


def sync_google_play():
    bucket_name = os.environ.get("GOOGLE_PLAY_BUCKET", "").strip().replace("gs://", "").strip("/")
    sa_json_str = os.environ.get("GOOGLE_PLAY_SA_JSON", "").strip()
    if not bucket_name or not sa_json_str:
        print("Google Play secrets not configured — skipping Android sync.")
        return None

    from google.cloud import storage
    from google.oauth2 import service_account

    sa_info = json.loads(sa_json_str)
    creds = service_account.Credentials.from_service_account_info(sa_info)
    client = storage.Client(credentials=creds, project=sa_info.get("project_id"))
    bucket = client.bucket(bucket_name)

    prefix = f"stats/installs/installs_{ANDROID_PKG}_"
    blobs = sorted(
        (b for b in bucket.list_blobs(prefix=prefix) if b.name.endswith("_overview.csv")),
        key=lambda b: b.name,
    )
    print(f"Found {len(blobs)} Google Play monthly overview CSV(s).")

    daily = {}
    latest_active = None
    latest_active_date = ""

    for blob in blobs:
        text = decode_bytes(blob.download_as_bytes())
        reader = csv.DictReader(io.StringIO(text))
        h_low = {h.strip().lower(): h for h in (reader.fieldnames or []) if h}
        date_col = h_low.get("date")
        inst_col = h_low.get("daily device installs") or h_low.get("install events") or h_low.get("daily user installs")
        act_col = h_low.get("active device installs")
        if not date_col or not inst_col:
            continue
        for row in reader:
            d = str(row.get(date_col) or "").strip()[:10]
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", d):
                continue
            daily[d] = parse_int(row.get(inst_col))
            if act_col and str(row.get(act_col) or "").strip() != "" and d >= latest_active_date:
                latest_active_date = d
                latest_active = parse_int(row.get(act_col))

    return {"daily": daily, "active_devices": latest_active}


def make_apple_jwt(issuer_id, key_id, private_key):
    import jwt

    now = int(time.time())
    payload = {
        "iss": issuer_id,
        "iat": now,
        "exp": now + 900,
        "aud": "appstoreconnect-v1",
    }
    token = jwt.encode(payload, private_key, algorithm="ES256", headers={"kid": key_id, "typ": "JWT"})
    return token.decode("utf-8") if isinstance(token, bytes) else token


def sync_apple_app_store(existing_daily_ios):
    issuer_id = os.environ.get("APPLE_ISSUER_ID", "").strip()
    key_id = os.environ.get("APPLE_KEY_ID", "").strip()
    private_key = os.environ.get("APPLE_PRIVATE_KEY", "").strip()
    vendor_num = os.environ.get("APPLE_VENDOR_NUMBER", "").strip()
    if not (issuer_id and key_id and private_key and vendor_num):
        print("Apple App Store Connect secrets not configured — skipping iOS sync.")
        return None

    import requests

    # Backfill lookback window (default 45 days; merges with existing daily history so all-time keeps growing)
    lookback_days = int(os.environ.get("APPLE_LOOKBACK_DAYS", "45"))
    token = make_apple_jwt(issuer_id, key_id, private_key)
    headers = {"Authorization": f"Bearer {token}", "Accept": "application/a-gzip"}

    daily = dict(existing_daily_ios or {})
    updates_by_day = {}
    first_dl_codes = {"1", "1F", "1T", "1-B", "F1", "1E", "1EP", "1EU"}
    update_codes = {"7", "7F", "7T", "F7"}

    # Apple daily sales reports become available for yesterday (UTC-8 / PT)
    today = date.today()
    for offset in range(1, lookback_days + 1):
        day = today - timedelta(days=offset)
        day_str = day.isoformat()
        # Only re-fetch last 5 days if already recorded
        if offset > 5 and day_str in daily:
            continue
        params = {
            "filter[frequency]": "DAILY",
            "filter[reportDate]": day_str,
            "filter[reportSubType]": "SUMMARY",
            "filter[reportType]": "SALES",
            "filter[vendorNumber]": vendor_num,
        }
        resp = requests.get(
            "https://api.appstoreconnect.apple.com/v1/salesReports",
            headers=headers,
            params=params,
            timeout=25,
        )
        if resp.status_code == 404:
            # No sales/downloads on this date
            daily[day_str] = 0
            continue
        if resp.status_code != 200:
            print(f"Apple API warning for {day_str} ({resp.status_code}): {resp.text[:160]}")
            continue

        raw = resp.content
        if raw[:2] == b"\x1f\x8b":
            raw = gzip.decompress(raw)
        text = raw.decode("utf-8", errors="replace")
        reader = csv.DictReader(io.StringIO(text), delimiter="\t")
        dl_sum = 0
        upd_sum = 0
        for row in reader:
            if APPLE_SKU and str(row.get("SKU") or "").strip().lower() != APPLE_SKU.lower():
                continue
            code = str(row.get("Product Type Identifier") or "").strip().upper()
            units = parse_int(row.get("Units"))
            if code in first_dl_codes:
                dl_sum += units
            elif code in update_codes:
                upd_sum += units
        daily[day_str] = dl_sum
        updates_by_day[day_str] = upd_sum

    cut_30 = (today - timedelta(days=30)).isoformat()
    upd_30 = sum(v for k, v in updates_by_day.items() if k >= cut_30) if updates_by_day else None
    return {"daily": daily, "updates_30d": upd_30}


def main():
    existing = load_existing()
    merged_daily = {}
    for row in existing.get("daily") or []:
        if isinstance(row, dict) and row.get("date"):
            merged_daily[str(row["date"])[:10]] = {
                "android": int(row.get("android") or 0),
                "ios": int(row.get("ios") or 0),
            }

    gp_res = sync_google_play()
    existing_ios_daily = {d: v["ios"] for d, v in merged_daily.items()}
    ap_res = sync_apple_app_store(existing_ios_daily)

    if gp_res is None and ap_res is None:
        print("Neither store is configured. Nothing updated.")
        return

    today_str = date.today().isoformat()
    android_obj = dict(existing.get("android") or {"package_name": ANDROID_PKG})
    ios_obj = dict(existing.get("ios") or {"bundle_id": IOS_BUNDLE})

    if gp_res is not None:
        for d, val in gp_res["daily"].items():
            merged_daily.setdefault(d, {"android": 0, "ios": 0})["android"] = val

    if ap_res is not None:
        for d, val in ap_res["daily"].items():
            merged_daily.setdefault(d, {"android": 0, "ios": 0})["ios"] = val

    sorted_dates = sorted(merged_daily.keys())
    daily_list = [
        {
            "date": d,
            "android": merged_daily[d]["android"],
            "ios": merged_daily[d]["ios"],
            "total": merged_daily[d]["android"] + merged_daily[d]["ios"],
        }
        for d in sorted_dates
    ]

    ref_day = date.fromisoformat(sorted_dates[-1]) if sorted_dates else date.today()
    cut_30 = (ref_day - timedelta(days=29)).isoformat()
    cut_7 = (ref_day - timedelta(days=6)).isoformat()

    if gp_res is not None:
        android_obj["package_name"] = ANDROID_PKG
        android_obj["total_installs"] = sum(r["android"] for r in daily_list)
        android_obj["last_30_days"] = sum(r["android"] for r in daily_list if r["date"] >= cut_30)
        android_obj["last_7_days"] = sum(r["android"] for r in daily_list if r["date"] >= cut_7)
        if gp_res.get("active_devices") is not None:
            android_obj["active_devices"] = gp_res["active_devices"]
        android_obj["synced_at"] = today_str

    if ap_res is not None:
        ios_obj["bundle_id"] = IOS_BUNDLE
        ios_obj["total_installs"] = sum(r["ios"] for r in daily_list)
        ios_obj["last_30_days"] = sum(r["ios"] for r in daily_list if r["date"] >= cut_30)
        ios_obj["last_7_days"] = sum(r["ios"] for r in daily_list if r["date"] >= cut_7)
        if ap_res.get("updates_30d") is not None:
            ios_obj["updates_30d"] = ap_res["updates_30d"]
        ios_obj["synced_at"] = today_str

    snaps_map = {
        str(s["date"])[:10]: s
        for s in (existing.get("snapshots") or [])
        if isinstance(s, dict) and s.get("date")
    }
    a_tot = android_obj.get("total_installs")
    i_tot = ios_obj.get("total_installs")
    if a_tot is not None or i_tot is not None:
        snaps_map[today_str] = {
            "date": today_str,
            "android_total": a_tot or 0,
            "ios_total": i_tot or 0,
            "combined_total": (a_tot or 0) + (i_tot or 0),
        }
    snapshots = [snaps_map[k] for k in sorted(snaps_map.keys())][-365:]

    doc = {
        "updated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "api",
        "android": android_obj,
        "ios": ios_obj,
        "daily": daily_list[-365:],
        "snapshots": snapshots,
    }

    with open(OUT_FILE, "w", encoding="utf-8") as f:
        json.dump(doc, f, indent=2)
        f.write("\n")

    print(
        f"Updated {OUT_FILE}: Android={android_obj.get('total_installs')} "
        f"(30d={android_obj.get('last_30_days')}), "
        f"iOS={ios_obj.get('total_installs')} (30d={ios_obj.get('last_30_days')})"
    )


if __name__ == "__main__":
    main()
