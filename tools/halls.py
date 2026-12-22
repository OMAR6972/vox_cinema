"""Builds halls.json (the seat layouts the website draws) from the 3alshebbak project's scraper/data/halls.json.

Those layouts were recorded by AbdallahSaeed0, who agreed to their use here. Only this site's cinemas are kept.
Usage: python tools/halls.py path/to/their/halls.json
"""
import json
import sys

CINEMAS = {
    "elcinema:city-centre-almaza": "VOX City Centre Almaza", "elcinema:mall-of-egypt": "VOX Mall of Egypt",
    "elcinema:city-centre-alexandria": "VOX City Centre Alexandria", "scene:cfc": "Scene CFC",
    "scene:district5": "Scene District 5", "elcinema:americana-plaza": "Americana Plaza Cinema",
    "elcinema:premiere-point90": "Premiere Point 90 Cinema", "elcinema:galaxy-el-maadi": "Galaxy El Maadi Cinema",
    "elcinema:sun-city": "Sun City Cinema", "renaissance:al-masrya-plaza-agazig": "Renaissance Zagazig",
    "renaissance:al_rehab": "Renaissance Al Rehab", "renaissance:banha": "Renaissance Banha",
    "renaissance:dandy_mall": "Renaissance Dandy Mall", "renaissance:downtown": "Renaissance Downtown",
    "renaissance:madinty": "Renaissance Madinaty", "renaissance:san_stephano": "Renaissance San Stefano",
    "renaissance:semoha": "Renaissance Semouha",
}


def build(src: dict) -> dict:
    out = {}
    for key, cinema in CINEMAS.items():
        out[cinema] = [{"n": h["name"], "f": h.get("formats") or [],
                        "r": [row for section in h["sections"] for row in section["rows"]]}
                       for h in src[key]["halls"]]
    return out


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        doc = build(json.load(f))
    with open("halls.json", "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print(sum(len(v) for v in doc.values()), "halls in", len(doc), "cinemas")
