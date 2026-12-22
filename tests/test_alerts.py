import pytest
import json
from datetime import datetime, timezone
from pathlib import Path

from alerts import formatter as F
from alerts.discord import send as real_discord_send   # other tests swap Discord's send; keep the real one
from alerts.engine import Engine
from alerts.matcher import evaluate, sessions_for_watch
from alerts.vox import parse_coming_soon, parse_showtimes_page
from alerts.vtime import parse_hhmm, parse_vox_time, pretty_time, weekday_of

FIX = Path(__file__).parent / "fixtures_alerts"
html = lambda n: (FIX / n).read_text(encoding="utf-8")
NOW = datetime(2026, 10, 28, 10, 0, tzinfo=timezone.utc)  # 12:00 Cairo


def sess(i, date, mins, slug="m", cinema="C", exp="Standard", available=True):
    return {"id": i, "slug": slug, "title": slug.title(), "date": date, "cinema": cinema, "exp": exp,
            "min": mins, "time": pretty_time(mins), "available": available, "url": f"https://x/{i}"}


def test_time_helpers():
    assert parse_vox_time("7:45pm") == 19 * 60 + 45
    assert parse_vox_time("12:30am") == 24 * 60 + 30
    assert parse_hhmm("00:15") == 24 * 60 + 15
    assert pretty_time(24 * 60 + 30) == "12:30 AM"
    assert weekday_of("2026-10-28") == 3  # Wednesday


def test_parse_fixtures():
    p = parse_showtimes_page(html("showtimes_20261028.html"))
    assert p.looks_right and p.sessions and "clayface" in p.movies
    assert p.dates == sorted(p.dates)
    assert parse_coming_soon(html("comingsoon.html"))[0]["slug"] == "the-mongoose"
    d = parse_showtimes_page(html("showtimes_20261217.html"))
    assert all(s["date"] == "2026-12-17" for s in d.sessions)



class FakeTG:
    def __init__(self):
        self.sent, self.queue, self.photos, self.username = [], [], [], "bot"

    def send(self, chat, text, buttons=None, silent=False):
        self.sent.append((chat, text, buttons))

    def send_photo(self, chat, path, caption_html=None, silent=True):
        self.photos.append((chat, str(path), caption_html or ""))

    def updates(self, offset):
        q, self.queue = self.queue, []
        return q

    def answer_callback(self, *a, **k):
        pass

class FakeVox:
    def __init__(self):
        self.days = {"2026-10-28": [sess("a", "2026-10-28", 19 * 60, slug="dune", cinema="Almaza")]}

    def __call__(self, path):
        if path.startswith("/movies/comingsoon"):
            return "<html></html>"
        d = path.split("d=")[1] if "d=" in path else "2026-10-28"
        d = d if "-" in d else f"{d[:4]}-{d[4:6]}-{d[6:]}"
        items = ""
        for s in self.days.get(d, []):
            items += (f'<article class="movie-compare" data-slug="{s["slug"]}"><div class="movie-hero"><h2>{s["title"]}</h2></div>'
                      f'<div class="dates"><h3>{s["cinema"]}</h3><ol class="showtimes"><li><strong>{s["exp"]}</strong><ol>'
                      f'<li data-id="{s["id"]}"><a class="showtime" href="/booking/{s["id"]}">{s["time"].replace(" ", "").lower()}</a></li>'
                      f'</ol></li></ol></div></article>')
        tabs = "".join(f'<li><a href="/showtimes?d={x.replace("-", "")}">{x}</a></li>' for x in sorted(self.days))
        return (f'<nav class="date-filter"><ol>{tabs}</ol></nav>'
                f'<form class="auto-submit"><input name="d" value="{d.replace("-", "")}"></form>{items}')




def make(cfg, state=None, vox=None, tg=None, scene=None, elc=None, rns_fetch=None):
    return Engine(cfg, state or {}, tg or FakeTG(), vox or FakeVox(), owner_chat_id="111", now=NOW, sleep=lambda s: None,
                  scene_fetch=scene, elc=elc, rns_fetch=rns_fetch)


def scene_page(data):
    return f"<html><script>\nwindow.SCENE_BRANCH_PROGRAM = {json.dumps(data)};\n</script></html>"


class FakeScene:
    """Serves both branches in Scene's page format. Tests can add a time or a movie to what 'the site' shows."""
    def __init__(self):
        self.b = json.loads(html("scene_programs.json"))
        self.down = set()

    def add_time(self, label="11:45 PM", day="28-10-2026", branch="cfc"):
        iso = f"{day[6:]}-{day[3:5]}-{day[:2]}"
        exp = self.b[branch]["days"][iso][0][0]
        self.b[branch]["days"][iso].append([exp, label, True])

    def add_movie(self, slug, title, branch="cfc"):
        self.b[branch]["listing"].append([slug, title])

    def __call__(self, url, xhr=False):
        br = "district5" if "/english/d5" in url else "cfc"
        if br in self.down or "all" in self.down:
            raise RuntimeError("Scene is down")
        data = self.b[br]
        if "/movie-details/" not in url:
            return scene_page({"films": [{"slug": s, "title": t} for s, t in data["listing"]]})
        days = {}
        for iso, shows in data["days"].items():
            days[iso] = [{"format": exp, "shows": [{"time": t, "event_id": f"e{n}", "hall": "Screen 1",
                                                    "seats": {"sold": not ok, "left": 5 if ok else 0}}]}
                         for n, (exp, t, ok) in enumerate(shows)]
        return scene_page({"online_orders": True, "film": {"title": data["page_title"], "days": days}})


def CFG():
    return {"settings": {"summaryTime": "23:59"},
            "people": [{"id": "me", "name": "Omar", "owner": True},
                       {"id": "f", "name": "Sara", "invite": "tok"}],
            "watches": [{"id": "w1", "slug": "dune", "title": "Dune", "recipients": ["me", "f"], "cinemas": ["Almaza"]}]}


def test_matcher_rules():
    w = {"slug": "m", "title": "M", "weekdays": [5], "times": ["20:00"], "flex": 30}  # Fridays, around 8 PM
    fri, sat = "2026-12-18", "2026-12-19"
    # first showtimes ever: always a message, even when the chosen day is not out
    p = evaluate(w, [sess("a", sat, 600)], opening=True)
    assert p["kind"] == "opening" and p["yourDay"] == []
    # later, new times on another day stay silent
    assert evaluate(w, [sess("a", sat, 600), sess("b", sat, 700)], seen={"a"}) is None
    # your day shows up: message with only the new times, closest to 8 PM marked
    p = evaluate(w, [sess("a", sat, 600), sess("b", fri, 20 * 60), sess("c", fri, 13 * 60)], seen={"a"})
    assert p["kind"] == "new" and [d["date"] for d in p["days"]] == [fri] and p["days"][0]["mode"] == "match"
    # extra time on a day that already had showtimes = "added", and only the new time is listed
    s = [sess("b", fri, 20 * 60), sess("c", fri, 13 * 60, exp="GOLD")]
    p = evaluate(w, s, seen={"b"})
    assert p["kind"] == "added" and p["newExps"] == ["GOLD"]
    assert [x["id"] for x in p["days"][0]["sessions"]] == ["c"]
    # nothing new: nothing sent
    assert evaluate(w, s, seen={"b", "c"}) is None
    # no day chosen: every new day counts
    assert evaluate({"slug": "m", "title": "M"}, [sess("a", sat, 600)], seen=set())["kind"] == "new"
    # nothing near your time on your day: closest first
    far = evaluate(w, [sess("z", fri, 13 * 60)], seen=set())
    assert far["days"][0]["mode"] == "closest"


