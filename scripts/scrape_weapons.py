#!/usr/bin/env python3
"""
Scrape, audit, and Gzip+Base64 compress MHGU weapon classes from Kiranico:
  Batch 1:
    - Great Sword (gs)    -> https://mhgu.kiranico.com/greatsword
    - Long Sword (ls)     -> https://mhgu.kiranico.com/longsword
    - Dual Blades (db)    -> https://mhgu.kiranico.com/dualblades
    - Switch Axe (sa)     -> https://mhgu.kiranico.com/switchaxe
  Batch 2:
    - Sword & Shield (sns)-> https://mhgu.kiranico.com/sword
    - Hunting Horn (hh)   -> https://mhgu.kiranico.com/huntinghorn
    - Lance (lan)         -> https://mhgu.kiranico.com/lance
    - Gunlance (gl)       -> https://mhgu.kiranico.com/gunlance

Matches the exact JSON schema of RAW_CB_GZ_B64 / RAW_HAM_GZ_B64 in index.html,
plus optional `el2`/`ev2` (Dual Blades), `phial`/`ph` (Switch Axe),
`notes`/`nt` + deduplicated `songs` map (Hunting Horn), and `shelling`/`shl` (Gunlance).
"""
import argparse
import base64
import concurrent.futures
import gzip
import html as htmllib
import json
import os
import re
import sys
import time
import urllib.request

# Tuple: (wt, slug, const_name, extra_col) where extra_col in (None, "phial", "notes", "shelling")
WEAPONS_BATCH1 = [
    ("gs", "greatsword", "RAW_GS_GZ_B64", None),
    ("ls", "longsword", "RAW_LS_GZ_B64", None),
    ("db", "dualblades", "RAW_DB_GZ_B64", None),
    ("sa", "switchaxe", "RAW_SA_GZ_B64", "phial"),
]

WEAPONS_BATCH2 = [
    ("sns", "sword", "RAW_SNS_GZ_B64", None),
    ("hh", "huntinghorn", "RAW_HH_GZ_B64", "notes"),
    ("lan", "lance", "RAW_LAN_GZ_B64", None),
    ("gl", "gunlance", "RAW_GL_GZ_B64", "shelling"),
]

WEAPONS = WEAPONS_BATCH2

ELEM_MAP = {
    "fir": "Fire", "fire": "Fire",
    "wat": "Water", "water": "Water",
    "thn": "Thunder", "thunder": "Thunder",
    "ice": "Ice",
    "dra": "Dragon", "dragon": "Dragon",
    "psn": "Poison", "poison": "Poison",
    "par": "Paralysis", "para": "Paralysis", "paralysis": "Paralysis",
    "sle": "Sleep", "sleep": "Sleep",
    "bla": "Blast", "blast": "Blast",
}

SHARP_COLORS = ["red", "orange", "yellow", "green", "blue", "white", "purple"]
SHARP_LABELS = ["Red", "Orange", "Yellow", "Green", "Blue", "White", "Purple"]

DEVIANTS = [
    "Redhelm Arzuros", "Snowbaron Lagombi", "Stonefist Hermitaur",
    "Dreadqueen Rathian", "Drilltusk Tetsucabra", "Silverwind Nargacuga",
    "Crystalbeard Uragaan", "Deadeye Yian Garuga", "Dreadking Rathalos",
    "Thunderlord Zinogre", "Grimclaw Tigrex", "Hellblade Glavenus",
    "Nightcloak Malfestio", "Rustrazor Ceanataur", "Soulseer Mizutsune",
    "Boltreaver Astalos", "Elderfrost Gammoth", "Bloodbath Diablos",
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
}


def fetch_url(url: str, retries: int = 3) -> str:
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=25) as resp:
                return resp.read().decode("utf-8", "ignore")
        except Exception as exc:
            last_err = exc
            time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch {url}: {last_err}")


def strip_tags(s: str) -> str:
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def load_monster_names_from_index(index_path: str) -> list[str]:
    if not os.path.exists(index_path):
        return []
    with open(index_path, "r", encoding="utf-8") as f:
        text = f.read()
    m = re.search(r'const RAW_MON_GZ_B64\s*=\s*"([^"]+)"', text)
    if not m:
        return []
    raw = json.loads(gzip.decompress(base64.b64decode(m.group(1))).decode("utf-8"))
    names = [x.get("name", "") for x in raw if x.get("name")]
    # Longest names first for accurate substring matching (e.g. Silver Rathalos before Rathalos)
    names.sort(key=len, reverse=True)
    return names


