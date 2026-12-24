#!/usr/bin/env python3
"""
MHGU Desk — Kiranico Skill Scraper, Auditor & Gzip+Base64 Compressor.

Usage:
  python3 scripts/scrape_skills.py --audit          # Scrape & cross-audit against RAW_ARMOR_GZ_B64 in index.html
  python3 scripts/scrape_skills.py --embed          # Scrape, audit, and update RAW_SKILLS_GZ_B64 in index.html
"""

import argparse
import base64
import gzip
import json
import re
import sys
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

KIRANICO_SKILL_URL = "https://mhgu.kiranico.com/skill"

# Deterministic MHGU skill categories:
#   off  = Offense / Damage / Affinity / Element / Hunting Arts
#   bm   = Blademaster (Sharpness / Guard / Sheathe)
#   gn   = Gunner (Bowgun / Bow / Shot / Coating / Reload / Recoil)
#   def  = Defense / Resistances / Evasion / Stamina / Recovery
#   util = Utility / Gathering / Support / Special Armor Mechanics
#   comp = Compound & Deviant Soul skills ("Combines the effects...")
CAT_BM = {
    "Sharpener", "Handicraft", "Sharpness", "Fencing", "Grinder", "Blunt",
    "Crit Draw", "Punish Draw", "Sheathing", "Sheathe Sharpen", "Bladescale",
    "Guard", "Guard Up",
}
CAT_GN = {
    "Reload Spd", "Recoil", "Precision", "Normal Up", "Pierce Up", "Pellet Up",
    "Heavy Up", "Normal S+", "Pierce S+", "Pellet S+", "Crag S+", "Clust S+",
    "Poison C+", "Para C+", "Sleep C+", "Power C+", "Elem C+", "C.Range C+",
    "Exhaust C+", "Blast C+", "Rapid Fire", "Dead Eye", "Loading", "Haphazard",
    "Ammo Saver",
}
CAT_OFF = {
    "Attack", "Fire Atk", "Water Atk", "Thunder Atk", "Ice Atk", "Dragon Atk",
    "Elemental", "Status", "Expert", "Tenderizer", "Chain Crit", "Crit Status",
    "Crit Element", "Critical Up", "Negative Crit", "FastCharge", "KO",
    "Stam Drain", "Maestro", "Artillery", "Destroyer", "Bomb Boost",
    "Gloves Off", "Spirit", "Unscathed", "Chance", "Dragon Spirit",
    "Potential", "Survivor", "Furor", "Crisis", "Mounting", "Vault",
    "Insight", "Endurance", "Prolong SP",
}
CAT_DEF = {
    "Poison", "Paralysis", "Sleep", "Stun", "Hearing", "Wind Res",
    "Tremor Res", "Bind Res", "Heat Res", "Cold Res", "ColdBlooded",
    "HotBlooded", "Anti-Theft", "Def Lock", "Frenzy Res", "Biology",
    "Bleeding", "Defense", "Health", "Fire Res", "Water Res", "Thunder Res",
    "Ice Res", "Dragon Res", "Blight Res", "Stamina", "Constitution",
    "Stam Recov", "Distance Runner", "Evasion", "Evade Dist", "Bubble",
    "Guts", "Protection", "Hero Shield", "Rec Level", "Rec Speed",
    "Anti-Kushala", "Anti-Chameleos", "Anti-Teostra",
}
CAT_UTIL = {
    "Sense", "Team Player", "TeamLeader", "Psychic", "Perception", "Ranger",
    "Transporter", "Lasting Pwr", "Wide-Range", "Hunger", "Gluttony", "Eating",
    "Light Eater", "Carnivore", "Mycology", "Botany", "Combo Rate",
    "Combo Plus", "Speed Setup", "Gathering", "Honey", "Charmer", "Whim",
    "Fate", "Carving", "Capturer", "Torso Up", "Secret Arts", "Talisman Boost",
}


class SkillTableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_tr = False
        self.in_td = False
        self.in_a = False
        self.cur_href = ""
        self.cur_cell = []
        self.cur_row = []
        self.cur_row_links = []
        self.rows = []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "tr":
            self.in_tr = True
            self.cur_row = []
            self.cur_row_links = []
        elif tag == "td" and self.in_tr:
            self.in_td = True
            self.cur_cell = []
        elif tag == "a" and self.in_td:
            self.in_a = True
            self.cur_href = d.get("href", "")

    def handle_endtag(self, tag):
        if tag == "a" and self.in_a:
            self.in_a = False
        elif tag == "td" and self.in_td:
            self.in_td = False
            txt = re.sub(r"\s+", " ", "".join(self.cur_cell)).strip()
            self.cur_row.append(txt)
            self.cur_row_links.append(self.cur_href)
            self.cur_href = ""
        elif tag == "tr" and self.in_tr:
            self.in_tr = False
            if self.cur_row:
                self.rows.append((self.cur_row, self.cur_row_links))

    def handle_data(self, data):
        if self.in_td:
            self.cur_cell.append(data)


def classify_skill(name: str, levels: list) -> str:
    if any("Combines the effects" in lv[2] for lv in levels):
        return "comp"
    if name in CAT_BM:
        return "bm"
    if name in CAT_GN:
        return "gn"
    if name in CAT_OFF:
        return "off"
    if name in CAT_DEF:
        return "def"
    if name in CAT_UTIL:
        return "util"
    return "comp"


