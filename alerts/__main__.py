"""python -m alerts  ->  one run."""
from __future__ import annotations

import logging
import os
import sys

from check_showtimes import SCENE_HEADERS, VOX_HEADERS, fetch_page

from .elcinema import Client as ElcinemaClient
from . import vault
from .engine import ROOT, Engine, read_json, write_json
from .posters import cffi_download, sync_posters
from .tg import Telegram
from .vox import BASE


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    token = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not token:
        print("TELEGRAM_BOT_TOKEN is not set", file=sys.stderr)
        return 1
    config = read_json(ROOT / "config.json", {"settings": {}, "people": [], "watches": []})
    state = read_json(ROOT / "alerts-state.json", {})
    channels = {}
    key = os.environ.get("DATA_KEY")
    if key and (ROOT / "channels.enc").exists():
        try:
            channels = vault.load(ROOT / "channels.enc", key, {})[0] or {}
        except vault.VaultError as e:  # a wrong key must not stop Telegram alerts
            logging.warning("Discord channels skipped: %s", e)
    tg = Telegram(token)
    tg.start()
    eng = Engine(config, state, tg, lambda path: fetch_page(BASE + path, VOX_HEADERS),
                 owner_chat_id=os.environ.get("TELEGRAM_CHAT_ID"),
                 discord_url=os.environ.get("DISCORD_WEBHOOK_URL"), channels=channels,
                 scene_fetch=lambda url, xhr=False: fetch_page(url, SCENE_HEADERS if xhr else VOX_HEADERS),
                 elc=ElcinemaClient(),
                 rns_fetch=lambda url: fetch_page(url, VOX_HEADERS))
    try:
        if os.environ.get("VOX_TEST"):
            for p in eng.people:
                eng.deliver(p, "✅ <b>Omar Cinema Alerts test</b>\nIf you can read this, alerts reach you.")
            return 0
        eng.run()
    finally:
        if eng.config_dirty:  # a friend tapped Stop / Track / "turn off roundup": the panel must show it
            write_json(ROOT / "config.json", eng.config)
        eng.state.pop("lastRun", None)
        eng.state.pop("lastCheck", None)  # would change every run and flood the repo with commits
        write_json(ROOT / "alerts-state.json", eng.state)
        if hasattr(eng, "snapshot"):
            doc = eng.movies_doc()
            try:
                sync_posters(ROOT, doc["movies"], lambda u: cffi_download(u, BASE),
                             keep=[w["slug"] for w in config.get("watches", [])])
            except Exception as e:  # posters are a nicety; never fail the run for them
                logging.warning("poster copy skipped: %s", e)
            old = read_json(ROOT / "movies.json", {})
            if doc != {k: old.get(k) for k in doc}:
                write_json(ROOT / "movies.json", {**doc, "bot": tg.username})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