def test_filters_and_dedupe():
    snap = {"sessions": {"2026-10-28": [sess("a", "2026-10-28", 600, exp="IMAX", available=False),
                                        sess("b", "2026-10-28", 600, exp="IMAX"),
                                        sess("c", "2026-10-28", 700, cinema="Other")]}}
    w = {"slug": "m", "cinemas": ["C"], "experiences": ["imax"]}
    out = sessions_for_watch(snap, w, "2026-10-28")
    assert [s["id"] for s in out] == ["b"]
    w2 = dict(w, includeSoldOut=True)
    assert [s["id"] for s in sessions_for_watch(snap, w2, "2026-10-28")] == ["b"]


def test_messages_text():
    w = {"slug": "m", "title": "M & Co", "weekdays": [3], "times": ["19:30"], "includeSoldOut": True}
    wed = "2026-10-28"
    s = [sess("a", wed, 19 * 60 + 30), sess("b", wed, 21 * 60, available=False)]
    txt = F.render_watch_message(evaluate(w, s, seen=set()))
    assert "NEW SHOWTIMES ON YOUR DAY" in txt and "M &amp; Co" in txt and "exactly your time" in txt
    assert "<s>9:00 PM</s>" in txt and "sold out" not in txt and "🆕" not in txt and "Why you got this" in txt
    # a time that cannot be booked has no link at all
    assert 'href="https://x/b"' not in txt and 'href="https://x/a"' in txt
    op = F.render_watch_message(evaluate(w, [sess("c", "2026-10-29", 600)], opening=True))
    assert "FIRST SHOWTIMES ARE OUT" in op and "is not out yet" in op and "stay silent" in op
    added = F.render_watch_message(evaluate(w, [sess("a", wed, 600), sess("n", wed, 700, exp="GOLD")], seen={"a"}))
    assert "NEW SHOWTIMES ADDED" in added and "GOLD showtimes" in added and "10:00 AM" not in added
    wait = F.render_watch_message(evaluate(w, [], intro=True))
    assert "NOW TRACKING" in wait and "No showtimes are out for it yet." in wait and "first showtimes" in wait


def test_migration_turns_news_into_roundup():
    from alerts.engine import migrate_config
    cfg = {"settings": {"newWindowHours": 6},
           "people": [{"id": "a", "alerts": {"newWeek": False, "newMovies": True, "comingSoon": False, "dailySummary": False}},
                      {"id": "b", "alerts": {"newWeek": False, "newMovies": False, "comingSoon": False, "dailySummary": False}}],
           "watches": [{"id": "w", "mode": "mine"}]}
    assert migrate_config(cfg)
    assert cfg["people"][0]["alerts"] == {"dailySummary": True} and cfg["people"][1]["alerts"] == {"dailySummary": False}
    assert "newWindowHours" not in cfg["settings"] and "mode" not in cfg["watches"][0]
    assert not migrate_config(cfg)


def test_first_run_is_silent_then_new_showtime_alerts():
    vox, tg = FakeVox(), FakeTG()
    st = make(CFG(), vox=vox, tg=tg).run()
    assert tg.sent == []
    vox.days["2026-10-28"].append(sess("b", "2026-10-28", 21 * 60, slug="dune", cinema="Almaza"))
    tg.queue = [{"update_id": 1, "message": {"text": "/start tok", "chat": {"id": 222}}}]
    st = make(CFG(), st, vox, tg).run()
    assert st["links"]["f"] == 222
    got = [(str(c), t, b) for c, t, b in tg.sent if "9:00 PM" in t]
    assert sorted(c for c, *_ in got) == ["111", "222"]
    assert [x["callback_data"] for x in got[0][2][0]] == ["booked:w1", "stop:w1"]
    assert "Why you got this" in got[0][1]


def test_stop_removes_person_from_the_movie_in_config_and_tells_owner_once():
    vox, tg = FakeVox(), FakeTG()
    cfg = CFG()
    st = make(cfg, vox=vox, tg=tg).run()
    tg.queue = [{"update_id": 1, "message": {"text": "/start tok", "chat": {"id": 222}}}]
    st = make(cfg, st, vox, tg).run()
    tg.sent.clear()
    tg.queue = [{"update_id": i, "callback_query": {"id": f"q{i}", "data": "stop:w1", "message": {"chat": {"id": 222}}}}
                for i in range(2, 6)]
    eng = make(cfg, st, vox, tg)
    eng.run()
    assert eng.config["watches"][0]["recipients"] == ["me"] and eng.config_dirty
    texts = [(str(c), t) for c, t, _ in tg.sent]
    assert len([1 for c, t in texts if c == "222" and "won't get any more alerts" in t]) == 1
    assert len([1 for c, t in texts if c == "111" and "Sara stopped tracking Dune" in t]) == 1
    # a new showtime now reaches only Omar
    tg.sent.clear()
    vox.days["2026-10-28"].append(sess("c", "2026-10-28", 22 * 60, slug="dune", cinema="Almaza"))
    make(eng.config, eng.state, vox, tg).run()
    assert [str(c) for c, t, _ in tg.sent if "10:00 PM" in t] == ["111"]


def test_new_tracking_says_hello_and_poster_comes_first(tmp_path):
    (tmp_path / "posters").mkdir()
    (tmp_path / "posters" / "dune.jpg").write_bytes(b"\xff\xd8\xff0")
    vox, tg = FakeVox(), FakeTG()
    cfg = CFG()
    st = make(cfg, vox=vox, tg=tg).run()
    cfg["watches"].append({"id": "w2", "slug": "dune", "title": "Dune", "intro": True, "recipients": ["me"]})
    Engine(cfg, st, tg, vox, owner_chat_id="111", now=NOW, sleep=lambda s: None, root=tmp_path).run()
    assert any("NOW TRACKING" in t for _, t, _ in tg.sent)
    assert tg.photos and tg.photos[0][1].endswith("dune.jpg") and "Dune" in tg.photos[0][2]


