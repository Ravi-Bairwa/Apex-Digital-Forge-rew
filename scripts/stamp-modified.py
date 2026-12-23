#!/usr/bin/env python3
"""Stamp a 'last modified' date on pages so crawlers (Ahrefs, Google) can see freshness.

Usage (run from the repo root before committing):
  python3 scripts/stamp-modified.py            # stamps every indexable HTML page changed vs HEAD
  python3 scripts/stamp-modified.py a.html b.html   # stamps the files you name
  python3 scripts/stamp-modified.py --all      # stamps every indexable page

Idempotent: it replaces its own <!-- modified-stamp --> block each run, and skips noindex pages.
"""
import datetime, glob, re, subprocess, sys

TZ = "+05:30"
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
today = datetime.datetime.now(IST).date().isoformat()
ts = f"{today}T00:00:00{TZ}"
BLOCK = re.compile(r"[ \t]*<!-- modified-stamp -->.*?<!-- /modified-stamp -->\n?", re.S)

def targets(args):
    if "--all" in args:
        return sorted(glob.glob("*.html") + glob.glob("blog/*.html"))
    files = [a for a in args if a.endswith(".html")]
    if files:
        return files
    out = subprocess.run(["git", "diff", "--name-only", "HEAD", "--", "*.html"], capture_output=True, text=True).stdout
    return [f for f in out.split() if f]

def stamp(path):
    html = open(path, encoding="utf-8").read()
    if re.search(r'<meta[^>]+name=["\']robots["\'][^>]+noindex', html, re.I):
        return False
    m = re.search(r'<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']+)["\']', html, re.I)
    if not m:
        return False
    url = m.group(1)
    block = (
        "  <!-- modified-stamp -->\n"
        f'  <meta property="article:modified_time" content="{ts}">\n'
        f'  <meta property="og:updated_time" content="{ts}">\n'
        f'  <script type="application/ld+json">{{"@context":"https://schema.org","@type":"WebPage","url":"{url}","dateModified":"{ts}"}}</script>\n'
        "  <!-- /modified-stamp -->\n"
    )
    new = BLOCK.sub("", html)
    if "dateModified" in new or "article:modified_time" in new:
        return False  # page already manages its own modified date
    if "</head>" not in new:
        return False
    new = new.replace("</head>", block + "</head>", 1)
    if new != html:
        open(path, "w", encoding="utf-8").write(new)
    return True

if __name__ == "__main__":
    done = [f for f in targets(sys.argv[1:]) if stamp(f)]
    print(f"Stamped {len(done)} page(s) with {ts}")