def scrape_kiranico_skills() -> list:
    req = urllib.request.Request(
        KIRANICO_SKILL_URL,
        headers={"User-Agent": "MHGU-Desk-SkillAuditor/1.0 (+https://mhgu.kiranico.com/skill)"},
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        page = resp.read().decode("utf-8", "ignore")

    parser = SkillTableParser()
    parser.feed(page)

    skills = []
    cur = None
    for row, links in parser.rows:
        if len(row) == 1 and links[0] and "/skill/" in links[0]:
            slug = links[0].split("/skill/")[-1].strip()
            cur = {"n": row[0], "u": slug, "c": "", "l": []}
            skills.append(cur)
        elif len(row) == 3 and cur is not None:
            active_name, pts_s, desc = row
            pts = 0 if pts_s.strip() == "-" else int(pts_s.replace("+", "").strip())
            # Normalize Torso Up (Kiranico lists '-' / '-' because it is a passive chest multiplier)
            if cur["n"] == "Torso Up" and (active_name == "-" or desc == "-"):
                active_name = "Torso Up"
                desc = "Doubles all Skill Points (including Decorations) on the equipped Chest armor piece."
            cur["l"].append([pts, active_name, desc])

    for s in skills:
        # Sort positive thresholds descending, then 0, then negative descending (-10 before -15 before -20)
        s["l"].sort(key=lambda lv: (0 if lv[0] > 0 else (1 if lv[0] == 0 else 2), -lv[0]))
        s["c"] = classify_skill(s["n"], s["l"])

    return skills


def audit_against_armor(skills: list, index_html_path: Path) -> dict:
    html = index_html_path.read_text(encoding="utf-8")
    m = re.search(r'const\s+RAW_ARMOR_GZ_B64\s*=\s*"([A-Za-z0-9+/=]+)"', html)
    if not m:
        raise RuntimeError("RAW_ARMOR_GZ_B64 not found in index.html")
    armor_raw = json.loads(gzip.decompress(base64.b64decode(m.group(1))).decode("utf-8"))

    sk_re = re.compile(r"([A-Za-z0-9][A-Za-z0-9\s\-'.+/]*?)\s*:\s*([+-]?\d+|-)")
    armor_skills = set()
    for a in armor_raw:
        for sk_str in [a[10]] + [pc[5] for pc in a[12]]:
            if not sk_str or sk_str == "-":
                continue
            for nm, _ in sk_re.findall(sk_str):
                armor_skills.add(nm.strip())

    scraped_map = {s["n"].lower(): s for s in skills}
    missing = sorted(sk for sk in armor_skills if sk.lower() not in scraped_map)
    empty_desc = [
        (s["n"], lv[0])
        for s in skills
        for lv in s["l"]
        if not lv[1] or lv[1] == "-" or not lv[2] or lv[2] == "-" or "<" in lv[2]
    ]
    names = [s["n"].lower() for s in skills]
    dups = sorted({n for n in names if names.count(n) > 1})
    cat_counts = {}
    for s in skills:
        cat_counts[s["c"]] = cat_counts.get(s["c"], 0) + 1

    return {
        "scraped_trees": len(skills),
        "scraped_levels": sum(len(s["l"]) for s in skills),
        "armor_unique_skills": len(armor_skills),
        "armor_matched": len(armor_skills) - len(missing),
        "missing_from_scrape": missing,
        "anomalies": empty_desc,
        "duplicates": dups,
        "categories": cat_counts,
    }


def compress_skills(skills: list) -> str:
    raw = json.dumps(skills, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return base64.b64encode(gzip.compress(raw, compresslevel=9)).decode("ascii")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audit", action="store_true", help="Print audit summary and exit")
    ap.add_argument("--embed", action="store_true", help="Embed RAW_SKILLS_GZ_B64 into index.html")
    ap.add_argument("--out-b64", type=str, default="", help="Optional path to write compressed base64")
    args = ap.parse_args()

    root = Path(__file__).resolve().parent.parent
    index_path = root / "index.html"

    skills = scrape_kiranico_skills()
    report = audit_against_armor(skills, index_path)
    b64 = compress_skills(skills)
    report["gz_b64_bytes"] = len(b64)

    print(json.dumps(report, indent=2, ensure_ascii=False))

    if report["missing_from_scrape"] or report["anomalies"] or report["duplicates"]:
        print("AUDIT FAILED!", file=sys.stderr)
        sys.exit(1)

    if args.out_b64:
        Path(args.out_b64).write_text(b64, encoding="utf-8")

    if args.embed:
        html = index_path.read_text(encoding="utf-8")
        line = f'    const RAW_SKILLS_GZ_B64 = "{b64}";'
        if re.search(r'^\s*const\s+RAW_SKILLS_GZ_B64\s*=\s*"[^"]*";', html, flags=re.M):
            html_new = re.sub(
                r'^\s*const\s+RAW_SKILLS_GZ_B64\s*=\s*"[^"]*";',
                line,
                html,
                count=1,
                flags=re.M,
            )
        else:
            anchor = r'(^\s*const\s+RAW_HAM_GZ_B64\s*=\s*"[^"]*";)'
            if not re.search(anchor, html, flags=re.M):
                raise RuntimeError("RAW_HAM_GZ_B64 anchor not found in index.html")
            html_new = re.sub(anchor, r"\1\n" + line, html, count=1, flags=re.M)
        index_path.write_text(html_new, encoding="utf-8")
        print(f"Embedded RAW_SKILLS_GZ_B64 ({len(b64)} bytes) into {index_path.name}")


if __name__ == "__main__":
    main()
