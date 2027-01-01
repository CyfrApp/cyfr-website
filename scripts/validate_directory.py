import json
import ipaddress
import re
import sys

from pathlib import Path
from datetime import date
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
FILE = ROOT / "directory/listings.json"

REQUIRED = {
    "name",
    "category",
    "country",
    "description",
    "website",
    "sourceUrl",
    "sourceChecked",
}

ARRAYS = {
    "styles",
    "levels",
    "formats",
    "programs",
    "pricingOptions",
}

CATEGORIES = {
    "Studio", "Training Program", "Dance Festival", "Dance Competition",
    "Dance Organization", "Dance Convention", "Dance Company",
}

ALLOWED = REQUIRED | ARRAYS | {
    "city",
    "region",
    "links",
    "image",
    "imageAlt",
    "imageApproved",
}

errors = []
warnings = []
seen = set()
link_count = 0

email_pattern = re.compile(
    r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}",
    re.IGNORECASE
)


def valid_url(value):
    if not isinstance(value, str):
        return False

    try:
        parsed = urlsplit(value)
        hostname = (parsed.hostname or "").lower().rstrip(".")
        try:
            ipaddress.ip_address(hostname)
            return False  # Directory sources should be named public sites.
        except ValueError:
            pass
        if hostname.endswith((".localhost", ".local", ".internal", ".test", ".invalid")):
            return False
        if not re.fullmatch(r"[a-z0-9.-]+", hostname):
            return False
        if any(not label or label.startswith("-") or label.endswith("-")
               for label in hostname.split(".")):
            return False
        if parsed.port not in (None, 443):
            return False

        return bool(
            parsed.scheme == "https"
            and parsed.hostname
            and "." in parsed.hostname
            and not parsed.username
            and not parsed.password
            and not any(c.isspace() or ord(c) < 32 or c == chr(92) for c in value)
        )
    except ValueError:
        return False


def check_text(value, field, name, required=False):
    if not isinstance(value, str):
        errors.append(f"{name}: Invalid text field {field}")
        return

    if required and not value.strip():
        errors.append(f"{name}: Empty required field {field}")

    if email_pattern.search(value):
        errors.append(
            f"{name}: Possible email address in public field {field}"
        )


try:
    data = json.loads(FILE.read_text(encoding="utf-8"))
except (OSError, json.JSONDecodeError) as exc:
    sys.exit(f"Cannot read directory data: {exc}")

if not isinstance(data, list) or not data:
    sys.exit("Directory data must be a nonempty list.")

for index, item in enumerate(data, start=1):

    if not isinstance(item, dict):
        errors.append(f"Listing {index}: Must be an object.")
        continue

    name = item.get("name", f"Listing {index}")

    missing = REQUIRED - item.keys()
    unexpected = item.keys() - ALLOWED

    if missing:
        errors.append(f"{name}: Missing fields {sorted(missing)}")

    if unexpected:
        errors.append(
            f"{name}: Unapproved fields {sorted(unexpected)}"
        )

    for field in REQUIRED - {"website", "sourceUrl"}:
        if field in item:
            check_text(item[field], field, name, required=True)

    if not isinstance(item.get("category"), str) or item["category"] not in CATEGORIES:
        errors.append(f"{name}: Unsupported category.")

    for field in ("city", "region"):
        if field in item:
            check_text(item[field], field, name)

    identity = tuple(
        str(item.get(field, "")).strip().casefold()
        for field in ("name", "city", "region", "country")
    )

    if identity in seen:
        errors.append(f"{name}: Duplicate listing.")

    seen.add(identity)

    for field in ("website", "sourceUrl"):
        if not valid_url(item.get(field)):
            errors.append(f"{name}: Invalid URL in {field}")

    try:
        checked = date.fromisoformat(item.get("sourceChecked", ""))

        if checked > date.today():
            errors.append(f"{name}: Future source verification date.")

        if (date.today() - checked).days > 180:
            warnings.append(f"{name}: Source review overdue.")

    except (ValueError, TypeError):
        errors.append(f"{name}: Invalid source verification date.")

    for field in ARRAYS:
        if field not in item:
            continue

        values = item[field]

        if not isinstance(values, list):
            errors.append(f"{name}: {field} must be a list.")
            continue

        normalized = set()
        for value in values:
            check_text(value, field, name, required=True)
            if isinstance(value, str):
                key = value.strip().casefold()
                if key in normalized:
                    warnings.append(f"{name}: Duplicate value in {field}: {value}")
                normalized.add(key)

    links = item.get("links", [])

    if not isinstance(links, list):
        errors.append(f"{name}: Invalid links field.")
        continue

    if not links:
        warnings.append(f"{name}: No additional resource links.")

    seen_links = set()
    for link in links:
        link_count += 1

        if not isinstance(link, dict):
            errors.append(f"{name}: Invalid resource link.")
            continue

        if set(link) != {"label", "url"}:
            errors.append(f"{name}: Invalid resource link fields.")

        check_text(
            link.get("label"), "link label", name, required=True
        )

        if not valid_url(link.get("url")):
            errors.append(f"{name}: Invalid resource URL.")
        else:
            url = link["url"].rstrip("/")
            if url in seen_links:
                warnings.append(f"{name}: Duplicate resource URL.")
            seen_links.add(url)

    if any(key in item for key in ("image", "imageAlt", "imageApproved")):
        errors.append(
            f"{name}: Image requires separate approval and review."
        )

print("\nAVOA DANCE DIRECTORY VALIDATION")
print("-" * 40)
print(f"Listings: {len(data)}")
print(f"Resource links: {link_count}")
print(f"Warnings: {len(warnings)}")
print(f"Errors: {len(errors)}")

for warning in warnings:
    print(f"WARNING: {warning}")

for error in errors:
    print(f"ERROR: {error}")

if errors:
    sys.exit(1)

print("\nPASS: Directory data validation complete.")