def test_roundup_sections_buttons_and_track_button():
    vox, tg = FakeVox(), FakeTG()
    cfg = CFG()
    st = make(cfg, vox=vox, tg=tg).run()          # first run only learns what is out
    assert tg.sent == []
    # a new week: one movie Omar tracks (dune) and a brand-new movie (odyssey)
    vox.days["2026-10-30"] = [sess("n1", "2026-10-30", 600, slug="odyssey", cinema="Almaza"),
                              sess("n2", "2026-10-30", 700, slug="dune", cinema="Almaza")]
    st = make(cfg, st, vox, tg).run()             # summary time not reached yet: nothing in the roundup
    assert not any("ROUNDUP" in t for _, t, _ in tg.sent)
    tg.sent.clear()
    cfg["settings"]["summaryTime"] = "12:00"      # it is 12:00 Cairo in this test
    eng = Engine(cfg, st, tg, vox, owner_chat_id="111", now=NOW, sleep=lambda s: None)
    eng.run()
    mine = [(t, b) for c, t, b in tg.sent if str(c) == "111"]
    allt = "\n".join(t for t, _ in mine)
    assert "DAILY CINEMA ROUNDUP" in allt and "Why you got this" in allt
    assert "NEW WEEK" in allt and "NEW MOVIES" in allt and "Odyssey" in allt and "you track it" in allt
    btns = [x for _, b in mine if b for row in b for x in row]
    assert any(x.get("callback_data") == "track:odyssey" for x in btns)
    assert not any(x.get("callback_data") == "track:dune" for x in btns)
    assert any(x.get("callback_data") == "roundup:off" for x in btns)
    assert eng.state["roundup"] == {"dates": [], "weekMovies": [], "newMovies": [], "coming": []}
    # Sara taps Track on the new movie, then turns the roundup off
    tg.sent.clear()
    tg.queue = [{"update_id": 9, "callback_query": {"id": "q", "data": "track:odyssey", "message": {"chat": {"id": 222}}}},
                {"update_id": 10, "callback_query": {"id": "q2", "data": "roundup:off", "message": {"chat": {"id": 222}}}}]
    eng.state["links"]["f"] = 222
    eng2 = Engine(eng.config, eng.state, tg, vox, owner_chat_id="111", now=NOW, sleep=lambda s: None)
    eng2.run()
    assert any(w["slug"] == "odyssey" and w["recipients"] == ["f"] for w in eng2.config["watches"])
    assert eng2.person("f")["alerts"]["dailySummary"] is False and eng2.config_dirty
    assert any("Daily roundup turned off" in t for _, t, _ in tg.sent)
    assert any("Sara is now tracking" in t for _, t, _ in tg.sent)
    assert any("NOW TRACKING" in t and "Odyssey" in t for c, t, _ in tg.sent if str(c) == "222")


def test_discord_gets_text_and_poster_link():
    vox, tg = FakeVox(), FakeTG()
    cfg = {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True},
           {"id": "d", "name": "Chan", "discord": True, "isGroup": True}],
           "watches": [{"id": "w", "slug": "dune", "title": "Dune", "recipients": ["me", "d"]}]}
    st = make(cfg, vox=vox, tg=tg).run()
    st.setdefault("posters", {})["dune"] = "https://img/dune.jpg"
    vox.days["2026-10-28"].append(sess("b", "2026-10-28", 21 * 60, slug="dune", cinema="Almaza"))
    got = []
    import alerts.engine as eng
    eng.D.send = lambda url, html, **k: got.append((html, k))
    Engine(cfg, st, tg, vox, owner_chat_id="111", discord_url="https://hook", now=NOW, sleep=lambda s: None).run()
    assert any("9:00 PM" in h and k.get("image") == "https://img/dune.jpg" for h, k in got)


def test_send_current_times_button_resends_once():
    vox, tg = FakeVox(), FakeTG()
    cfg = {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True}],
           "watches": [{"id": "w", "slug": "dune", "title": "Dune", "recipients": ["me"]}]}
    st = make(cfg, vox=vox, tg=tg).run()
    assert tg.sent == []
    cfg["watches"][0]["introNonce"] = "abc"
    st = make(cfg, st, vox, tg).run()
    assert any("NOW TRACKING" in t for _, t, _ in tg.sent)
    n = len(tg.sent)
    make(cfg, st, vox, tg).run()
    assert len(tg.sent) == n


def test_changing_cinema_does_not_flood_but_send_now_lists_everything():
    vox, tg = FakeVox(), FakeTG()
    vox.days["2026-10-28"].append(sess("x1", "2026-10-28", 20 * 60, slug="dune", cinema="Alex"))
    cfg = {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True}],
           "watches": [{"id": "w", "slug": "dune", "title": "Dune", "recipients": ["me"], "cinemas": ["Almaza"]}]}
    st = make(cfg, vox=vox, tg=tg).run()
    cfg["watches"][0]["cinemas"] = ["Alex"]
    make(cfg, st, vox, tg).run()
    assert tg.sent == []
    cfg["watches"][0]["introNonce"] = "go"
    make(cfg, st, vox, tg).run()
    assert any("8:00 PM" in t for _, t, _ in tg.sent)


def test_first_showtimes_of_a_tracked_movie_always_message():
    vox, tg = FakeVox(), FakeTG()
    vox.days["2026-10-28"] = []
    cfg = {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True}],
           "watches": [{"id": "w", "slug": "dune", "title": "Dune", "recipients": ["me"], "weekdays": [5]}]}
    st = make(cfg, vox=vox, tg=tg).run()
    assert tg.sent == []
    vox.days["2026-10-28"] = [sess("a", "2026-10-28", 600, slug="dune", cinema="Almaza")]  # a Wednesday; you chose Fridays
    st = make(cfg, st, vox, tg).run()
    msg = [t for _, t, _ in tg.sent][0]
    assert "FIRST SHOWTIMES ARE OUT" in msg and "is not out yet" in msg
    tg.sent.clear()
    vox.days["2026-10-28"].append(sess("b", "2026-10-28", 700, slug="dune", cinema="Almaza"))
    make(cfg, st, vox, tg).run()
    assert tg.sent == []  # silent until your day (Friday) has showtimes



def test_discord_markdown_and_delivery():
    from alerts.discord import to_discord
    assert to_discord('<b>Hi</b> <a href="https://x/y">Book</a> &amp; <i>go</i>') == "**Hi** [Book](<https://x/y>) & _go_"
    sent = []
    cfg = {"settings": {}, "people": [{"id": "d", "name": "Chan", "isGroup": True, "discord": True}], "watches": []}
    e = Engine(cfg, {}, FakeTG(), FakeVox(), discord_url="https://hook", now=NOW, sleep=lambda s: None)
    import alerts.engine as eng
    eng.D.send = lambda url, html, **k: sent.append((url, html))
    assert e.deliver(cfg["people"][0], "<b>x</b>") and sent == [("https://hook", "<b>x</b>")]



def test_poster_copy(tmp_path):
    from alerts.posters import looks_like_image, sync_posters
    jpg = b"\xff\xd8\xff" + b"0" * 50
    assert looks_like_image(jpg) and not looks_like_image(b"<html>")
    movies = [{"slug": "dune", "poster": "https://x/p/a.jpg"}, {"slug": "bad", "poster": "https://x/p/b.png"}]
    def dl(u):
        if "b.png" in u:
            raise RuntimeError("403")
        return jpg
    assert sync_posters(tmp_path, movies, dl) == 1
    assert movies[0]["poster"] == "posters/dune.jpg" and (tmp_path / "posters/dune.jpg").exists()
    assert movies[1]["poster"].startswith("https://")


def test_old_posters_are_deleted(tmp_path):
    from alerts.posters import sync_posters
    (tmp_path / "posters").mkdir()
    (tmp_path / "posters/gone.jpg").write_bytes(b"x")
    (tmp_path / "posters/kept.jpg").write_bytes(b"x")
    (tmp_path / "posters/live.jpg").write_bytes(b"x")
    sync_posters(tmp_path, [{"slug": "live", "poster": "https://x/live.jpg"}], lambda u: b"", keep=["kept"])
    assert sorted(p.name for p in (tmp_path / "posters").iterdir()) == ["kept.jpg", "live.jpg"]




def SCFG():
    return {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True}],
            "watches": [{"id": "re", "slug": "resident-evil", "title": "Resident Evil", "recipients": ["me"]}]}


