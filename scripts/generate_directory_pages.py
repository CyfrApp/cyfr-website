"""Generate local, non-indexable directory pages from the validated public dataset.

Only directory/explore/ is managed by this script. Manual edits inside that
folder are refused rather than overwritten. No sitemap or indexing changes.
"""
import argparse
import hashlib
import html
import json
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / "directory"
OUT = DIRECTORY / "explore"
BASE = "/directory/explore/"
SITE = "https://joinavoa.com"
MARKER = ".avoa-generated.json"
CATEGORIES = {
    "Studio": ("studios", "Dance studios"),
    "Training Program": ("training", "Dance training programs"),
    "Dance Festival": ("festivals", "Dance festivals"),
    "Dance Competition": ("competitions", "Dance competitions"),
    "Dance Organization": ("organizations", "Dance organizations"),
    "Dance Convention": ("conventions", "Dance conventions"),
    "Dance Company": ("companies", "Dance companies"),
}

def esc(value):
    return html.escape(str(value), quote=True)

def identity(item):
    return json.dumps([item.get(k, "") for k in ("name", "city", "region", "country")],
                      ensure_ascii=False, separators=(",", ":"))

def slug(item):
    # Descriptive URL plus deterministic suffix; no collision from similar names.
    name = unicodedata.normalize("NFKD", item["name"]).encode("ascii", "ignore").decode()
    name = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:80].strip("-") or "listing"
    suffix = hashlib.sha256(identity(item).encode("utf-8")).hexdigest()[:12]
    return f"{name}-{suffix}"

def location(item):
    return ", ".join(item.get(k, "") for k in ("city", "region", "country") if item.get(k))

def profile_path(item):
    return BASE + "profiles/" + slug(item) + "/"

def external(url, label, cls=""):
    return f'<a class="{esc(cls)}" href="{esc(url)}" target="_blank" rel="noopener noreferrer">{esc(label)} ↗</a>'

def section(title, values):
    if not values:
        return ""
    tags = "".join(f"<li>{esc(v)}</li>" for v in values)
    return f'<section class="dd-page-panel"><h2>{esc(title)}</h2><ul class="dd-profile-tags">{tags}</ul></section>'

def shell(title, description, path, body, shared):
    header, footer = shared
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#090410">
  <meta name="robots" content="noindex, nofollow">
  <title>{esc(title)} — AVOA Dance Directory</title>
  <meta name="description" content="{esc(description)}">
  <link rel="canonical" href="{SITE}{esc(path)}">
  <link rel="icon" href="/assets/logo/avoa_app_icon.png">
  <link rel="stylesheet" href="/homepage.css?v=2">
  <link rel="stylesheet" href="/subpages.css?v=2">
  <link rel="stylesheet" href="/directory/directory.css?v=6">
  <link rel="stylesheet" href="/directory/pages.css?v=1">
  <script src="/homepage.js?v=3" defer></script>
</head>
<body id="top" class="subpage">
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="scroll-progress" aria-hidden="true"></div>
  {header}
  <main id="main">{body}</main>
  {footer}