def parse_sharpness_cell(td_html: str) -> tuple[list[list[int]], str, str]:
    bars = re.findall(r'<div[^>]*class=["\'][^"\']*sharpness-bar[^"\']*["\'][^>]*>(.*?)</div>', td_html, re.S)
    sh = []
    for bar_html in bars[:3]:
        arr = [0, 0, 0, 0, 0, 0, 0]
        for width_str, cls in re.findall(r'style=["\']width:(\d+)px["\'][^>]*class=["\']([a-z]+)["\']', bar_html):
            if cls in SHARP_COLORS:
                arr[SHARP_COLORS.index(cls)] = int(width_str)
        # Also handle class before style just in case
        if sum(arr) == 0:
            for cls, width_str in re.findall(r'class=["\']([a-z]+)["\'][^>]*style=["\']width:(\d+)px["\']', bar_html):
                if cls in SHARP_COLORS:
                    arr[SHARP_COLORS.index(cls)] = int(width_str)
        sh.append(arr)
    while len(sh) < 3:
        sh.append(sh[-1][:] if sh else [10, 0, 0, 0, 0, 0, 0])

    def top_color(arr: list[int]) -> str:
        for idx in range(6, -1, -1):
            if arr[idx] > 0:
                return SHARP_LABELS[idx]
        return "Red"

    return sh, top_color(sh[0]), top_color(sh[2])


def parse_secondary_cell(td_html: str) -> dict:
    txt = strip_tags(td_html)
    res = {"el": "", "ev": 0, "el2": "", "ev2": 0, "aff": 0, "ac": None, "def": 0}
    if not txt:
        return res

    # Defense: Def+15 or Def +15
    m_def = re.search(r"Def\s*\+?\s*(\d+)", txt, re.I)
    if m_def:
        res["def"] = int(m_def.group(1))

    # Chaos Gore dual affinity: -30% → +15% or -30%/15%
    m_chaos = re.search(r"([+-]?\d+)%\s*(?:→|->|/)\s*([+-]?\d+)%", txt)
    if m_chaos:
        res["aff"] = int(m_chaos.group(1))
        res["ac"] = int(m_chaos.group(2))
    else:
        m_aff = re.search(r"([+-]?\d+)%", txt)
        if m_aff:
            res["aff"] = int(m_aff.group(1))

    # Elements / Statuses (up to 2 for Dual Blades)
    elems = re.findall(r"\b(Fir|Fire|Wat|Water|Thn|Thunder|Ice|Dra|Dragon|Psn|Poison|Par|Para|Paralysis|Sle|Sleep|Bla|Blast)\s+(\d+)", txt, re.I)
    if elems:
        res["el"] = ELEM_MAP[elems[0][0].lower()]
        res["ev"] = int(elems[0][1])
    if len(elems) >= 2:
        res["el2"] = ELEM_MAP[elems[1][0].lower()]
        res["ev2"] = int(elems[1][1])

    return res


def parse_slots(td_html: str) -> tuple[str, int]:
    txt = strip_tags(td_html)
    cnt = txt.count("◯") + txt.count("O") + txt.count("○")
    cnt = max(0, min(3, cnt))
    sym = "◯" * cnt + "—" * (3 - cnt)
    return sym, cnt


def normalize_phial(raw_phial: str) -> str:
    txt = re.sub(r"\s+", " ", raw_phial).strip()
    if not txt:
        return ""
    if txt.startswith("Para "):
        return "Paralysis " + txt[5:]
    if txt == "Para":
        return "Paralysis"
    return txt


def parse_notes_cell(td_html: str) -> str:
    tones = re.findall(r"tone-(\d+)", td_html)
    return "".join(tones[:3])


def parse_shelling_cell(td_html: str) -> str:
    txt = strip_tags(td_html)
    m = re.search(r"\b(Normal|Long|Wide)\s*(\d+)\b", txt, re.I)
    if m:
        return f"{m.group(1).capitalize()} {m.group(2)}"
    return txt