def test_scene_reader():
    from alerts import scene
    assert scene.norm("resident_evil") == scene.norm("Resident-Evil") == "resident-evil"
    show = lambda t, left, eid: {"time": t, "event_id": eid, "hall": "Screen 8", "seats": {"sold": left == 0, "left": left}}
    page = scene_page({"online_orders": True, "film": {"title": "Dune", "days": {"2026-10-28": [
        {"format": "Standard", "shows": [show("10:30 AM", 40, "a"), show("12:15 AM", 3, "b"), show("7:00 PM", 0, "c"),
                                         show("9:00 PM", 0, "d"), show("9:00 PM", 2, "e")]},
        {"format": "Premiere", "shows": [show("9:00 PM", 2, "f")]}]}}})
    title, days = scene.parse_movie_page(page, "dune", "Dune", "dune-x", "district5")
    ss = {(s["exp"], s["time"]): s for s in days["2026-10-28"]}
    assert title == "Dune" and len(ss) == 5 == len(days["2026-10-28"])
    assert ss["Standard", "10:30 AM"]["id"] == "scene:district5:2026-10-28:630:standard:dune"
    assert ss["Standard", "12:15 AM"]["min"] == 24 * 60 + 15
    assert not ss["Standard", "7:00 PM"]["available"] and "?" not in ss["Standard", "7:00 PM"]["url"]
    assert ss["Standard", "9:00 PM"]["available"] and "event=e" in ss["Standard", "9:00 PM"]["url"]
    assert ss["Standard", "9:00 PM"]["url"].startswith("https://scenecinemas.com/english/d5/movie-details/dune-x.html?")
    with pytest.raises(RuntimeError):
        scene.parse_listing("<html>a new design</html>")
    assert scene.parse_listing(scene_page({"films": [{"slug": "a", "title": "A"}]}) ) == [("a", "A")]


def test_scene_first_run_silent_then_new_time_alerts_with_scene_wording():
    sc, tg = FakeScene(), FakeTG()
    cfg = SCFG()
    st = make(cfg, tg=tg, scene=sc).run()
    assert tg.sent == []
    sc.add_time("11:45 PM")
    make(cfg, st, tg=tg, scene=sc).run()
    msg = "\n".join(t for _, t, _ in tg.sent)
    assert "11:45 PM" in msg and "Scene CFC" in msg and "Scene just" in msg and "VOX just" not in msg
    assert "10:30 AM" not in msg  # older times are not repeated
    assert "times on Scene CFC" in msg and "scenecinemas.com/english/cfc/movie-details/resident_evil.html" in msg


def test_scene_added_later_is_recorded_silently_once():
    sc, tg = FakeScene(), FakeTG()
    cfg = SCFG()
    st = make(cfg, tg=tg).run()                      # the bot ran before Scene existed
    st = make(cfg, st, tg=tg, scene=sc).run()        # Scene switched on: its existing times are not news
    assert tg.sent == []
    sc.add_time("11:00 PM")
    make(cfg, st, tg=tg, scene=sc).run()
    assert any("11:00 PM" in t for _, t, _ in tg.sent)


def test_scene_down_does_not_break_vox_alerts():
    sc, vox, tg = FakeScene(), FakeVox(), FakeTG()
    sc.down = {"all"}
    cfg = CFG()
    st = make(cfg, vox=vox, tg=tg, scene=sc).run()
    vox.days["2026-10-28"].append(sess("b", "2026-10-28", 21 * 60, slug="dune", cinema="Almaza"))
    tg.sent.clear()
    e = make(cfg, st, vox, tg, scene=sc)
    e.run()
    assert any("9:00 PM" in t for _, t, _ in tg.sent) and "sceneError" in e.state and e.state["failures"] == 0


def test_scene_new_movie_in_roundup_and_panel_sources():
    sc, vox, tg = FakeScene(), FakeVox(), FakeTG()
    cfg = {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True, "alerts": {"dailySummary": True}}],
           "watches": [{"id": "w", "slug": "dune", "title": "Dune", "recipients": ["me"]}]}
    st = {"knownMovies": {"clayface": {"title": "Clayface", "firstSeen": "2026-10-01T00:00:00"}}}
    st = make(cfg, st, vox, tg, scene=sc).run()
    sc.add_movie("brand_new_film", "Brand New Film")
    cfg["settings"]["summaryTime"] = "12:00"      # it is 12:00 in Cairo, so the roundup is due
    e = make(cfg, st, vox, tg, scene=sc)
    e.run()
    mine = "\n".join(t for _, t, _ in tg.sent)
    assert "NEW MOVIES" in mine and "Brand New Film" in mine and "Found at Scene CFC" in mine
    assert "NEW WEEK" not in mine          # the new week is VOX only
    doc = {m["slug"]: m for m in e.movies_doc()["movies"]}
    assert doc["brand-new-film"]["sources"] == ["scene"] and "goneFrom" not in doc["brand-new-film"]
    assert doc["clayface"]["sources"] == ["scene"] and doc["clayface"]["goneFrom"] == ["vox"]
    assert doc["dune"]["sources"] == ["vox"]
    assert "Scene CFC" in e.movies_doc()["cinemas"]


def test_scene_district5_second_branch_alerts_and_is_seeded_silently():
    sc, tg = FakeScene(), FakeTG()
    cfg = SCFG()
    sc.down = {"district5"}                          # only CFC readable at first
    st = make(cfg, tg=tg, scene=sc).run()
    sc.down = set()                                  # District 5 comes up: its existing times are not news
    st = make(cfg, st, tg=tg, scene=sc).run()
    assert tg.sent == []
    sc.add_time("11:30 PM", branch="district5")
    make(cfg, st, tg=tg, scene=sc).run()
    msg = "\n".join(t for _, t, _ in tg.sent)
    assert "11:30 PM" in msg and "Scene District 5" in msg and "Scene CFC" not in msg.split("11:30 PM")[0].split("📍")[-1]


def test_scene_cinema_filter_picks_one_branch():
    sc, tg = FakeScene(), FakeTG()
    cfg = SCFG()
    cfg["watches"][0]["cinemas"] = ["Scene District 5"]
    st = make(cfg, tg=tg, scene=sc).run()
    sc.add_time("11:45 PM", branch="cfc")
    st = make(cfg, st, tg=tg, scene=sc).run()
    assert tg.sent == []                              # a CFC time is ignored
    sc.add_time("11:50 PM", branch="district5")
    make(cfg, st, tg=tg, scene=sc).run()
    assert any("11:50 PM" in t for _, t, _ in tg.sent)


def test_panel_data_lists_both_scene_branches():
    sc, vox = FakeScene(), FakeVox()
    e = make(SCFG(), vox=vox, scene=sc)
    e.run()
    doc = e.movies_doc()
    assert "Scene CFC" in doc["cinemas"] and "Scene District 5" in doc["cinemas"]
    mv = {m["slug"]: m for m in doc["movies"]}
    assert mv["the-magic-faraway-tree"]["sceneCinemas"] == ["Scene District 5"]
    assert mv["resident-evil"]["sceneCinemas"] == ["Scene CFC", "Scene District 5"]


