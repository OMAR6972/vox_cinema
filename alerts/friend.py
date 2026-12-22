"""A friend's own settings screen (my.html), opened inside Telegram from a keyboard button.

The page gets the friend's current watches in its address and hands the choice back with Telegram's sendData, so it
needs no server and no GitHub key. Everything that comes back is checked here, and it can only ever change the
watches of the person who sent it.
"""
from __future__ import annotations

import base64
import hashlib
import json
import re

from . import formatter as F

URL = "https://omar6972.github.io/vox_cinema/my.html"
MAX_WATCHES = 30
BUTTON = "⚙️ My movies"
_DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_TIME = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def mine(engine, p) -> list:
    """The watches this person gets alerts from."""
    out = []
    for w in engine.config.get("watches", []):
        ws = engine.state["watches"].get(w["id"], {})
        if w.get("active", True) and p["id"] in (w.get("recipients") or []) \
                and p["id"] not in ws.get("booked", []) and p["id"] not in ws.get("stopped", []):
            out.append(w)
    return out


def keyboard(engine, p, chat_id):
    """The "My movies" button, carrying this person's current choices. Telegram only allows it in a private chat."""
    if int(chat_id) <= 0:
        return None
    keys = ("id", "slug", "title", "cinemas", "experiences", "dates", "dateRanges", "weekdays", "times",
            "timeRanges", "flex", "includeSoldOut")
    data = [{k: w[k] for k in keys if w.get(k) not in (None, [], False)} for w in mine(engine, p)]
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    base = (engine.config.get("settings") or {}).get("friendUrl") or URL
    url = f"{base}?d={base64.urlsafe_b64encode(raw).decode().rstrip('=')}"
    return {"keyboard": [[{"text": BUTTON, "web_app": {"url": url}}]], "resize_keyboard": True, "is_persistent": True}


def _list(value, ok, limit=40):
    if not isinstance(value, list):
        return []
    out = []
    for v in value[:limit]:
        if ok(v) and v not in out:
            out.append(v)
    return out


def _ranges(value, pattern, ordered):
    out = []
    for r in value[:10] if isinstance(value, list) else []:
        if isinstance(r, list) and len(r) == 2 and all(isinstance(x, str) and pattern.match(x) for x in r):
            out.append(sorted(r) if ordered else list(r))
    return out


def settings_from(data, cinemas, experiences) -> dict:
    """Only known names and well-formed days and times get through."""
    return {
        "cinemas": _list(data.get("cinemas"), lambda v: v in cinemas),
        "experiences": _list(data.get("experiences"), lambda v: v in experiences),
        "weekdays": _list(data.get("weekdays"), lambda v: type(v) is int and 0 <= v <= 6),
        "dates": sorted(_list(data.get("dates"), lambda v: isinstance(v, str) and bool(_DAY.match(v)))),
        "dateRanges": _ranges(data.get("dateRanges"), _DAY, True),
        "times": sorted(_list(data.get("times"), lambda v: isinstance(v, str) and bool(_TIME.match(v)))),
        "timeRanges": _ranges(data.get("timeRanges"), _TIME, False),
        "flex": data.get("flex") if data.get("flex") in (15, 30, 60, 90, 120) else 30,
        "includeSoldOut": bool(data.get("includeSoldOut")),
    }


def apply(engine, p, chat_id, raw, doc):
    """One Save or Stop from the page. `doc` is movies.json."""
    data = json.loads(raw)
    watches = engine.config.setdefault("watches", [])
    old = next((w for w in mine(engine, p) if w["id"] == data.get("id")), None)

    def reply(text):
        engine.tg.send(chat_id, text, keyboard(engine, p, chat_id))

    if data.get("op") == "stop":
        if old:
            engine._stop(p, old["id"], "stop", chat_id, None)
            reply("Your list is up to date.")
        return
    if data.get("op") != "save":
        return

    slug = old["slug"] if old else data.get("slug")
    movies = {m["slug"]: m for m in doc.get("movies") or []}
    if not old and slug not in movies:
        return reply("I couldn't find that movie. Tap ⚙️ My movies and try again.")
    if not old:   # the page was out of date: they already track it, so change that one
        old = next((w for w in mine(engine, p) if w["slug"] == slug), None)
    if not old and len(mine(engine, p)) >= MAX_WATCHES:
        return reply(f"You're tracking {MAX_WATCHES} movies, which is the limit. Stop one first.")

    had = old or {}
    cinemas = set(doc.get("cinemas") or []) | set(had.get("cinemas") or [])
    exps = set(doc.get("experiences") or []) | set(had.get("experiences") or [])
    title = had.get("title") or movies[slug]["title"]
    nonce = hashlib.sha1(f"{p['id']}{slug}{engine.now.isoformat()}{raw}".encode()).hexdigest()[:12]
    send_now = bool(data.get("sendNow"))

    if old and old.get("recipients") == [p["id"]]:
        w = old
        if send_now:
            w["introNonce"] = nonce
    else:   # new, or shared with others: they get their own copy, so nobody else's alerts change
        if old:
            old["recipients"] = [r for r in old["recipients"] if r != p["id"]]
        wid = f"{slug}-{p['id'][:6]}"
        if any(x["id"] == wid for x in watches):
            wid = f"{wid}-{nonce[:4]}"
        w = {"id": wid, "slug": slug, "title": title, "recipients": [p["id"]], "active": True, "intro": send_now}
        watches.insert(0, w)
    w.update(settings_from(data, cinemas, exps))
    ws = engine.state["watches"].setdefault(w["id"], {})
    for key in ("booked", "stopped"):
        if p["id"] in ws.get(key, []):
            ws[key].remove(p["id"])
    engine.config_dirty = True
    engine.tell_admin(p, f"ℹ️ {p.get('name')} saved their settings for {title}.")
    reply(f"✅ Saved: {F.b(title)}\n{F.i(F.describe_watch(w))}")
