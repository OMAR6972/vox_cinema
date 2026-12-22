"""Ticket prices for VOX and Renaissance, which only print them on the seat screen of a booking.

The seat screen is opened as a guest and only read: no seat is selected, held or bought. Prices rarely change, so
each cinema and screen type is read once in two weeks, from up to three shows, and remembered in prices.json.
"""
from __future__ import annotations

import logging
import re
from collections import Counter
from datetime import datetime, timedelta

from bs4 import BeautifulSoup

log = logging.getLogger("vox_prices")
KEEP = timedelta(days=14)      # how long a price is trusted before the seat screen is read again
RETRY = timedelta(days=1)      # a cinema that could not be read is left alone until tomorrow
PER_RUN = 8                    # at most this many cinema screen types in one run
SAMPLES = 3                    # seat screens opened for each of them
# concerts and the like are priced on their own, so they neither set a price nor get one
EVENT = re.compile(r"live-viewing|live-in-|world-tour|concert")
RNS_START = "https://rnscinemas.com/en/start_booking/"


def parse_vox(html: str) -> list:
    """The prices in the seat map's key: <li class="seat ..." data-price="220.00 EGP per ticket">."""
    soup = BeautifulSoup(html or "", "html.parser")
    found = (re.match(r"\s*(\d+)(?:\.\d+)?\s*EGP", li["data-price"]) for li in soup.select("li.seat[data-price]"))
    return sorted({int(m[1]) for m in found if m})


def parse_rns(html: str) -> list:
    """The prices in the seat screen's list of seat categories: 'Regular 150EGP'."""
    soup = BeautifulSoup(html or "", "html.parser")
    found = (re.search(r"(\d+)\s*EGP", li.get_text(" ", strip=True)) for li in soup.select(".seats_category li"))
    return sorted({int(m[1]) for m in found if m})


def read_vox(url: str, fetch) -> list:
    from check_showtimes import vox_seat_map
    return parse_vox(vox_seat_map(url, fetch))


def read_rns(url: str, fetch) -> list:
    from check_showtimes import VOX_HEADERS
    with fetch.session() as get:            # the booking page first: it gives the visit its cookie
        get(url, VOX_HEADERS)
        xhr = {**VOX_HEADERS, "X-Requested-With": "XMLHttpRequest", "Referer": url}
        return parse_rns(get(RNS_START + url.rsplit("/", 1)[-1], xhr).body)


def key_of(row: dict) -> str:
    return f"{row['c']}|{row['e']}"


def due(entry: dict | None, now: datetime) -> bool:
    if not entry:
        return True
    age = now - datetime.fromisoformat(entry["at"])
    return age >= (RETRY if entry.get("failed") else KEEP)


def samples(rows: list, today: str) -> list:
    """A few shows of the busiest film, spread over one day's start times. They land in different halls, and a
    hall only lists the seat types it has, so one show can miss the regular price."""
    first = [r for r in rows if r["m"] == rows[0]["m"] and (r["d"] == today) == (rows[0]["d"] == today)]
    by_time = list({r["t"]: r for r in sorted(first, key=lambda r: (r["t"], r["d"]), reverse=True)}.values())[::-1]
    last = len(by_time) - 1
    return [by_time[i] for i in sorted({round(last * n / (SAMPLES - 1)) for n in range(SAMPLES)})]


def refresh(cache: dict, shows: list, now: datetime, today: str, readers: dict) -> bool:
    """Reads the seat screens that are due (never-read first). `readers` maps a chain to read(url) -> prices.
    Returns True when the cache changed."""
    usable = [r for r in shows if r["h"] in readers and r["a"] and "/booking/" in r["u"] and r["d"] >= today
              and not EVENT.search(r["m"])]
    busy = Counter((key_of(r), r["m"]) for r in usable)
    wanted = {}
    # the film with the most shows is the ordinary-priced one; tomorrow or later, as a show about to start
    # may no longer open its seat screen
    for r in sorted(usable, key=lambda r: (-busy[key_of(r), r["m"]], r["d"] == today, r["d"], r["t"])):
        wanted.setdefault(key_of(r), []).append(r)
    queue = sorted((k for k in wanted if due(cache.get(k), now)), key=lambda k: (k in cache, cache.get(k, {}).get("at", ""), k))
    for key in queue[:PER_RUN]:
        found, error = set(), None
        for row in samples(wanted[key], today):
            try:
                found.update(readers[row["h"]](row["u"]))
            except Exception as e:  # noqa: BLE001 - prices are extra; the times must still be written
                error = e
        if found:
            cache[key] = {"p": sorted(found), "at": now.isoformat(timespec="seconds")}
        else:
            log.warning("price for %s skipped: %s", key, error or "the seat screen lists no prices")
            cache[key] = {**cache.get(key, {}), "at": now.isoformat(timespec="seconds"), "failed": True}
    return bool(queue)


def add_to(shows: list, cache: dict) -> None:
    for r in shows:
        p = cache.get(key_of(r), {}).get("p")
        if p and r["h"] in ("vox", "rns") and not EVENT.search(r["m"]):
            r["p"] = p