def parse_weapon_list_page(slug: str, wt: str, extra_col: str | None) -> list[dict]:
    url = f"https://mhgu.kiranico.com/{slug}"
    page = fetch_url(url)
    m_tbl = re.search(r'<table[^>]*id=["\']weaponList["\'][^>]*>(.*?)</table>', page, re.S)
    if not m_tbl:
        raise RuntimeError(f"Could not find #weaponList in {url}")
    trs = re.findall(r"<tr[^>]*>.*?</tr>", m_tbl.group(1), re.S)

    trees = []
    i = 0
    num = 0
    while i < len(trs):
        tr = trs[i]
        if "data-w" not in tr:
            i += 1
            continue
        num += 1
        m_link = re.search(r'<a[^>]*href=["\'](/weapon/[a-zA-Z0-9]+)["\'][^>]*>(.*?)</a>', tr, re.S)
        if not m_link:
            i += 1
            continue
        detail_path = m_link.group(1)
        tree_name = strip_tags(m_link.group(2))
        src_url = "https://mhgu.kiranico.com" + detail_path

        branches = []
        for bm in re.finditer(r"↳\s*<small>\s*LV(\d+)\s*</small>\s*→\s*<small>\s*<a[^>]*>(.*?)</a>\s*</small>", tr, re.S):
            branches.append({"to": strip_tags(bm.group(2)), "fromLv": int(bm.group(1))})

        i += 1
        levels = []
        rare_first = ""
        while i < len(trs) and "data-w" not in trs[i]:
            lv_tr = trs[i]
            tds = re.findall(r"<td[^>]*>(.*?)</td>", lv_tr, re.S)
            min_cols = 7 if extra_col else 6
            if len(tds) >= min_cols:
                raw_lv_name = strip_tags(tds[0])
                m_lv = re.search(r"^(.*?)\s+LV(\d+)$", raw_lv_name)
                if m_lv:
                    lv_name = m_lv.group(1).strip()
                    lv_num = int(m_lv.group(2))
                else:
                    lv_name = raw_lv_name
                    lv_num = len(levels) + 1

                raw_str = strip_tags(tds[1])
                raw_val = int(re.sub(r"[^\d]", "", raw_str) or "0")

                sec = parse_secondary_cell(tds[2])
                sh, sb, sp2 = parse_sharpness_cell(tds[3])

                phial_str = ""
                notes_str = ""
                shelling_str = ""
                if extra_col == "phial":
                    phial_str = normalize_phial(strip_tags(tds[4]))
                    sl_sym, sl_cnt = parse_slots(tds[5])
                    rare_str = strip_tags(tds[6])
                elif extra_col == "notes":
                    notes_str = parse_notes_cell(tds[4])
                    sl_sym, sl_cnt = parse_slots(tds[5])
                    rare_str = strip_tags(tds[6])
                elif extra_col == "shelling":
                    shelling_str = parse_shelling_cell(tds[4])
                    sl_sym, sl_cnt = parse_slots(tds[5])
                    rare_str = strip_tags(tds[6])
                else:
                    sl_sym, sl_cnt = parse_slots(tds[4])
                    rare_str = strip_tags(tds[5])

                if not rare_first and rare_str:
                    rare_first = rare_str

                lv_obj = {
                    "lv": lv_num,
                    "name": lv_name,
                    "raw": raw_val,
                    "el": sec["el"],
                    "ev": sec["ev"],
                    "aff": sec["aff"],
                    "def": sec["def"],
                    "sl": sl_cnt,
                    "sh": sh,
                    "sb": sb,
                    "sp2": sp2,
                    "fg": {"z": 0, "c": [], "u": []},
                }
                if sec["el2"]:
                    lv_obj["el2"] = sec["el2"]
                    lv_obj["ev2"] = sec["ev2"]
                if sec["ac"] is not None:
                    lv_obj["ac"] = sec["ac"]
                if phial_str:
                    lv_obj["ph"] = phial_str
                if notes_str:
                    lv_obj["nt"] = notes_str
                if shelling_str:
                    lv_obj["shl"] = shelling_str
                levels.append(lv_obj)
            i += 1

        if not levels:
            continue

        evo_names = []
        for lv in levels:
            if lv["name"] and (not evo_names or evo_names[-1] != lv["name"]):
                evo_names.append(lv["name"])

        max_lv = levels[-1]
        min_raw = levels[0]["raw"]
        max_raw = max_lv["raw"]
        raw_range = f"{min_raw}" if min_raw == max_raw else f"{min_raw}–{max_raw}"
        sl_sym_max = "◯" * max_lv["sl"] + "—" * (3 - max_lv["sl"])

        entry = {
            "id": f"{wt}-{num:03d}",
            "num": num,
            "tree": tree_name,
            "baseKey": tree_name,
            "evo": " → ".join(evo_names),
            "rare": rare_first or "Rare 1",
            "dev": "",
            "mon": "",
            "minRaw": min_raw,
            "maxRaw": max_raw,
            "rawRange": raw_range,
            "el": max_lv["el"],
            "ev": max_lv["ev"],
            "affinity": max_lv["aff"],
            "defense": max_lv["def"],
            "slots": sl_sym_max,
            "slotCount": max_lv["sl"],
            "sb": max_lv["sb"],
            "sp2": max_lv["sp2"],
            "mats": "",
            "src": src_url,
            "parent": None,
            "branches": branches,
            "levels": levels,
        }
        if max_lv.get("el2"):
            entry["el2"] = max_lv["el2"]
            entry["ev2"] = max_lv["ev2"]
        if "ac" in max_lv:
            entry["ac"] = max_lv["ac"]
        if extra_col == "phial":
            entry["phial"] = max_lv.get("ph", "")
        elif extra_col == "notes":
            entry["notes"] = max_lv.get("nt", "")
        elif extra_col == "shelling":
            entry["shelling"] = max_lv.get("shl", "")

        trees.append(entry)

    by_key = {w["baseKey"]: w for w in trees}
    for w in trees:
        for b in w["branches"]:
            child = by_key.get(b["to"])
            if child and child["parent"] is None:
                child["parent"] = {"parent": w["baseKey"], "fromLv": b["fromLv"]}

    return trees


