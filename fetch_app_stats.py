import csv
import gzip
import io
import json
import os
import time
from datetime import datetime, timezone

import jwt
import requests
from google.cloud import storage
from google.oauth2 import service_account

PACKAGE_NAME = "com.ogdenvalleynews.ovn"
OUTPUT_FILE = "ovn-app-stats.json"


def fetch_google_play():
    raw_sa = os.environ.get("GP_SERVICE_ACCOUNT_JSON", "").strip()
    bucket_id = os.environ.get("GP_BUCKET_ID", "").strip().replace("gs://", "").strip("/")
    if not raw_sa or not bucket_id:
        return {"status": "not_configured", "total_installs": 0, "active_devices": 0}

    creds = service_account.Credentials.from_service_account_info(json.loads(raw_sa))
    client = storage.Client(credentials=creds)
    bucket = client.bucket(bucket_id)

    prefix = f"stats/installs/installs_{PACKAGE_NAME}_"
    blobs = sorted(
        [b for b in bucket.list_blobs(prefix=prefix) if b.name.endswith("_overview.csv")],
        key=lambda b: b.name,
    )

    total_installs = 0
    active_devices = 0
    latest_date = ""

    for blob in blobs:
        text = blob.download_as_bytes().decode("utf-16")
        reader = csv.DictReader(io.StringIO(text))
        for row in reader:
            d = (row.get("Date") or "").strip()
            daily = int((row.get("Daily Device Installs") or "0").replace(",", "") or 0)
            active = int((row.get("Active Device Installs") or "0").replace(",", "") or 0)
            total_installs += daily
            if d >= latest_date:
                latest_date = d
                active_devices = active

    return {
        "status": "ok" if blobs else "no_reports_yet",
        "total_installs": total_installs,
        "active_devices": active_devices,
        "latest_date": latest_date,
    }


def _apple_headers():
    now = int(time.time())
    token = jwt.encode(
        {
            "iss": os.environ["APPLE_ISSUER_ID"].strip(),
            "iat": now,
            "exp": now + 900,
            "aud": "appstoreconnect-v1",
        },
        os.environ["APPLE_PRIVATE_KEY"].strip(),
        algorithm="ES256",
        headers={"kid": os.environ["APPLE_KEY_ID"].strip()},
    )
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def fetch_apple_store():
    if not all(os.environ.get(k) for k in ("APPLE_ISSUER_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY", "APPLE_APP_ID")):
        return {"status": "not_configured", "total_downloads": 0}

    app_id = os.environ["APPLE_APP_ID"].strip()
    headers = _apple_headers()
    base = "https://api.appstoreconnect.apple.com/v1"

    # 1. Find or create ONGOING analytics report request
    req_resp = requests.get(f"{base}/apps/{app_id}/analyticsReportRequests", headers=headers, timeout=30)
    req_resp.raise_for_status()
    ongoing = [
        r for r in req_resp.json().get("data", [])
        if r.get("attributes", {}).get("accessType") == "ONGOING"
        and not r.get("attributes", {}).get("stoppedDueToInactivity")
    ]

    if not ongoing:
        create_payload = {
            "data": {
                "type": "analyticsReportRequests",
                "attributes": {"accessType": "ONGOING"},
                "relationships": {"app": {"data": {"type": "apps", "id": app_id}}},
            }
        }
        cr = requests.post(f"{base}/analyticsReportRequests", headers=headers, json=create_payload, timeout=30)
        cr.raise_for_status()
        return {"status": "pending_initial_48h", "total_downloads": 0, "latest_date": ""}

    request_id = ongoing[0]["id"]

    # 2. Locate "App Downloads Standard" report
    rep_resp = requests.get(
        f"{base}/analyticsReportRequests/{request_id}/reports",
        headers=headers,
        params={"filter[category]": "APP_STORE_ENGAGEMENT"},
        timeout=30,
    )
    rep_resp.raise_for_status()
    dl_report = next(
        (r for r in rep_resp.json().get("data", []) if "Download" in r.get("attributes", {}).get("name", "") and "Standard" in r.get("attributes", {}).get("name", "")),
        None,
    )
    if not dl_report:
        return {"status": "pending_initial_48h", "total_downloads": 0, "latest_date": ""}

    # 3. Sum daily instances
    inst_resp = requests.get(
        f"{base}/analyticsReports/{dl_report['id']}/instances",
        headers=headers,
        params={"filter[granularity]": "DAILY", "limit": 200},
        timeout=30,
    )
    inst_resp.raise_for_status()
    instances = inst_resp.json().get("data", [])
    if not instances:
        return {"status": "pending_initial_48h", "total_downloads": 0, "latest_date": ""}

    total_downloads = 0
    latest_date = ""
    for inst in instances:
        pdate = inst.get("attributes", {}).get("processingDate", "")
        if pdate > latest_date:
            latest_date = pdate
        seg_resp = requests.get(f"{base}/analyticsReportInstances/{inst['id']}/segments", headers=headers, timeout=30)
        seg_resp.raise_for_status()
        for seg in seg_resp.json().get("data", []):
            url = seg.get("attributes", {}).get("url")
            if not url:
                continue
            raw = requests.get(url, timeout=60).content
            csv_text = gzip.decompress(raw).decode("utf-8", errors="replace")
            for row in csv.DictReader(io.StringIO(csv_text), delimiter="\t"):
                cnt = int((row.get("Counts") or "0").replace(",", "") or 0)
                total_downloads += cnt

    return {
        "status": "ok",
        "total_downloads": total_downloads,
        "latest_date": latest_date,
    }


def main():
    result = {
        "updated_utc": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "android": {},
        "ios": {},
    }
    try:
        result["android"] = fetch_google_play()
    except Exception as e:
        result["android"] = {"status": "error", "error": str(e), "total_installs": 0, "active_devices": 0}

    try:
        result["ios"] = fetch_apple_store()
    except Exception as e:
        result["ios"] = {"status": "error", "error": str(e), "total_downloads": 0}

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()