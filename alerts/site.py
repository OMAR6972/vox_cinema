"""python -m alerts.site  ->  writes showtimes.json, the data the website (app.html) reads.

Separate from the alert run on purpose: it reads every chain in full (including Scene times for films nobody
tracks), sends no messages and never saves the bot's memory, so it cannot disturb alerts.
"""
from __future__ import annotations

import copy
import logging
from datetime import datetime, timezone

from . import elcinema, prices as seat_prices, renaissance, scene
from .engine import ROOT, Engine, read_json, write_json
from .vtime import today_cairo

log = logging.getLogger("vox_site")
OUT = "showtimes.json"
PRICES = "prices.json"      # VOX and Renaissance prices, remembered for two weeks


def chain_of(sid: str) -> str:
    head = str(sid).split(":", 1)[0]
    return head if head in ("scene", "elc", "rns") else "vox"


def rows(sessions: dict, today: str) -> list:
    out = []
    for day, items in sessions.items():
        if day < today:
            continue
        for s in items:
            chain = chain_of(s["id"])
            cinema = s["cinema"] or ""
            if chain == "vox" and not cinema.startswith("VOX "):
                cinema = f"VOX {cinema}"
            url = s.get("url") or ""
            r = {"m": s["slug"], "d": day, "c": cinema, "h": chain, "e": s.get("exp") or "Standard", "t": s["min"],
                 "a": int(bool(s.get("available"))), "u": url if url.startswith("https://") else ""}
            if s.get("nobook") or s.get("noOnline"):
                r["n"] = 1          # the cinema has no online booking for this one
            if s.get("price"):
                r["p"] = [s["price"]]
            out.append(r)
    return sorted(out, key=lambda r: (r["d"], r["c"], r["m"], r["e"], r["t"]))


def carry_over(new: list, old: list, failed, today: str) -> list:
    """Adds back the old rows of anything that could not be read this time (`failed(row)` is True)."""
    key = lambda r: (r["d"], r["c"], r["m"], r["e"], r["t"])
    have = {key(r) for r in new}
    kept = [r for r in old if r["d"] >= today and failed(r) and key(r) not in have]
    return sorted(new + kept, key=key)


def add_scene_prices(shows: list, prices: dict, old: list) -> None:
    """Scene prices depend on branch and screen type. Without a fresh table, the last known ones stay."""
    keys = {b["name"]: k for k, b in scene.BRANCHES.items()}
    last = {(r["c"], r["e"]): r["p"] for r in old if r["h"] == "scene" and r.get("p")}
    for r in shows:
        if r["h"] != "scene":
            continue
        p = prices.get(keys.get(r["c"]), {}).get(r["e"]) if prices else last.get((r["c"], r["e"]))
        if p:
            r["p"] = p


def make_engine(state: dict, **readers) -> Engine:
    state = copy.deepcopy(state)
    wanted = set((state.get("scene") or {}).get("listing") or {})
    config = {"settings": {"elcMinutes": 0, "rnsMinutes": 0}, "people": [],
              "watches": [{"id": s, "slug": s} for s in sorted(wanted)]}
    return Engine(config, state, None, **readers)


def build(eng: Engine, old: dict, scene_prices: dict | None = None) -> dict:
    eng.crawl()
    today = today_cairo(eng.now)
    elc_bad = {t["name"] for k, t in elcinema.THEATERS.items() if k not in eng.elc_ok}
    rns_bad = {b["name"] for k, b in renaissance.BRANCHES.items() if k not in eng.rns_ok}
    scene_listing = (eng.state.get("scene") or {}).get("listing") or {}
    scene_keys = {b["name"]: k for k, b in scene.BRANCHES.items()}

    def failed(r):
        if r["h"] == "elc":
            return r["c"] in elc_bad
        if r["h"] == "rns":
            return r["c"] in rns_bad
        if r["h"] == "scene":
            br = scene_keys.get(r["c"])
            if br not in eng.scene_ok:
                return True
            return br in (scene_listing.get(r["m"], {}).get("raws") or {}) and (r["m"], br) not in eng.scene_done
        return False    # VOX is all or nothing: a failed read stops the whole run

    shows = carry_over(rows(eng.snapshot["sessions"], today), old.get("shows") or [], failed, today)
    add_scene_prices(shows, scene_prices or {}, old.get("shows") or [])
    movies = []
    for m in eng.movies_doc()["movies"]:
        path = eng.poster_path(m["slug"])
        poster = f"posters/{path.name}" if path else (m.get("poster") or "")
        movies.append({"slug": m["slug"], "title": m["title"], "status": m["status"],
                       "release": m.get("release"),
                       "poster": poster if poster.startswith(("posters/", "https://")) else ""})
    down = elc_bad | rns_bad | {b["name"] for k, b in scene.BRANCHES.items() if k not in eng.scene_ok}
    return {"movies": movies, "shows": shows, "missed": sorted(down | {r["c"] for r in shows if failed(r)})}


def main() -> int:
    import time

    from check_showtimes import SCENE_HEADERS, VOX_HEADERS, PacedFetch, booking_session, fetch_page
    from .vox import BASE

    logging.basicConfig(level=logging.INFO, format="%(message)s")
    eng = make_engine(read_json(ROOT / "alerts-state.json", {}),
                      fetch=lambda path: fetch_page(BASE + path, VOX_HEADERS),
                      scene_fetch=lambda url, xhr=False: fetch_page(url, SCENE_HEADERS if xhr else VOX_HEADERS),
                      elc=elcinema.Client(),
                      rns_fetch=lambda url: fetch_page(url, VOX_HEADERS))
    old = read_json(ROOT / OUT, {})
    try:
        prices = scene.parse_prices(fetch_page(scene.PRICES_URL, VOX_HEADERS))
    except Exception as e:  # noqa: BLE001 - prices are extra; the times must still be written
        log.warning("Scene prices skipped: %s", e)
        prices = {}
    doc = build(eng, old, prices)
    paced = PacedFetch(fetch_page, time.sleep, booking_session)
    cache = read_json(ROOT / PRICES, {})
    if seat_prices.refresh(cache, doc["shows"], eng.now, today_cairo(eng.now),
                           {"vox": lambda url: seat_prices.read_vox(url, paced),
                            "rns": lambda url: seat_prices.read_rns(url, paced)}):
        write_json(ROOT / PRICES, cache)
    seat_prices.add_to(doc["shows"], cache)
    for chain in ("vox", "scene", "elc", "rns"):
        log.info("%s: %d times", chain, sum(r["h"] == chain for r in doc["shows"]))
    if any(doc[k] != old.get(k) for k in doc):
        write_json(ROOT / OUT, {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds"), **doc})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