def parse_mat_cell(td_html: str) -> list[str]:
    """Extract Create/Upgrade material entries above the Palico Scrap `―` divider."""
    items = []
    divs = re.findall(r"<div[^>]*>(.*?)</div>", td_html, re.S)
    for d in divs:
        txt = strip_tags(d)
        if not txt:
            continue
        if txt in ("―", "—", "-", "--"):
            break
        if "badge-warning" in d or re.match(r"^Key\s+", txt):
            txt = re.sub(r"^Key\s+", "[Key] ", txt)
        txt = re.sub(r"\s+x\s*(\d+)\b", r" x\1", txt)
        txt = re.sub(r"\s*:\s*(\d+)\b", r": \1", txt)
        items.append(txt)
    return items


def parse_hh_melody_table(tables: list[str], w: dict) -> dict[str, list[list]]:
    """Extract per-note-combo songs from a Hunting Horn detail page."""
    mel_table = None
    for t in tables:
        if "Self-Improvement" in t and "tone-" in t:
            mel_table = t
            break
    if not mel_table:
        return {}

    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", mel_table, re.S)
    if not rows:
        return {}

    # Header row: ['', '', 'LV1', 'LV2', ...]
    ths = [strip_tags(x) for x in re.findall(r"<th[^>]*>(.*?)</th>", rows[0], re.S)]
    lv_col_map = {}
    for col_idx, th in enumerate(ths):
        m = re.search(r"LV(\d+)", th)
        if m:
            lv_col_map[col_idx] = int(m.group(1))

    lv_to_nt = {lv["lv"]: lv.get("nt", "") for lv in w["levels"]}
    combo_songs: dict[str, list[list]] = {}

    for r in rows[1:]:
        tds = re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)
        if len(tds) < 3:
            continue
        seq = "".join(re.findall(r"tone-(\d+)", tds[0]))
        if not seq:
            continue
        # Col 1: <div>Song Name</div><small><div>effect1</div><div>effect2</div></small>
        m_name = re.search(r"<div[^>]*>(.*?)</div>", tds[1], re.S)
        song_name = strip_tags(m_name.group(1)) if m_name else strip_tags(tds[1])
        m_small = re.search(r"<small[^>]*>(.*?)</small>", tds[1], re.S)
        effects = []
        if m_small:
            for ed in re.findall(r"<div[^>]*>(.*?)</div>", m_small.group(1), re.S):
                et = strip_tags(ed)
                if et:
                    effects.append(et)
        eff_str = " / ".join(effects)
        song_entry = [seq, song_name, eff_str]

        # Associate with each level that has ○ in its column
        seen_nt_for_song = set()
        for col_idx, lv_num in lv_col_map.items():
            if col_idx < len(tds) and "○" in strip_tags(tds[col_idx]):
                nt = lv_to_nt.get(lv_num, "")
                if nt and nt not in seen_nt_for_song:
                    seen_nt_for_song.add(nt)
                    combo_songs.setdefault(nt, []).append(song_entry)

    return combo_songs


