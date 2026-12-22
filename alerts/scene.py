"""Reads Scene Cinemas (Cairo Festival City and District 5) pages and turns them into plain data.

Each page carries its programme as JSON (`window.SCENE_BRANCH_PROGRAM`): the home page has a week of every movie,
a movie page has that movie's week (which starts at its release date for pre-sales). Sessions come out in the same
shape the VOX reader produces, so the rest of the engine does not care which site a showtime came from.
"""
from __future__ import annotations

import json
import re
from urllib.parse import urlencode

from .vtime import parse_vox_time, pretty_time

# Scene has two branches, each with its own pages. The name is what messages and the panel call the cinema.
BRANCHES = {
    "cfc": {"base": "https://scenecinemas.com/english/cfc", "name": "Scene CFC"},
    "district5": {"base": "https://scenecinemas.com/english/d5", "name": "Scene District 5"},
}
CINEMAS = [b["name"] for b in BRANCHES.values()]
# Scene keeps its ticket prices in one table inside the script that runs its booking screen.
PRICES_URL = "https://scenecinemas.com/assets/branch/js/booking.js"
PRICE_KEYS = {"cfc": "cfc", "d5": "district5"}
SOURCE = "scene"


def norm(slug: str) -> str:
    """Scene writes resident_evil, VOX writes resident-evil: compare them without caring about the separator."""
    return re.sub(r"[^a-z0-9]+", "-", str(slug).lower()).strip("-")


def home_url(branch: str) -> str:
    return BRANCHES[branch]["base"]


def public_movie_url(branch: str, raw_slug: str) -> str:
    return f"{BRANCHES[branch]['base']}/movie-details/{raw_slug}.html"


def program(html: str) -> dict:
    """The JSON programme inside a page. Raises when it is not there, so a changed site is reported, not ignored."""
    m = re.search(r"window\.SCENE_BRANCH_PROGRAM\s*=\s*", html)
    if not m:
        raise RuntimeError("the page has no programme data. The page layout may have changed.")
    return json.JSONDecoder().raw_decode(html, m.end())[0]


def parse_prices(script: str) -> dict:
    """{branch: {screen type: [ticket prices in EGP, lowest first]}}. Raises when the table is not there."""
    table = re.search(r"const PRICES = \{(.*?)\n  \};", script, re.S)
    out = {}
    if table:
        parts = re.split(r"^\s*(cfc|d5): \{", table[1], flags=re.M)
        for key, body in zip(parts[1::2], parts[2::2]):
            for quoted, plain, seats in re.findall(r"(?:'([^']+)'|(\w[\w ]*)): \[(.*?)\]", body, re.S):
                prices = sorted({int(x) for x in re.findall(r"price:\s*(\d+)", seats)})
                if prices:
                    out.setdefault(PRICE_KEYS[key], {})[quoted or plain] = prices
    if not out:
        raise RuntimeError("the booking script has no price table. Its layout may have changed.")
    return out


def parse_listing(html: str) -> list:
    """[(raw_slug, title)] for every movie on the cinema's home page."""
    return [(f["slug"], f.get("title") or f["slug"]) for f in program(html).get("films") or [] if f.get("slug")]


def parse_movie_page(html: str, slug: str, title: str, raw_slug: str, branch: str = "cfc"):
    """(title, {iso date: [sessions]}) from a movie page."""
    data = program(html)
    film = data.get("film")
    if not film:
        raise RuntimeError("the movie page has no movie data. The page layout may have changed.")
    title = title if title and title != raw_slug else film.get("title") or raw_slug
    online = data.get("online_orders") is not False
    out = {}
    for iso, groups in (film.get("days") or {}).items():
        found = {}
        for group in groups:
            exp = (group.get("format") or "Standard").strip()
            for show in group.get("shows") or []:
                mins = parse_vox_time(show.get("time", ""))
                if mins is None:
                    continue
                seats = show.get("seats") or {}
                available = online and not (seats.get("closed") or seats.get("sold") or seats.get("left") == 0)
                # Same identity as the old site gave, so times the bot has seen are not announced again.
                # Two halls can start together: that is one entry, bookable if either of them is.
                sid = f"scene:{branch}:{iso}:{mins}:{norm(exp)}:{slug}"
                if sid in found and (found[sid]["available"] or not available):
                    continue
                url = public_movie_url(branch, raw_slug)
                if available and show.get("event_id"):
                    url += "?" + urlencode({"day": iso, "time": show["time"], "format": exp,
                                            "hall": show.get("hall") or "", "event": show["event_id"]})
                found[sid] = {"id": sid, "slug": slug, "title": title, "date": iso,
                              "cinema": BRANCHES[branch]["name"], "exp": exp, "min": mins,
                              "time": pretty_time(mins), "available": available, "url": url}
        if found:
            out[iso] = list(found.values())
    return title, out
