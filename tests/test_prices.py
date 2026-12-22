"""VOX and Renaissance ticket prices, read from the seat screen."""
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

from alerts import prices
from check_showtimes import FetchResponse

NOW = datetime(2026, 10, 28, 10, 0, tzinfo=timezone.utc)
TODAY = "2026-10-28"
RNS = '<div class="seats_category"><ul><li><i></i> Regular 150EGP </li><li><i></i> Premium 180EGP </li></ul></div>'


def row(cinema="Renaissance Banha", chain="rns", date=TODAY, url="https://rnscinemas.com/en/booking/abc"):
    return {"m": "dune", "d": date, "c": cinema, "h": chain, "e": "Standard", "t": 1200, "a": 1, "u": url}


def test_vox_prices_come_from_the_seat_map_key():
    page = (Path(__file__).parent / "fixtures" / "vox_seats_0.html").read_text(encoding="utf-8")
    assert prices.parse_vox(page) == [220, 255]


def test_renaissance_prices_are_read_after_the_booking_page_and_nothing_else():
    seen = []

    class Fetch:
        @contextmanager
        def session(self):
            def get(url, headers, delay=1):
                seen.append(url)
                return FetchResponse(url, RNS)
            yield get

    assert prices.read_rns("https://rnscinemas.com/en/booking/abc", Fetch()) == [150, 180]
    assert seen == ["https://rnscinemas.com/en/booking/abc", "https://rnscinemas.com/en/start_booking/abc"]


def test_a_price_is_read_once_in_two_weeks_from_a_later_day():
    calls, cache = [], {}
    shows = [row(url="https://x/booking/today"), row(date="2026-10-29", url="https://x/booking/later")]
    readers = {"rns": lambda url: calls.append(url) or [150]}
    assert prices.refresh(cache, shows, NOW, TODAY, readers)
    assert not prices.refresh(cache, shows, NOW + timedelta(days=13), TODAY, readers)
    assert calls == ["https://x/booking/later"]
    assert prices.refresh(cache, shows, NOW + timedelta(days=14), TODAY, readers)
    assert len(calls) == 2


def test_a_failed_read_keeps_the_old_price_and_waits_a_day():
    cache = {"Renaissance Banha|Standard": {"p": [90], "at": (NOW - timedelta(days=20)).isoformat()}}

    def broken(url):
        raise RuntimeError("down")

    prices.refresh(cache, [row()], NOW, TODAY, {"rns": broken})
    shows = [row()]
    prices.add_to(shows, cache)
    assert shows[0]["p"] == [90]
    assert not prices.refresh(cache, [row()], NOW + timedelta(hours=5), TODAY, {"rns": broken})


def test_only_a_few_seat_screens_are_opened_in_one_run():
    calls = []
    shows = [row(cinema=f"Renaissance {i}") for i in range(20)]
    prices.refresh({}, shows, NOW, TODAY, {"rns": lambda url: calls.append(url) or [1]})
    assert len(calls) == prices.PER_RUN


def test_concert_screenings_neither_set_nor_get_a_price():
    concert = {**row(url="https://x/booking/concert"), "m": "bts-world-tour-live-viewing"}
    shows = [concert, row(date="2026-10-29", url="https://x/booking/film"),
             {**row(url="https://x/booking/rare"), "m": "rare-film"},
             row(date="2026-10-30", url="https://x/booking/film2")]
    calls, cache = [], {}
    prices.refresh(cache, shows, NOW, TODAY, {"rns": lambda url: calls.append(url) or [150]})
    assert calls == ["https://x/booking/film"]
    prices.add_to(shows, cache)
    assert "p" not in concert and shows[1]["p"] == [150]


def test_a_hall_that_sells_only_premium_does_not_hide_the_regular_price():
    halls = {"https://x/booking/1": [230], "https://x/booking/2": [200, 230]}
    shows = [{**row(date="2026-10-29", url=u), "t": t} for t, u in zip((660, 720), halls)]
    calls, cache = [], {}
    prices.refresh(cache, shows, NOW, TODAY, {"rns": lambda url: calls.append(url) or halls[url]})
    assert cache["Renaissance Banha|Standard"]["p"] == [200, 230]


def test_at_most_three_shows_are_opened_spread_over_the_day():
    shows = [{**row(date="2026-10-29", url=f"https://x/booking/{t}"), "t": t} for t in range(600, 1500, 100)]
    calls = []
    prices.refresh({}, shows, NOW, TODAY, {"rns": lambda url: calls.append(url) or [150]})
    assert [u.rsplit("/", 1)[1] for u in calls] == ["600", "1000", "1400"]


def test_one_show_failing_does_not_lose_the_others():
    shows = [{**row(date="2026-10-29", url=f"https://x/booking/{t}"), "t": t} for t in (600, 900)]

    def read(url):
        if url.endswith("600"):
            raise RuntimeError("down")
        return [150]

    cache = {}
    prices.refresh(cache, shows, NOW, TODAY, {"rns": read})
    assert cache["Renaissance Banha|Standard"] == {"p": [150], "at": NOW.isoformat(timespec="seconds")}
