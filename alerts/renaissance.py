"""Reads Renaissance Cinemas (rnscinemas.com) and turns it into plain data.

One page per branch per day: /en/cinemas/<branch>/<DD-MM-YYYY>. The date strip on the page lists the days on sale.
Each movie block holds hall groups ("VIP", "Regular • Premium"), each followed by its times. A bookable time links
to its own booking page; a sold-out one is marked `disabled` and has no link. Sessions come out in the same shape
the VOX reader produces.
"""
from __future__ import annotations

import re
from concurrent.futures import ThreadPoolExecutor

from bs4 import BeautifulSoup

from .vtime import parse_vox_time, pretty_time

BASE = "https://rnscinemas.com"
SOURCE = "rns"
# key -> the site's address for the branch, and the name messages and the panel use
BRANCHES = {
    "madinaty": {"path": "madinty", "name": "Renaissance Madinaty"},
    "rehab": {"path": "al_rehab", "name": "Renaissance Al Rehab"},
    "downtown": {"path": "downtown", "name": "Renaissance Downtown"},
    "dandy": {"path": "dandy_mall", "name": "Renaissance Dandy Mall"},
    "san-stefano": {"path": "san_stephano", "name": "Renaissance San Stefano"},
    "semouha": {"path": "semoha", "name": "Renaissance Semouha"},
    "banha": {"path": "banha", "name": "Renaissance Banha"},
    "zagazig": {"path": "al-masrya-plaza-agazig", "name": "Renaissance Zagazig"},
}
CINEMAS = [b["name"] for b in BRANCHES.values()]


def branch_url(key: str, iso: str | None = None) -> str:
    url = f"{BASE}/en/cinemas/{BRANCHES[key]['path']}"
    return f"{url}/{iso[8:]}-{iso[5:7]}-{iso[:4]}" if iso else url


def screen_type(labels: list) -> str:
    """The hall group's name as a screen type: 'Regular • Premium' is an ordinary hall (Standard)."""
    if not labels or "Regular" in labels:
        return "Standard"
    return labels[0]


def parse_dates(html: str) -> list:
    """The days the date strip offers, as ISO dates."""
    soup = BeautifulSoup(html or "", "html.parser")
    out = set()
    for a in soup.select(".eventsDays a[href]"):
        m = re.search(r"/(\d{2})-(\d{2})-(\d{4})/?$", a["href"])
        if m:
            out.add(f"{m[3]}-{m[2]}-{m[1]}")
    return sorted(out)


def parse_day(html: str) -> list:
    """[{title, slug, poster, times: [(screen type, minutes, booking URL or None)]}] for one branch and day."""
    soup = BeautifulSoup(html or "", "html.parser")
    out = []
    for block in soup.select(".showtimes_location > .showtimes_data"):
        name = block.select_one(".venuename")
        link = block.select_one('a[href*="/movie/"]')
        if not name or not link:
            continue
        img = block.select_one("img[src]")
        exp, times = "Standard", []
        for part in block.find_all("div", recursive=False):
            classes = part.get("class") or []
            if "venuenameseats" in classes:
                exp = screen_type([x.get_text(" ", strip=True) for x in part.select(".bullitsdivitem")])
            elif "show_time_dates" in classes:
                for a in part.select("li > a"):
                    label = next((t.strip() for t in a.find_all(string=True, recursive=False) if t.strip()), "")
                    mins = parse_vox_time(label.lower().replace(" ", ""))
                    if mins is None:
                        continue
                    url = None if "disabled" in (a.get("class") or []) else (a.get("data-booking-url") or "").strip()
                    times.append((exp, mins, url or None))
        out.append({"title": name.get_text(" ", strip=True), "slug": link["href"].rstrip("/").rsplit("/", 1)[-1],
                    "poster": img["src"] if img else None, "times": times})
    return out


def sessions_for(movie: dict, iso: str, key: str, slug: str) -> list:
    out, by_id = [], {}
    for exp, mins, url in movie["times"]:
        sid = f"rns:{key}:{iso}:{mins}:{re.sub(r'[^a-z0-9]+', '-', exp.lower())}:{slug}"
        if sid in by_id:            # two halls at the same minute: bookable if either one is
            if url and not by_id[sid]["available"]:
                by_id[sid].update(available=True, url=url)
            continue
        by_id[sid] = {"id": sid, "slug": slug, "title": movie["title"], "date": iso, "cinema": BRANCHES[key]["name"],
                      "exp": exp, "min": mins, "time": pretty_time(mins), "available": bool(url),
                      "url": url or branch_url(key, iso)}
        out.append(by_id[sid])
    return out


def read_branches(fetch, today: str, workers: int = 6):
    """({branch: {iso: movies}}, [error text]). `fetch(url)` returns a page. A branch is all or nothing: one day
    that fails drops the whole branch for this run, so half a week never looks like the full picture."""
    def one(key):
        first = fetch(branch_url(key))
        dates = [d for d in parse_dates(first) if d >= today]
        if not dates:
            raise RuntimeError("its page lists no dates. The page layout may have changed.")
        days = {iso: parse_day(fetch(branch_url(key, iso))) for iso in dates}
        if not any(days.values()):
            raise RuntimeError("it lists no movies on any day. The page layout may have changed.")
        return days

    read, errors = {}, []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        jobs = {key: pool.submit(one, key) for key in BRANCHES}
        for key, job in jobs.items():
            try:
                read[key] = job.result()
            except Exception as e:  # noqa: BLE001
                errors.append(f"{key}: {e}")
    return read, errors