def test_movies_command_lists_vox_and_scene_with_track_and_stop_and_announce_once():
    vox, tg = FakeVox(), FakeTG()
    cfg = CFG()
    st = make(cfg, vox=vox, tg=tg).run()
    vox.days["2026-10-30"] = [sess("n1", "2026-10-30", 600, slug="odyssey", cinema="Almaza")]
    st = make(cfg, st, vox, tg).run()
    tg.sent.clear()
    st["links"]["f"] = 222
    tg.queue = [{"update_id": 20, "message": {"chat": {"id": 222}, "text": "/movies"}},
                {"update_id": 21, "message": {"chat": {"id": 222}, "text": "/movies"}}]
    eng = Engine(cfg, st, tg, vox, owner_chat_id="111", now=NOW, sleep=lambda s: None)
    eng.run()
    mine = [(t, b) for c, t, b in tg.sent if str(c) == "222"]
    text = "\n".join(t for t, _ in mine)
    assert "ON NOW" in text and text.count("Movies for you") == 1   # asked twice, answered once
    btns = [x["callback_data"] for _, b in mine if b for row in b for x in row]
    assert "track:odyssey" in btns
    assert "about a minute" in text
    # the one-time update note goes to every connected person, once
    tg.sent.clear()
    eng.config["settings"]["announce"] = "movies-v1"
    st = Engine(eng.config, eng.state, tg, vox, owner_chat_id="111", now=NOW, sleep=lambda s: None).run()
    notes = [c for c, t, _ in tg.sent if "Something new in Omar Cinema Alerts" in t]
    assert sorted(map(str, notes)) == ["111", "222"]
    tg.sent.clear()
    Engine(eng.config, st, tg, vox, owner_chat_id="111", now=NOW, sleep=lambda s: None).run()
    assert not any("Something new in Omar Cinema Alerts" in t for _, t, _ in tg.sent)


def test_render_movies_marks_tracked_and_offers_stop():
    movies = [{"slug": "dune", "title": "Dune", "status": "now", "sources": ["vox", "scene"], "sceneCinemas": ["Scene CFC"]},
              {"slug": "x", "title": "X", "status": "soon", "sources": ["vox"], "release": "3 December 2026"}]
    blocks = F.render_movies(movies, {"dune": "dune-w"}, "Sara")
    text = "\n".join(b["html"] for b in blocks)
    assert "⭐" in text and "VOX · Scene CFC" in text and "COMING SOON" in text and "out 3 December 2026" in text
    cbs = [x["callback_data"] for b in blocks for row in b["buttons"] for x in row]
    assert cbs == ["stop:dune-w", "track:x"]


def test_discord_only_gets_watches_it_is_ticked_on():
    vox, tg = FakeVox(), FakeTG()
    cfg = {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True},
           {"id": "d", "name": "Chan", "discord": True, "isGroup": True, "allWatches": True}],
           "watches": [{"id": "w", "slug": "dune", "title": "Dune", "recipients": ["me"], "intro": True}]}
    got = []
    import alerts.engine as eng
    eng.D.send = lambda url, html, **k: got.append(html)
    Engine(cfg, {}, tg, vox, owner_chat_id="111", discord_url="https://hook", now=NOW, sleep=lambda s: None).run()
    assert got == []


def test_many_discord_channels_each_with_its_own_link():
    vox, tg = FakeVox(), FakeTG()
    a, b = "https://discord.com/api/webhooks/1/aaa", "https://discord.com/api/webhooks/2/bbb"
    cfg = {"settings": {"summaryTime": "23:59"}, "people": [{"id": "me", "name": "Omar", "owner": True},
           {"id": "old", "name": "Old", "discord": True, "isGroup": True},
           {"id": "d1", "name": "One", "discord": "own", "isGroup": True},
           {"id": "d2", "name": "Two", "discord": "own", "isGroup": True},
           {"id": "d3", "name": "NoLink", "discord": "own", "isGroup": True},
           {"id": "d4", "name": "BadLink", "discord": "own", "isGroup": True}],
           "watches": [{"id": "w", "slug": "dune", "title": "Dune", "recipients": ["me", "old", "d1", "d3", "d4"]}]}
    chans = {"d1": a, "d2": b, "d4": "https://evil.example/hook"}
    st = Engine(cfg, {}, tg, vox, owner_chat_id="111", discord_url="https://hook", channels=chans,
                now=NOW, sleep=lambda s: None).run()
    vox.days["2026-10-28"].append(sess("zz", "2026-10-28", 21 * 60, slug="dune", cinema="Almaza"))
    got = []
    import alerts.engine as eng
    eng.D.send = lambda url, html, **k: got.append(url)
    Engine(cfg, st, tg, vox, owner_chat_id="111", discord_url="https://hook", channels=chans,
           now=NOW, sleep=lambda s: None).run()
    assert sorted(got) == sorted(["https://hook", a])  # old channel via secret, d1 via its own link; d2 not ticked, d3 no link, d4 invalid


def test_channels_vault_round_trip(tmp_path):
    from alerts import vault
    f = tmp_path / "channels.enc"
    f.write_text(vault.encrypt({"d1": "https://discord.com/api/webhooks/1/a"}, "pw"))
    assert vault.load(f, "pw", {})[0] == {"d1": "https://discord.com/api/webhooks/1/a"}
    import pytest
    with pytest.raises(vault.VaultError):
        vault.load(f, "wrong", {})


# ---------------- elcinema: Sun City + City Stars ----------------

class FakeElc:
    """Serves the saved elcinema pages for both cinemas. Tests can add a time or switch on a Buy tickets button."""
    def __init__(self):
        self.calls, self.down, self.extra, self.buttons = [], False, {}, set()

    def _tweak(self, h, tid):
        for t in self.extra.get(tid, []):
            h = h.replace("</tbody>", f'<tr class=""><td></td><td><strong>{t}</strong></td><td></td></tr></tbody>', 1)
        if tid in self.buttons:
            h = h.replace('<ul class="unstyled no-margin">',
                          f'<ul class="unstyled no-margin"><li><a class="button orange small" href="/en/booking/2095318/{tid}/"> Buy tickets</a></li>', 1)
        return h

    def theater(self, tid):
        self.calls.append(("page", tid))
        if self.down:
            raise RuntimeError("elcinema is down")
        return html("elc_page_citystars.html" if tid == 3101050 else "elc_page_suncity.html")  # 3101257 = Sun City VIP

    def day(self, tid, iso):
        self.calls.append(("day", tid, iso))
        if self.down:
            raise RuntimeError("elcinema is down")
        return self._tweak(html("elc_day.html"), tid)


def ECFG(cinemas=None, minutes=0):
    c = CFG()
    c["settings"]["elcMinutes"] = minutes
    c["watches"] = [{"id": "w1", "slug": "the-cat-in-the-hat", "title": "The Cat in the Hat", "recipients": ["me"],
                     "cinemas": cinemas or []}]
    return c


