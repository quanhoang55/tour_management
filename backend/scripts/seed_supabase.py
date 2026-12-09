"""Prepare the tour_image bucket and upload local covers.

Apply migrations/001_initial_schema.sql and 002_seed_demo_tours.sql in
Supabase SQL Editor to create and seed the tables. Put licensed JPG/PNG files named as in
migrations/tour_image_manifest.csv in backend/assets/tour-covers/.
Run from backend/: python scripts/seed_supabase.py
"""
from pathlib import Path
import mimetypes
import sys

import httpx
from app.core.config import settings

BUCKET = "tour_image"
ASSET_DIR = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "assets" / "tour-covers"


def main() -> None:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SECRET_KEY:
        raise SystemExit("SUPABASE_URL and SUPABASE_SECRET_KEY are required in backend/.env")
    headers = {
        "apikey": settings.SUPABASE_SECRET_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SECRET_KEY}",
    }
    with httpx.Client(base_url=settings.SUPABASE_URL, headers=headers, timeout=30) as client:
        # Idempotent: create when missing; tolerate already-existing bucket only.
        response = client.post("/storage/v1/bucket", json={"id": BUCKET, "name": BUCKET, "public": True})
        already_exists = "BucketAlreadyExists" in response.text or "BucketAlreadyOwnedByYou" in response.text
        if response.status_code not in (200, 201, 409) and not already_exists:
            raise SystemExit(f"Bucket setup failed ({response.status_code}): {response.text[:300]}")
        bucket = client.get(f"/storage/v1/bucket/{BUCKET}")
        if bucket.is_error:
            raise SystemExit(f"Bucket verification failed (HTTP {bucket.status_code}).")
        bucket_data = bucket.json()
        if not bucket_data.get("public", False):
            raise SystemExit(f"Bucket {BUCKET} exists but is private; set it public for customer tour photos before uploading.")
        print(f"Public storage bucket ready: {BUCKET}")
        files = sorted(ASSET_DIR.glob("tour-*")) if ASSET_DIR.exists() else []
        for path in files:
            if path.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
                continue
            mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            result = client.post(
                f"/storage/v1/object/{BUCKET}/{path.name}",
                headers={"Content-Type": mime, "x-upsert": "true"},
                content=path.read_bytes(),
            )
            if result.status_code not in (200, 201):
                raise SystemExit(f"Upload failed for {path.name} ({result.status_code}): {result.text[:300]}")
            print(f"Uploaded {path.name}")
        if not files:
            print(f"No image files found in {ASSET_DIR}; see tour_image_manifest.csv for all ten required image names/search terms.")

        # Verify that the schema and demo rows were applied in SQL Editor.
        tables = client.get("/rest/v1/TOUR", params={"select": "ma_tour", "limit": "1"})
        if tables.status_code == 404:
            print("TOUR table is not visible yet. Apply migrations/001 and 002 in Supabase SQL Editor.")
        elif tables.is_error:
            print(f"TOUR table check returned HTTP {tables.status_code}; verify SQL migrations and API schema exposure.")
        else:
            print("TOUR table is reachable through Supabase REST.")


if __name__ == "__main__":
    main()
