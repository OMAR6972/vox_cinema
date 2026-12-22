"""Minimal Telegram client: send messages, read replies, answer buttons."""
from __future__ import annotations

import re

import requests

from .textsplit import split_message


BOT_NAME = "Omar Cinema Alerts"


class Telegram:
    def __init__(self, token: str, session=None):
        self.token = token
        self.http = session or requests
        self.username = None

    def api(self, method, body=None, timeout=30):
        r = self.http.post(f"https://api.telegram.org/bot{self.token}/{method}", json=body or {}, timeout=timeout)
        try:
            j = r.json()
        except ValueError:
            j = {}
        if not j.get("ok"):
            raise RuntimeError(f"Telegram {method}: {j.get('description') or r.status_code}")
        return j["result"]

    def start(self):
        me = self.api("getMe")
        self.username = me["username"]
        if me.get("first_name") != BOT_NAME:   # only when it differs: Telegram limits how often a name can change
            try:
                self.api("setMyName", {"name": BOT_NAME})
            except RuntimeError:
                pass
        try:
            self.api("setMyCommands", {"commands": [
                {"command": "movies", "description": "Movies on now and coming soon: track or stop"},
                {"command": "status", "description": "What am I tracking for you?"},
                {"command": "settings", "description": "Your cinemas, screen types, days and times"},
                {"command": "help", "description": "How this works"},
            ]})
        except RuntimeError:
            pass

    def send(self, chat_id, html, buttons=None, silent=False):
        """A message too long for Telegram goes out as several, in order; the buttons sit under the last one."""
        pieces = split_message(html, 4000)
        result = None
        for n, text in enumerate(pieces):
            body = {"chat_id": chat_id, "text": text, "parse_mode": "HTML",
                    "link_preview_options": {"is_disabled": True}}
            if silent or n > 0:
                body["disable_notification"] = True
            if buttons and n == len(pieces) - 1:   # a list = buttons under the message; a dict = a keyboard
                body["reply_markup"] = buttons if isinstance(buttons, dict) else {"inline_keyboard": buttons}
            result = self.api("sendMessage", body)
        return result

    def send_photo(self, chat_id, path, caption_html=None, silent=True):
        """Send a poster from a file in the repo. Silent, so the details message that follows is the one that pings."""
        data = {"chat_id": chat_id, "parse_mode": "HTML"}
        if caption_html:
            data["caption"] = caption_html[:1000]
        if silent:
            data["disable_notification"] = "true"
        with open(path, "rb") as f:
            r = self.http.post(f"https://api.telegram.org/bot{self.token}/sendPhoto", data=data,
                               files={"photo": f}, timeout=60)
        try:
            j = r.json()
        except ValueError:
            j = {}
        if not j.get("ok"):
            raise RuntimeError(f"Telegram sendPhoto: {j.get('description') or r.status_code}")
        return j["result"]

    def updates(self, offset):
        return self.api("getUpdates", {"offset": offset, "timeout": 0,
                                       "allowed_updates": ["message", "callback_query"]})

    def answer_callback(self, qid, text="Done"):
        try:
            self.api("answerCallbackQuery", {"callback_query_id": qid, "text": text})
        except RuntimeError:
            pass

    def invite_link(self, token, group=False):
        if not self.username:
            return None
        return f"https://t.me/{self.username}?{'startgroup' if group else 'start'}={token}"