def test_elcinema_reader():
    from alerts import elcinema as E
    assert E.parse_time("10:15 am") == 10 * 60 + 15 and E.parse_time("01:15 pm") == 13 * 60 + 15
    assert E.parse_time("12:00 pm") == 12 * 60 and E.parse_time("12:30 midnight") == 24 * 60 + 30
    assert E.parse_time("01:00 midnight") == 25 * 60 and E.parse_time("12:15 am") == 24 * 60 + 15 and E.parse_time("soon") is None
    ms = E.parse_day(html("elc_day.html"))
    assert [m["title"] for m in ms] == ["The Cat in the Hat", "Clayface", "Hadoota"]
    assert [bool(m["button"]) for m in ms] == [False, True, False]            # only Clayface has a Buy tickets button
    assert ms[1]["button"] == "https://elcinema.com/en/booking/2098155/3101119/"
    assert len(ms[2]["times"]) == 11 and ms[2]["times"][-1][1] == 25 * 60      # times hidden behind "More (N)" are read too
    ss = E.sessions_for(ms[0], "2026-10-28", "sun-city", "the-cat-in-the-hat")
    assert ss[0]["cinema"] == "Sun City Cinema" and ss[0]["nobook"] and ss[0]["url"] == "https://elcinema.com/en/theater/3101119/"
    assert ss[0]["id"].startswith("elc:sun-city:2026-10-28:") and len({s["id"] for s in ss}) == 4
    info = E.parse_theater_page(html("elc_page_citystars.html"))
    assert info["dates"] == ["2026-10-27", "2026-10-28", "2026-10-29"] and info["online"] is False and info["csrf"] == "tok123"
    assert E.parse_theater_page(html("elc_page_suncity.html"))["online"] is True


def test_elcinema_first_run_silent_then_new_time_alerts_with_no_button_notes():
    el, tg = FakeElc(), FakeTG()
    cfg = ECFG()
    st = make(cfg, tg=tg, elc=el).run()
    assert tg.sent == []
    el.extra = {3101119: ["11:30 PM"], 3101050: ["11:30 PM"]}
    make(cfg, st, tg=tg, elc=el).run()
    msg = "\n".join(t for _, t, _ in tg.sent)
    assert "11:30 PM" in msg and "Sun City Cinema" in msg and "City Stars Cinema" in msg
    assert "Sun City Cinema has no Buy tickets button" in msg and "I will message you the moment it appears" in msg
    assert "City Stars Cinema doesn't sell tickets online" in msg
    assert "/booking/" not in msg and "09:45" not in msg and "9:45 AM" not in msg   # no dead links, older times not repeated


def test_elcinema_buy_button_appearing_later_sends_one_message():
    el, tg = FakeElc(), FakeTG()
    cfg = ECFG(["Sun City Cinema"])
    st = make(cfg, tg=tg, elc=el).run()
    el.buttons = {3101119}
    st = make(cfg, st, tg=tg, elc=el).run()
    btn = [t for _, t, _ in tg.sent if "BOOKING IS NOW OPEN" in t]
    assert len(btn) == 1 and "Sun City Cinema just put a" in btn[0] and "/en/booking/2095318/3101119/" in btn[0]
    assert "The Cat in the Hat" in btn[0] and "Why you got this" in btn[0]
    n = len(tg.sent)
    make(cfg, st, tg=tg, elc=el).run()
    assert len(tg.sent) == n                         # the button is already known: nothing again


def test_elcinema_button_message_respects_the_cinema_choice():
    el, tg = FakeElc(), FakeTG()
    cfg = ECFG(["City Stars Cinema"])               # tracks the movie only at City Stars
    st = make(cfg, tg=tg, elc=el).run()
    el.buttons = {3101119}                          # Sun City gets a button
    make(cfg, st, tg=tg, elc=el).run()
    assert not any("BOOKING IS NOW OPEN" in t for _, t, _ in tg.sent)


def test_elcinema_down_does_not_break_vox_and_recovers_without_flooding():
    el, tg = FakeElc(), FakeTG()
    el.down = True
    cfg = ECFG()
    e = make(cfg, tg=tg, elc=el)
    st = e.run()
    assert "elcError" in st and st["failures"] == 0
    el.down = False
    st = make(cfg, st, tg=tg, elc=el).run()          # elcinema comes back: what it already shows is not news
    assert tg.sent == [] and "elcError" not in st


def test_elcinema_is_read_at_most_every_few_minutes():
    el = FakeElc()
    cfg = ECFG(minutes=5)
    st = make(cfg, elc=el).run()
    n = len(el.calls)
    assert n > 0
    make(cfg, st, elc=el).run()                      # same clock: too soon to ask elcinema again
    assert len(el.calls) == n


def test_elcinema_panel_data_and_midnight_times():
    el = FakeElc()
    e = make(ECFG(), elc=el)
    e.run()
    mv = {m["slug"]: m for m in e.movies_doc()["movies"]}
    assert mv["the-cat-in-the-hat"]["sources"] == ["elc"]
    assert mv["the-cat-in-the-hat"]["elcCinemas"] == ["Sun City Cinema", "City Stars Cinema", "Americana Plaza Cinema",
                                                  "Premiere Point 90 Cinema", "Galaxy El Maadi Cinema"]   # VIP is part of Sun City
    assert "Sun City Cinema" in e.movies_doc()["cinemas"] and "City Stars Cinema" in e.movies_doc()["cinemas"]
    times = {s["time"] for lst in e.snapshot["sessions"].values() for s in lst if s["id"].startswith("elc:")}
    assert "12:00 AM" in times and "1:00 AM" in times


def test_sun_city_vip_is_part_of_sun_city_and_told_apart_by_screen_type():
    from alerts import elcinema as E
    assert E.CINEMAS == ["Sun City Cinema", "City Stars Cinema", "Americana Plaza Cinema", "Premiere Point 90 Cinema",
                         "Galaxy El Maadi Cinema"]
    mv = E.parse_day(html("elc_day.html"))[0]
    vip = E.sessions_for(mv, "2026-10-28", "sun-city-vip", "the-cat-in-the-hat")
    reg = E.sessions_for(mv, "2026-10-28", "sun-city", "the-cat-in-the-hat")
    assert {s["cinema"] for s in vip} == {"Sun City Cinema"} and {s["exp"] for s in vip} == {"VIP"}
    assert vip[0]["place"] == "Sun City Cinema (VIP)" and reg[0]["place"] == "Sun City Cinema"
    assert not {s["id"] for s in vip} & {s["id"] for s in reg}
    assert vip[0]["url"] == "https://elcinema.com/en/theater/3101257/"


def test_sun_city_vip_screen_type_filter_and_new_vip_time():
    el, tg = FakeElc(), FakeTG()
    cfg = ECFG(["Sun City Cinema"])
    cfg["watches"][0]["experiences"] = ["VIP"]          # only the VIP halls
    st = make(cfg, tg=tg, elc=el).run()
    assert tg.sent == []
    el.extra = {3101257: ["11:15 PM"], 3101119: ["11:45 PM"]}
    make(cfg, st, tg=tg, elc=el).run()
    msg = "\n".join(t for _, t, _ in tg.sent)
    assert "11:15 PM" in msg and "VIP" in msg and "11:45 PM" not in msg          # the regular hall is filtered out
    assert "Sun City Cinema (VIP) has no Buy tickets button" in msg


def test_sun_city_vip_button_message_names_the_vip_hall():
    el, tg = FakeElc(), FakeTG()
    cfg = ECFG(["Sun City Cinema"])
    st = make(cfg, tg=tg, elc=el).run()
    el.buttons = {3101257}
    make(cfg, st, tg=tg, elc=el).run()
    btn = [t for _, t, _ in tg.sent if "BOOKING IS NOW OPEN" in t]
    assert len(btn) == 1 and "Sun City Cinema (VIP) just put a" in btn[0] and "/en/booking/2095318/3101257/" in btn[0]


