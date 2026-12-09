"""Download sourced Unsplash covers to a temporary folder for Supabase upload."""
import csv
from pathlib import Path
import sys

import httpx

MANIFEST = Path(__file__).resolve().parents[1] / "migrations" / "tour_image_sources.csv"
TARGET = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path("/private/tmp/tour_image_assets")


def main() -> None:
    TARGET.mkdir(parents=True, exist_ok=True)
    with MANIFEST.open(encoding="utf-8", newline="") as f, httpx.Client(timeout=45, follow_redirects=True) as client:
        for row in csv.DictReader(f):
            if not row["source_url"]:
                print(f"Skipped {row['storage_object']}: no vetted image source in manifest")
                continue
            response = client.get(row["source_url"])
            response.raise_for_status()
            if not response.headers.get("content-type", "").startswith("image/"):
                raise SystemExit(f"Source did not return an image for {row['storage_object']}")
            target = TARGET / row["storage_object"]
            target.write_bytes(response.content)
            print(f"Downloaded {target.name} ({len(response.content)} bytes)")


if __name__ == "__main__":
    main()