MONSTER_ALIASES = [
    ("chaotic gore", "Chaotic Gore Magala"),
    ("c.gore", "Chaotic Gore Magala"),
    ("s.magala", "Shagaru Magala"),
    ("shagaru", "Shagaru Magala"),
    ("s.rathalos", "Silver Rathalos"),
    ("g.rathian", "Gold Rathian"),
    ("kushala", "Kushala Daora"),
    ("daora", "Kushala Daora"),
    ("brachydios", "Brachydios"),
    ("brach ", "Brachydios"),
    ("lao-shan", "Lao-Shan Lung"),
    ("teostra", "Teostra"),
    ("chameleos", "Chameleos"),
    ("yian garuga", "Yian Garuga"),
    ("garuga", "Yian Garuga"),
    ("yian kut-ku", "Yian Kut-Ku"),
    ("kut-ku", "Yian Kut-Ku"),
    ("nargacuga", "Nargacuga"),
    ("narga ", "Nargacuga"),
    ("lagiacrus", "Lagiacrus"),
    ("lagi ", "Lagiacrus"),
    ("tetsucabra", "Tetsucabra"),
    ("tetsu ", "Tetsucabra"),
    ("nibelsnarf", "Nibelsnarf"),
    ("nibel ", "Nibelsnarf"),
    ("ahtal", "Ahtal-Ka"),
]


def detect_monster_in_blob(blob_low: str, monster_names: list[str], valid_set: set[str]) -> str:
    for mn in monster_names:
        ml = mn.lower()
        if len(ml) >= 4 and ml in blob_low:
            return mn
    for alias, target in MONSTER_ALIASES:
        if alias in blob_low and target in valid_set:
            return target
    return ""


def enrich_weapon_materials(w: dict, monster_names: list[str], extra_col: str | None) -> dict[str, list[list]]:
    page = fetch_url(w["src"])
    tables = re.findall(r"<table[^>]*>(.*?)</table>", page, re.S)
    mat_table = None
    for t in tables:
        if ">Price<" in t and ">Create<" in t and ">Upgrade<" in t:
            mat_table = t
            break

    hh_combos = parse_hh_melody_table(tables, w) if extra_col == "notes" else {}

    if not mat_table:
        return hh_combos

    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", mat_table, re.S)
    lv_map = {lv["lv"]: lv for lv in w["levels"]}
    uniq_mats = []
    seen_mats = set()

    for r in rows:
        tds = re.findall(r"<td[^>]*>(.*?)</td>", r, re.S)
        if len(tds) < 4:
            continue
        divs = re.findall(r"<div[^>]*>(.*?)</div>", tds[0], re.S)
        lv_label = ""
        for d in divs:
            if "<small" in d or "<a " in d or "↳" in d or "&darr;" in d or "↓" in d:
                continue
            txt = strip_tags(d)
            if re.search(r"\bLV(\d+)\b", txt):
                lv_label = txt
                break
        if not lv_label:
            lv_label = strip_tags(divs[0] if divs else tds[0])
        m_lv = re.search(r"\bLV(\d+)\b", lv_label)
        if not m_lv:
            continue
        lv_num = int(m_lv.group(1))
        lv_obj = lv_map.get(lv_num)
        if not lv_obj:
            continue

        price_txt = strip_tags(tds[1])
        price_num = int(re.sub(r"[^\d]", "", price_txt) or "0")
        c_list = parse_mat_cell(tds[2])
        u_list = parse_mat_cell(tds[3])
        lv_obj["fg"] = {"z": price_num, "c": c_list, "u": u_list}

        for raw_m in c_list + u_list:
            if re.search(r":\s*\d+$", raw_m):
                continue
            clean = re.sub(r"^\[Key\]\s*", "", raw_m)
            clean = re.sub(r"\s*x\d+$", "", clean).strip()
            if clean and clean.lower() not in seen_mats:
                seen_mats.add(clean.lower())
                uniq_mats.append(clean)

    w["mats"] = ", ".join(uniq_mats)

    search_blob = (w["tree"] + " " + w["evo"] + " " + w["mats"]).lower()
    if w["rare"] == "Rare X":
        for dev in DEVIANTS:
            first_word = dev.split()[0].lower()
            if dev.lower() in search_blob or first_word in search_blob:
                w["dev"] = dev
                w["mon"] = dev
                break
    if not w["mon"] and monster_names:
        valid_set = set(monster_names)
        # Priority 1: tree/evo name (most explicit)
        w["mon"] = detect_monster_in_blob((w["tree"] + " " + w["evo"]).lower(), monster_names, valid_set)
        # Priority 2: LV1 create/upgrade materials (primary monster parts)
        if not w["mon"] and w["levels"]:
            lv1_fg = w["levels"][0].get("fg", {})
            lv1_blob = " ".join((lv1_fg.get("c") or []) + (lv1_fg.get("u") or [])).lower()
            w["mon"] = detect_monster_in_blob(lv1_blob, monster_names, valid_set)
        # Priority 3: remaining materials (skip pure iron/bone/ore/elder starter trees)
        if not w["mon"]:
            tl = w["tree"].lower()
            if not any(p in tl for p in ("iron ", "bone ", "petrified ", "yukumo ", "hunter's ", "elder ", "worn ", "rusted ")):
                w["mon"] = detect_monster_in_blob(w["mats"].lower(), monster_names, valid_set)

    return hh_combos