def test_long_messages_are_split_not_cut_off():
    from alerts.textsplit import split_message
    from alerts.tg import Telegram
    blocks = [f"📅 <b>Day {n}</b>\n📍 Cinema\n   Standard: " + " · ".join(f'<a href="https://x.example/{n}/{t}">{t}:00 PM</a>' for t in range(1, 11))
              for n in range(1, 31)] + ["📍 Sun City Cinema (LAST BLOCK)"]
    text = "\n\n".join(blocks)
    assert len(text) > 8000
    pieces = split_message(text, 4000)
    assert len(pieces) >= 3 and all(len(p) <= 4000 for p in pieces) and "\n\n".join(pieces) == text
    assert split_message("short", 4000) == ["short"]

    class Http:
        def __init__(self):
            self.posts = []

        def post(self, url, json=None, **k):
            self.posts.append(json)

            class R:
                status_code = 200

                def json(self_):
                    return {"ok": True, "result": {}}
            return R()

    h = Http()
    Telegram("t", session=h).send(1, text, [[{"text": "x", "callback_data": "y"}]])
    sent = [p["text"] for p in h.posts]
    assert len(sent) == len(pieces) and "LAST BLOCK" in sent[-1] and all(len(t) <= 4000 for t in sent)
    assert "reply_markup" in h.posts[-1] and all("reply_markup" not in p for p in h.posts[:-1])
    assert "disable_notification" not in h.posts[0] and h.posts[1]["disable_notification"] is True
    d = Http()
    real_discord_send("http://hook", text, http=d)
    assert len(d.posts) >= 5 and all(len(p["content"]) <= 1900 for p in d.posts) and "LAST BLOCK" in d.posts[-1]["content"]


def test_start_before_the_person_is_saved_connects_them_once_they_are():
    """Friend presses their invite link BEFORE Omar saves them: no 'ask for a link' dead end, they get linked after the save."""
    vox, tg = FakeVox(), FakeTG()
    cfg = CFG()
    st = make(cfg, vox=vox, tg=tg).run()
    tg.sent.clear()
    tg.queue = [{"update_id": 40, "message": {"chat": {"id": 555}, "text": "/start newtok"}}]
    st = make(cfg, st, vox, tg).run()                       # a check starts before the save
    mine = [t for c, t, _ in tg.sent if str(c) == "555"]
    assert len(mine) == 1 and "Almost there" in mine[0] and "invite link" not in mine[0].lower().replace("personal invite link", "")
    assert "newtok" not in json.dumps(st)                    # the code itself is never written to the state file
    # a plain Start in the meantime must not break anything or lose the pending one
    tg.sent.clear()
    tg.queue = [{"update_id": 41, "message": {"chat": {"id": 555}, "text": "/start"}}]
    st = make(cfg, st, vox, tg).run()
    assert "personal invite link" in "\n".join(t for c, t, _ in tg.sent if str(c) == "555")
    # now Omar saves the person; the next run links them and says hello, once
    tg.sent.clear()
    cfg["people"].append({"id": "g", "name": "Hegab", "invite": "newtok"})
    st = make(cfg, st, vox, tg).run()
    hello = [t for c, t, _ in tg.sent if str(c) == "555"]
    assert len(hello) == 1 and "you're connected" in hello[0] and "Hegab" in hello[0]
    assert str(st["links"]["g"]) == "555" and "pendingStarts" not in st
    tg.sent.clear()
    make(cfg, st, vox, tg).run()
    assert not [1 for c, t, _ in tg.sent if str(c) == "555"]


def test_panel_screen_types_come_from_every_cinema():
    sc, vox = FakeScene(), FakeVox()
    e = make(SCFG(), vox=vox, scene=sc)
    e.run()
    doc = e.movies_doc()
    assert doc["expByCinema"].get("Scene CFC") or doc["expByCinema"].get("Scene District 5")
    scene_exps = {x for c, v in doc["expByCinema"].items() if c.startswith("Scene") for x in v}
    assert scene_exps and scene_exps <= set(doc["experiences"])


def test_screen_types_are_remembered_when_a_cinema_is_skipped_in_a_run():
    sc, vox = FakeScene(), FakeVox()
    e = make(SCFG(), vox=vox, scene=sc)
    st = e.run()
    known = e.movies_doc()["expByCinema"]
    assert known.get("Scene CFC")
    # the Scene cinemas are unreachable next run: their screen types stay in the panel list
    sc.down = {"cfc", "district5"}
    e2 = make(SCFG(), st, vox, scene=sc)
    e2.run()
    assert e2.movies_doc()["expByCinema"].get("Scene CFC") == known["Scene CFC"]


def test_americana_plaza_halls_are_one_cinema_told_apart_by_screen_type():
    from alerts import elcinema as E
    mv = E.parse_day(html("elc_day.html"))[0]
    main = E.sessions_for(mv, "2026-12-12", "americana", "the-cat-in-the-hat")
    imax = E.sessions_for(mv, "2026-12-12", "americana-imax", "the-cat-in-the-hat")
    mx = E.sessions_for(mv, "2026-12-12", "americana-mx4d", "the-cat-in-the-hat")
    assert {s["cinema"] for s in main + imax + mx} == {"Americana Plaza Cinema"}
    assert {s["exp"] for s in imax} == {"IMAX"} and {s["exp"] for s in mx} == {"MX4D"}
    assert imax[0]["place"] == "Americana Plaza Cinema (IMAX)" and main[0]["place"] == "Americana Plaza Cinema"
    assert not {s["id"] for s in main} & {s["id"] for s in imax} & {s["id"] for s in mx}
    assert main[0]["url"] == "https://elcinema.com/en/theater/3101133/"
    assert E.THEATERS["americana-imax"]["id"] == 3101134 and E.THEATERS["americana-mx4d"]["id"] == 3101260


# ---------------- Renaissance ----------------

def RNS(url):
    return html("rns_day.html")


def test_renaissance_page_is_read_with_hall_types_sold_out_and_after_midnight():
    from alerts import renaissance as R
    assert R.parse_dates(RNS("")) == ["2026-10-28", "2026-10-29"]
    mv = R.parse_day(RNS(""))[0]
    assert mv["title"] == "The Cat in the Hat" and mv["slug"] == "the-cat-in-the-hat"
    ss = R.sessions_for(mv, "2026-10-28", "madinaty", "the-cat-in-the-hat")
    assert [(s["exp"], s["time"], s["available"]) for s in ss] == [
        ("VIP", "8:15 PM", False), ("VIP", "11:00 PM", True), ("Standard", "9:30 PM", True), ("Standard", "1:15 AM", True)]
    assert ss[1]["url"].endswith("/booking/aaa") and ss[0]["url"].endswith("/cinemas/madinty/28-10-2026")
    assert {s["cinema"] for s in ss} == {"Renaissance Madinaty"} and ss[3]["min"] > ss[2]["min"]


def test_renaissance_is_listed_for_the_panel_and_does_not_flood_a_watch_that_already_exists():
    from alerts import renaissance as R
    state = {}
    e = make(ECFG(), state=state)
    e.run()                                            # before Renaissance existed
    e = make(ECFG(), state=e.state, rns_fetch=RNS)
    e.run()
    assert not [t for _, t, _ in e.tg.sent if "Renaissance" in t] and not [c for _, _, c in e.tg.photos if "Renaissance" in c]
    mv = {m["slug"]: m for m in e.movies_doc()["movies"]}["the-cat-in-the-hat"]
    assert "rns" in mv["sources"] and mv["rnsCinemas"] == R.CINEMAS
    assert set(R.CINEMAS) <= set(e.movies_doc()["cinemas"])