</body>
</html>
'''

def hero(title, sub, back="/directory/", label="Dance Directory"):
    return f'''<section class="document-hero"><div class="wrap">
      <a class="document-back" href="{esc(back)}">← {esc(label)}</a>
      <h1>{esc(title)}</h1><p class="dd-intro">{esc(sub)}</p>
    </div></section>'''

def notice():
    return '<p class="dd-disclosure">Independent listings, not endorsements or partnerships. Confirm current details with each organization. <a href="/directory/policy/">Directory policy</a></p>'

def listing_page(item, shared):
    name = item["name"]
    category_slug, category_title = CATEGORIES[item["category"]]
    sources = []
    seen = set()
    for link in [{"url": item["website"], "label": "Visit official website"}, *item.get("links", []),
                 {"url": item["sourceUrl"], "label": "Information source"}]:
        key = link["url"].rstrip("/")
        if key not in seen:
            sources.append(external(link["url"], link["label"]))
            seen.add(key)
    blocks = "".join([
        section("Dance styles", item.get("styles")),
        section("Experience levels", item.get("levels")),
        section("Training formats", item.get("formats")),
        section("Programs and opportunities", item.get("programs")),
        section("Reported pricing options", item.get("pricingOptions")),
    ])
    if not item.get("pricingOptions"):
        blocks += '<section class="dd-page-panel"><h2>Pricing</h2><p>Pricing information not listed. Contact the organization for current costs.</p></section>'
    correction = "/directory/manage/?" + urlencode({
        "type": "correct", "organization": name, "website": item["website"]
    })
    body = hero(name, f"{item['category']} · {location(item)}", BASE + category_slug + "/", category_title)
    body += f'''<div class="wrap dd-page-content">
      {notice()}
      <div class="dd-page-layout">
        <div>
          <section class="dd-page-panel"><h2>About</h2><p>{esc(item["description"])}</p></section>
          {blocks}
        </div>
        <aside>
          <section class="dd-page-panel">
            <h2>Official resources</h2><div class="dd-page-links">{"".join(sources)}</div>
            <p class="dd-information-note">Offerings and prices may change. Confirm details directly before making arrangements.</p>
            <p class="dd-information-note">Source research date: {esc(item["sourceChecked"])}. Not a guarantee of current accuracy.</p>
            <a href="{esc(correction)}">Request a correction or removal ↗</a>
          </section>
          <aside class="dd-app"><h2>Document your dance journey.</h2><p>Track classes and progress with the free AVOA app.</p><a class="pill" href="https://apps.apple.com/app/id6816141009">Get AVOA ↗</a></aside>
        </aside>
      </div>
      <p><a href="/directory/">Explore the interactive directory ↗</a></p>
    </div>'''
    return shell(name, item["description"], profile_path(item), body, shared)

def category_page(category, items, shared):
    path, title = CATEGORIES[category]
    rows = []
    for item in items:
        meta = [location(item), *item.get("styles", [])[:3]]
        rows.append(f'<li><a href="{esc(profile_path(item))}"><strong>{esc(item["name"])}</strong><span>{esc(" · ".join(v for v in meta if v))}</span></a></li>')
    body = hero(title, f"{len(items)} listings", BASE, "Browse by category")
    body += f'<div class="wrap dd-page-content">{notice()}<ul class="dd-browse-list">{"".join(rows)}</ul></div>'
    return shell(title, f"Browse {title.lower()} in the independent AVOA Dance Directory.", BASE + path + "/", body, shared)

def generate():
    data = json.loads((DIRECTORY / "listings.json").read_text(encoding="utf-8"))
    template = (DIRECTORY / "index.html").read_text(encoding="utf-8")
    # Reuse the project's existing navigation and footer.
    header = re.search(r"<header\b.*?</header>", template, re.S).group()
    footer = re.search(r"<footer\b.*?</footer>", template, re.S).group()
    shared = (header, footer)
    files = {}
    paths = {}
    data.sort(key=lambda item: item["name"].casefold())
    category_links = []
    for category, (path, title) in CATEGORIES.items():
        items = [item for item in data if item["category"] == category]
        files[f"{path}/index.html"] = category_page(category, items, shared)
        category_links.append(f'<li><a href="{BASE}{path}/"><strong>{esc(title)}</strong><span>{len(items)} listings</span></a></li>')
    for item in data:
        path = profile_path(item)
        relative = path.removeprefix(BASE) + "index.html"
        if relative in files or identity(item) in paths:
            raise SystemExit(f"Duplicate profile identity: {item['name']}")
        files[relative] = listing_page(item, shared)
        paths[identity(item)] = path
    body = hero("Browse the dance directory", "Explore organizations by category.")
    body += f'<div class="wrap dd-page-content">{notice()}<ul class="dd-browse-list">{"".join(category_links)}</ul></div>'
    files["index.html"] = shell("Browse by category", "Browse dance organizations by category.", BASE, body, shared)
    files["profile-paths.json"] = json.dumps(paths, ensure_ascii=False, indent=2) + "\n"
    return {path: value.encode("utf-8") for path, value in files.items()}

def checksums(files):
    return {path: hashlib.sha256(body).hexdigest() for path, body in sorted(files.items())}

def current_files():
    if OUT.is_symlink() or not OUT.is_dir():
        raise SystemExit("Refusing to manage a non-directory or symlink.")
    files = {}
    for path in OUT.rglob("*"):
        if path.is_symlink():
            raise SystemExit("Unexpected symlink inside generated directory; refusing overwrite.")
        if path.is_file() and path != OUT / MARKER:
            files[path.relative_to(OUT).as_posix()] = path.read_bytes()
    return files

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify current files without changing them")
    args = parser.parse_args()
    subprocess.run([sys.executable, str(ROOT / "scripts/validate_directory.py")], check=True)
    expected = generate()
    marker = json.dumps({"generator": "AVOA directory pages v1", "files": checksums(expected)}, indent=2).encode() + b"\n"
    exists = OUT.exists() or OUT.is_symlink()
    if exists:
        actual = current_files()
        try:
            prior = json.loads((OUT / MARKER).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            raise SystemExit("Existing explore folder is not recognized as generated; refusing overwrite.")
        if prior.get("generator") != "AVOA directory pages v1" or prior.get("files") != checksums(actual):
            raise SystemExit("Generated files have manual changes; refusing overwrite. Preserve and review them first.")
        if args.check:
            if actual != expected:
                raise SystemExit("Generated pages are stale. Regenerate before preview or deployment.")
            print(f"PASS: {len(expected)-1} HTML pages match listings; noindex retained.")
            return
    elif args.check:
        raise SystemExit("Generated pages not found. Run without --check first.")
    # Build all files before swapping; keep old tree until new tree is in place.
    with tempfile.TemporaryDirectory(prefix=".avoa-pages-", dir=DIRECTORY) as temp:
        staging = Path(temp) / "next"
        staging.mkdir()
        for relative, body in {**expected, MARKER: marker}.items():
            target = staging / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(body)
        backup = Path(temp) / "previous"
        if exists:
            OUT.rename(backup)
        try:
            staging.rename(OUT)
        except Exception:
            if backup.exists():
                backup.rename(OUT)
            raise
    print(f"Generated {len(expected)-1} HTML pages and a profile path map.")
    print("All pages remain noindex, nofollow. No sitemap or live site changes.")

if __name__ == "__main__":
    main()