def audit_weapon_data(wt: str, trees: list[dict], extra_col: str | None, hh_songs: dict | None = None) -> dict:
    assert len(trees) >= 80, f"{wt}: unexpectedly few trees ({len(trees)})"
    total_levels = 0
    with_fg = 0
    missing_fg_list = []
    dual_elem = 0
    phials = set()
    shellings = set()
    note_combos = set()
    by_key = {w["baseKey"]: w for w in trees}
    assert len(by_key) == len(trees), f"{wt}: duplicate baseKeys found!"
    broken_branches = []

    for w in trees:
        assert w["tree"] and w["id"], f"{wt}: missing tree/id"
        assert w["levels"], f"{wt}: {w['tree']} has no levels"
        assert w["maxRaw"] > 0 and w["minRaw"] > 0, f"{wt}: {w['tree']} invalid raw"
        if w.get("el2"):
            dual_elem += 1
        if extra_col == "phial":
            assert w.get("phial"), f"{wt}: {w['tree']} missing phial"
            phials.add(w["phial"].split()[0])
        elif extra_col == "shelling":
            assert re.match(r"^(Normal|Long|Wide) [1-5]$", w.get("shelling", "")), f"{wt}: {w['tree']} invalid shelling: {w.get('shelling')}"
            shellings.add(w["shelling"])
        elif extra_col == "notes":
            assert re.match(r"^[1-8]{3}$", w.get("notes", "")), f"{wt}: {w['tree']} invalid notes: {w.get('notes')}"
        for b in w["branches"]:
            if b["to"] not in by_key:
                broken_branches.append((w["tree"], b["to"]))
        for lv in w["levels"]:
            total_levels += 1
            assert len(lv["sh"]) == 3 and all(len(bar) == 7 for bar in lv["sh"]), f"{wt}: invalid sharpness in {w['tree']}"
            if extra_col == "shelling":
                assert re.match(r"^(Normal|Long|Wide) [1-5]$", lv.get("shl", "")), f"{wt}: {w['tree']} LV{lv['lv']} invalid shl: {lv.get('shl')}"
                shellings.add(lv["shl"])
            elif extra_col == "notes":
                nt = lv.get("nt", "")
                assert re.match(r"^[1-8]{3}$", nt), f"{wt}: {w['tree']} LV{lv['lv']} invalid nt: {nt}"
                note_combos.add(nt)
                if hh_songs is not None:
                    assert nt in hh_songs and len(hh_songs[nt]) >= 2, f"{wt}: missing songs for note combo {nt} in {w['tree']}"
            if lv["fg"]["z"] > 0 or lv["fg"]["c"] or lv["fg"]["u"]:
                with_fg += 1
            else:
                missing_fg_list.append(f"{w['tree']} LV{lv['lv']}")

    fg_ratio = with_fg / max(1, total_levels)
    assert fg_ratio >= 0.98, f"{wt}: too few levels with forge materials ({with_fg}/{total_levels}), missing: {missing_fg_list[:10]}"
    assert len(broken_branches) == 0, f"{wt}: {len(broken_branches)} broken branch targets: {broken_branches[:5]}"
    res = {
        "wt": wt,
        "trees": len(trees),
        "levels": total_levels,
        "fg_levels": with_fg,
        "missing_fg": missing_fg_list,
        "dual_elem": dual_elem,
        "deviants": sum(1 for w in trees if w["dev"]),
        "monsters": sum(1 for w in trees if w["mon"]),
        "defense_bonus": sum(1 for w in trees if w["defense"] > 0),
        "chaos_aff": sum(1 for w in trees if "ac" in w),
    }
    if phials:
        res["phials"] = sorted(phials)
    if shellings:
        res["shellings"] = sorted(shellings)
    if note_combos:
        res["note_combos"] = len(note_combos)
        res["songs_combos"] = len(hh_songs or {})
    return res