def test_renaissance_down_does_not_stop_the_run():
    def boom(url):
        raise RuntimeError("blocked")
    e = make(ECFG(), rns_fetch=boom)
    e.run()
    assert "blocked" in e.state["rns"]["error"] and not e.rns_ok


def test_time_range_keeps_only_shows_inside_it_and_can_cross_midnight():
    from alerts.matcher import sessions_for_watch, time_allowed
    w = {"slug": "m", "timeRanges": [["18:00", "21:00"]]}
    snap = {"sessions": {"2026-12-25": [sess(str(n), "2026-12-25", t * 60) for n, t in enumerate((17, 18, 21, 22))]}}
    assert [s["min"] for s in sessions_for_watch(snap, w, "2026-12-01")] == [18 * 60, 21 * 60]
    late = {"timeRanges": [["22:00", "01:00"]]}
    assert [time_allowed(late, m) for m in (22 * 60, 24 * 60 + 30, 25 * 60, 25 * 60 + 15, 21 * 60)] == [True, True, True, False, False]


def test_date_range_counts_both_ends_and_is_described():
    from alerts.formatter import describe_watch, wanted_text
    from alerts.matcher import day_wanted, has_day_pref
    w = {"dateRanges": [["2026-12-24", "2026-12-26"]], "timeRanges": [["18:00", "23:00"]]}
    assert has_day_pref(w)
    assert [day_wanted(w, f"2026-12-{d}") for d in (23, 24, 26, 27)] == [False, True, True, False]
    assert "Thu 24 Dec to Sat 26 Dec" in describe_watch(w) and "6:00 PM to 11:00 PM" in describe_watch(w)
    assert wanted_text(w) == "Thursday 24 Dec to Saturday 26 Dec"


def test_older_watches_keep_their_filter_key_when_time_ranges_were_added():
    from alerts.engine import filter_key
    assert filter_key({"cinemas": ["A"], "timeRanges": []}) == '[["A"], [], false]'
    assert filter_key({"timeRanges": [["18:00", "23:00"]]}) != filter_key({})


def test_panel_gets_each_movies_own_screen_types():
    e = make(ECFG())
    e.run()
    mine = [m for m in e.movies_doc()["movies"] if m.get("expByCinema")]
    assert mine and all(set(v) <= set(e.movies_doc()["expByCinema"][c]) for m in mine for c, v in m["expByCinema"].items())


def friend_engine(tmp_path, watches):
    c = CFG()
    c["people"].append({"id": "pal", "name": "Pal", "chatId": "222"})
    c["watches"] = watches
    (tmp_path / "movies.json").write_text(json.dumps({"movies": [{"slug": "m", "title": "M"}], "cinemas": ["C", "D"],
                                                      "experiences": ["IMAX", "Standard"]}))
    e = make(c)
    e.root = tmp_path
    return e


def web(e, chat, **data):
    e.handle_update({"update_id": 1, "message": {"chat": {"id": chat}, "web_app_data": {"data": json.dumps(data)}}})


def test_friend_saving_a_shared_watch_gets_an_own_copy_and_only_known_values(tmp_path):
    shared = {"id": "w1", "slug": "m", "title": "M", "recipients": ["me", "pal"], "cinemas": ["C"]}
    e = friend_engine(tmp_path, [shared])
    web(e, "222", op="save", id="w1", cinemas=["D", "Nowhere"], experiences=["IMAX"], weekdays=[5, 9],
        timeRanges=[["18:00", "23:00"], ["x", "y"]], dateRanges=[["2026-12-30", "2026-12-24"]], flex=7)
    assert e._watch("w1")["recipients"] == ["me"] and e._watch("w1")["cinemas"] == ["C"]
    own = next(w for w in e.config["watches"] if w["recipients"] == ["pal"])
    assert (own["cinemas"], own["experiences"], own["weekdays"], own["flex"]) == (["D"], ["IMAX"], [5], 30)
    assert own["timeRanges"] == [["18:00", "23:00"]] and own["dateRanges"] == [["2026-12-24", "2026-12-30"]]
    assert e.config_dirty and "Saved" in [t for c, t, _ in e.tg.sent if c == "222"][-1]


def test_friend_cannot_touch_other_peoples_watches_and_can_stop_their_own(tmp_path):
    theirs = {"id": "w1", "slug": "m", "title": "M", "recipients": ["me"], "cinemas": ["C"]}
    e = friend_engine(tmp_path, [theirs])
    web(e, "222", op="stop", id="w1")
    assert e._watch("w1")["recipients"] == ["me"]
    web(e, "222", op="save", id="w1", slug="m", cinemas=["D"], sendNow=True)
    assert e._watch("w1") == {**theirs, "recipients": ["me"], "cinemas": ["C"]}
    own = next(w for w in e.config["watches"] if w["recipients"] == ["pal"])
    assert own["intro"] is True
    web(e, "222", op="stop", id=own["id"])
    assert own["recipients"] == []
    web(e, "999", op="save", slug="m")   # a stranger
    assert len(e.config["watches"]) == 2


def test_settings_button_carries_the_persons_watches_only_in_private_chats(tmp_path):
    import base64
    from alerts import friend
    e = friend_engine(tmp_path, [{"id": "w1", "slug": "m", "title": "M", "recipients": ["pal"]},
                                 {"id": "w2", "slug": "m", "title": "Other", "recipients": ["me"]}])
    pal = e.person("pal")
    url = friend.keyboard(e, pal, "222")["keyboard"][0][0]["web_app"]["url"]
    d = url.split("?d=")[1]
    assert [w["id"] for w in json.loads(base64.urlsafe_b64decode(d + "=" * (-len(d) % 4)))] == ["w1"]
    assert friend.keyboard(e, pal, "-100123") is None


def test_an_invite_link_cannot_be_reused_by_another_chat():
    tg = FakeTG()
    cfg = CFG()
    cfg["people"].append({"id": "g", "name": "Hegab", "invite": "newtok"})
    st = make(cfg, tg=tg).run()
    tg.sent.clear()
    tg.queue = [{"update_id": i, "message": {"chat": {"id": c}, "text": "/start newtok"}}
                for i, c in ((50, 555), (51, 999))]
    st = make(cfg, st, tg=tg).run()
    assert st["links"]["g"] == 555
    assert [t for c, t, *_ in tg.sent if str(c) == "999"] == [F.USED_INVITE_TEXT]


def test_a_newly_added_cinema_does_not_announce_what_it_already_shows(monkeypatch):
    from alerts import elcinema as E
    every = dict(E.THEATERS)
    el, tg = FakeElc(), FakeTG()
    cfg = ECFG()                                     # no cinema limit, so a new cinema counts for this watch
    monkeypatch.setattr(E, "THEATERS", {k: v for k, v in every.items() if k == "sun-city"})
    st = make(cfg, tg=tg, elc=el).run()
    n = len(tg.sent)
    monkeypatch.setattr(E, "THEATERS", every)        # the other halls arrive in a later run
    st = make(cfg, st, tg=tg, elc=el).run()
    assert len(tg.sent) == n
    assert any(i.startswith("elc:point90:") for i in st["watches"]["w1"]["seen"])
