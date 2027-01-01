"""Create or check a private editorial review queue for the public directory.

The queue is NOT a legal certification, URL checker, or public website file.
Keep it outside the repository. Existing queues are never overwritten.
"""
import argparse
import csv
import hashlib
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "directory/listings.json"
FIELDS = [
    "listing_id", "record_sha256", "organization", "category", "location",
    "website", "source_url", "resource_links", "research_date",
    "review_status", "reviewed_on", "source_restrictions_reviewed",
    "evidence_notes",
]


def digest(value):
    return hashlib.sha256(json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")).hexdigest()


def listing_id(item):
    return digest([str(item.get(k, "")).strip().casefold()
                   for k in ("name", "city", "region", "country")])


def spreadsheet_text(value):
    # Prevent accidental formula evaluation in spreadsheet applications.
    value = str(value)
    if value.lstrip().startswith(("=", "+", "-", "@")):
        return "'" + value
    return value


def row_for(item):
    return {
        "listing_id": listing_id(item),
        "record_sha256": digest(item),
        "organization": spreadsheet_text(item["name"]),
        "category": spreadsheet_text(item["category"]),
        "location": spreadsheet_text(", ".join(
            item.get(k, "") for k in ("city", "region", "country") if item.get(k)
        )),
        "website": spreadsheet_text(item["website"]),
        "source_url": spreadsheet_text(item["sourceUrl"]),
        "resource_links": "\n".join(
            spreadsheet_text(link["url"]) for link in item.get("links", [])
        ),
        "research_date": item["sourceChecked"],
        "review_status": "pending",
        "reviewed_on": "",
        "source_restrictions_reviewed": "",
        "evidence_notes": "",
    }


def check_queue(path, records):
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if not set(FIELDS).issubset(reader.fieldnames or []):
            raise SystemExit("Review queue is missing required columns.")
        rows = {}
        for row in reader:
            identity = row["listing_id"]
            if identity in rows:
                raise SystemExit("Duplicate listing ID in the review queue.")
            rows[identity] = row
    result = {k: 0 for k in ("verified", "pending", "hold", "changed", "missing", "incomplete")}
    for item in records:
        row = rows.get(listing_id(item))
        if row is None:
            result["missing"] += 1
        elif row["record_sha256"] != digest(item):
            result["changed"] += 1
        elif row["review_status"].strip().lower() == "verified":
            try:
                reviewed = date.fromisoformat(row["reviewed_on"].strip())
                complete = (
                    reviewed <= date.today()
                    and (date.today() - reviewed).days <= 180
                    and row["source_restrictions_reviewed"].strip().lower() == "yes"
                    and bool(row["evidence_notes"].strip())
                )
            except ValueError:
                complete = False
            result["verified" if complete else "incomplete"] += 1
        elif row["review_status"].strip().lower() == "hold":
            result["hold"] += 1
        else:
            result["pending"] += 1
    print("EDITORIAL REVIEW STATUS (not legal clearance)")
    for key, value in result.items():
        print(f"{key.capitalize()}: {value}")
    print("Rows no longer in the public dataset:", len(set(rows) - {listing_id(x) for x in records}))
    return 0 if result["verified"] == len(records) else 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path, help="Private CSV path outside the repository")
    parser.add_argument("--check", action="store_true", help="Report status without writing")
    args = parser.parse_args()
    path = args.path.expanduser().resolve()
    if path == ROOT or ROOT in path.parents:
        parser.error("Keep the private review queue outside the website repository.")
    records = json.loads(DATA.read_text(encoding="utf-8"))
    if not isinstance(records, list) or not records:
        raise SystemExit("Invalid listing data.")
    if args.check:
        return check_queue(path, records)
    try:
        with path.open("x", encoding="utf-8-sig", newline="") as file:
            writer = csv.DictWriter(file, fieldnames=FIELDS)
            writer.writeheader()
            writer.writerows(row_for(item) for item in records)
    except FileExistsError:
        raise SystemExit("Review queue already exists; not overwritten. Use --check to inspect it.")
    print(f"Created private queue with {len(records)} pending listings: {path}")
    print("No listings were marked verified. No website data was changed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