def compress_b64(obj) -> str:
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    gz = gzip.compress(raw, compresslevel=9)
    return base64.b64encode(gz).decode("ascii")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch", choices=["1", "2"], default="2")
    parser.add_argument("--out", default="/tmp/mhgu_batch2_b64.json")
    args = parser.parse_args()

    weapon_list = WEAPONS_BATCH1 if args.batch == "1" else WEAPONS_BATCH2
    index_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "index.html")
    monster_names = load_monster_names_from_index(index_path)
    print(f"Loaded {len(monster_names)} monster names from index.html", flush=True)

    output = {}
    stats = []

    for wt, slug, const_name, extra_col in weapon_list:
        t0 = time.time()
        print(f"[{wt.upper()}] Parsing list page https://mhgu.kiranico.com/{slug} ...", flush=True)
        trees = parse_weapon_list_page(slug, wt, extra_col)
        print(f"[{wt.upper()}] Found {len(trees)} trees. Fetching detail pages...", flush=True)

        errors = []
        hh_songs_master: dict[str, list[list]] = {}
        hh_conflicts = []
        with concurrent.futures.ThreadPoolExecutor(max_workers=16) as ex:
            futs = {ex.submit(enrich_weapon_materials, w, monster_names, extra_col): w["tree"] for w in trees}
            for fut in concurrent.futures.as_completed(futs):
                tname = futs[fut]
                try:
                    combos = fut.result()
                    if extra_col == "notes" and combos:
                        for nt, slist in combos.items():
                            if nt not in hh_songs_master:
                                hh_songs_master[nt] = slist
                            elif hh_songs_master[nt] != slist:
                                hh_conflicts.append((tname, nt, len(hh_songs_master[nt]), len(slist)))
                except Exception as exc:
                    errors.append((tname, str(exc)))

        if errors:
            print(f"[{wt.upper()}] WARNING: {len(errors)} detail errors: {errors[:5]}", flush=True)
        if hh_conflicts:
            print(f"[{wt.upper()}] MELODY CONFLICTS ({len(hh_conflicts)}): {hh_conflicts[:5]}", flush=True)

        audit = audit_weapon_data(wt, trees, extra_col, hh_songs_master if extra_col == "notes" else None)
        if extra_col == "notes":
            audit["melody_conflicts"] = len(hh_conflicts)
            payload = {"weapons": trees, "songs": hh_songs_master}
        else:
            payload = trees

        b64 = compress_b64(payload)
        audit["b64_kb"] = round(len(b64) / 1024, 1)
        audit["elapsed_s"] = round(time.time() - t0, 1)
        stats.append(audit)
        output[const_name] = b64
        print(f"[{wt.upper()}] AUDITED OK: {json.dumps(audit)}", flush=True)

    with open(args.out, "w", encoding="utf-8") as f:
        json.dump({"stats": stats, "blobs": output}, f)
    print(f"Saved compressed blobs to {args.out}", flush=True)


if __name__ == "__main__":
    main()
