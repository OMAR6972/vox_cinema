"""The website's showtime file."""
from datetime import datetime, timezone

from alerts import site
from test_alerts import FakeScene, FakeVox, sess

NOW = datetime(2026, 10, 28, 10, 0, tzinfo=timezone.utc)
TODAY = "2026-10-28"


def row(slug, cinema, date=TODAY, chain="vox", mins=1200):
    return {"m": slug, "d": date, "c": cinema, "h": chain, "e": "Standard", "t": mins, "a": 1, "u": "https://x/1"}


def test_rows_name_the_chain_and_drop_past_days():
    sessions = {TODAY: [sess("0047-1", TODAY, 1200, slug="dune", cinema="City Centre Almaza"),
                        sess("scene:cfc:x", TODAY, 1200, slug="dune", cinema="Scene CFC")],
                "2026-10-27": [sess("0047-0", "2026-10-27", 1200)]}
    rows = site.rows(sessions, TODAY)
    assert [(r["c"], r["h"]) for r in rows] == [("Scene CFC", "scene"), ("VOX City Centre Almaza", "vox")]


def test_unsafe_links_are_dropped():
    s = sess("a", TODAY, 60)
    s["url"] = "javascript:alert(1)"
    assert site.rows({TODAY: [s]}, TODAY)[0]["u"] == ""


def test_a_cinema_that_could_not_be_read_keeps_its_old_times():
    old = [row("dune", "Scene CFC", chain="scene"), row("dune", "Sun City Cinema", "2026-10-01", "elc"),
           row("dune", "Renaissance Banha", chain="rns")]
    new = [row("dune", "VOX City Centre Almaza")]
    kept = site.carry_over(new, old, lambda r: r["h"] != "vox", TODAY)
    assert sorted(r["c"] for r in kept) == ["Renaissance Banha", "Scene CFC", "VOX City Centre Almaza"]


def test_a_cinema_that_was_read_does_not_keep_old_times():
    old = [row("gone", "Scene CFC", chain="scene")]
    assert site.carry_over([], old, lambda r: False, TODAY) == []


def build(tmp_path, scene, old=None):
    state = {"scene": {"baseline": True, "known": [], "listing": {}}}
    eng = site.make_engine(state, fetch=FakeVox(), scene_fetch=scene, root=tmp_path, now=NOW, sleep=lambda s: None)
    return site.build(eng, old or {}), state


def test_build_reads_every_scene_film_the_bot_knows(tmp_path):
    first, _ = build(tmp_path, FakeScene())          # learns what Scene lists
    listed = {m["slug"] for m in first["movies"]}
    state = {"scene": {"baseline": True, "known": [], "listing": {s: {"title": s, "raws": {}} for s in listed}}}
    eng = site.make_engine(state, fetch=FakeVox(), scene_fetch=FakeScene(), root=tmp_path, now=NOW, sleep=lambda s: None)
    doc = site.build(eng, {})
    assert any(r["h"] == "scene" for r in doc["shows"]) and any(r["h"] == "vox" for r in doc["shows"])
    assert state["scene"]["listing"]                 # the bot's memory is not edited


def test_build_keeps_scene_times_when_scene_is_down(tmp_path):
    scene = FakeScene()
    scene.down = {"all"}
    old = {"shows": [row("dune", "Scene CFC", chain="scene")]}
    doc, _ = build(tmp_path, scene, old)
    assert any(r["c"] == "Scene CFC" for r in doc["shows"])
    assert "Scene CFC" in doc["missed"]


def test_a_cinema_that_is_down_is_named_even_with_no_old_times(tmp_path):
    scene = FakeScene()
    scene.down = {"all"}
    doc, _ = build(tmp_path, scene)
    assert {"Scene CFC", "Scene District 5"} <= set(doc["missed"])
