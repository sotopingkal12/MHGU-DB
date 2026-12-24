#!/usr/bin/env python3
"""
MHGU Desk — Kiranico Decorations (Jewels) Scraper, Auditor & Gzip+Base64 Compressor.

Usage:
  python3 scripts/scrape_decorations.py --audit     # Scrape & cross-audit against Skills & Items in index.html
  python3 scripts/scrape_decorations.py --embed     # Scrape, audit, and embed RAW_DECOS_GZ_B64 into index.html
"""

import argparse
import base64
import gzip
import json
import re
import sys
import urllib.request
from html import unescape
from pathlib import Path

KIRANICO_DECOS_URL = "https://mhgu.kiranico.com/decorations"


def strip_tags(s: str) -> str:
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def scrape_kiranico_decorations() -> list:
    req = urllib.request.Request(
        KIRANICO_DECOS_URL,
        headers={"User-Agent": "MHGU-Desk-DecoAuditor/1.0 (+https://mhgu.kiranico.com/decorations)"},
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        page = resp.read().decode("utf-8", "ignore")

    tables = re.findall(r"<table[\s\S]*?</table>", page)
    target_table = None
    for tb in tables:
        if "Antidote Jwl 1" in tb:
            target_table = tb
            break
    if not target_table:
        raise RuntimeError("Could not locate MHGU decorations table on Kiranico")

    trs = re.findall(r"<tr[\s\S]*?</tr>", target_table)
    decos = []

    for tr in trs:
        tds = re.findall(r"<td[^>]*>([\s\S]*?)</td>", tr)
        if len(tds) < 5:
            continue

        # 0: Name & item hex
        m_name = re.search(r'<a[^>]*href="[^"]*/item/([0-9a-fA-F]+)"[^>]*>([\s\S]*?)</a>', tds[0])
        if not m_name:
            continue
        item_hex = m_name.group(1).strip()
        name = strip_tags(m_name.group(2))

        # 1: Slot count (count of ◯)
        slots_txt = strip_tags(tds[1])
        slots = slots_txt.count("◯")
        if slots not in (1, 2, 3):
            raise RuntimeError(f"Unexpected slot count {slots} for {name}: {slots_txt!r}")

        # 2: Positive skill
        m_pos = re.search(r'<a[^>]*href="[^"]*/skill/([^"]+)"[^>]*>([\s\S]*?)</a>\s*:\s*<span[^>]*>\s*([+-]?\d+)\s*</span>', tds[2])
        if not m_pos:
            raise RuntimeError(f"Missing positive skill for {name}: {tds[2]!r}")
        pos_skill = strip_tags(m_pos.group(2))
        pos_pts = int(m_pos.group(3))

        # 3: Negative skill (optional)
        neg_skill = ""
        neg_pts = 0
        m_neg = re.search(r'<a[^>]*href="[^"]*/skill/([^"]+)"[^>]*>([\s\S]*?)</a>\s*:\s*<span[^>]*>\s*([+-]?\d+)\s*</span>', tds[3])
        if m_neg:
            neg_skill = strip_tags(m_neg.group(2))
            neg_pts = int(m_neg.group(3))

        # 4: Recipes (<div> A: <a href="/item/...">Mat</a> x1 ... </div>)
        recipes = []
        divs = re.findall(r"<div[^>]*>([\s\S]*?)</div>", tds[4])
        if not divs:
            divs = [tds[4]]
        for dv in divs:
            dv_clean = dv.strip()
            if not dv_clean:
                continue
            m_lbl = re.match(r"^\s*([A-Z])\s*:", strip_tags(dv_clean))
            r_lbl = m_lbl.group(1) if m_lbl else "A"
            mats = []
            for m_mat in re.finditer(
                r'<a[^>]*href="[^"]*/item/[0-9a-fA-F]+"[^>]*>([\s\S]*?)</a>\s*x\s*(\d+)',
                dv_clean,
            ):
                m_nm = strip_tags(m_mat.group(1))
                m_qty = int(m_mat.group(2))
                mats.append([m_nm, m_qty])
            if mats:
                recipes.append([r_lbl, mats])

        # Sort recipes so A comes before B consistently
        recipes.sort(key=lambda r: r[0])

        # Compact packed record:
        # [hex, name, slots, posSkill, posPts, negSkill, negPts, recipes]
        decos.append([
            item_hex,
            name,
            slots,
            pos_skill,
            pos_pts,
            neg_skill,
            neg_pts,
            recipes,
        ])

    return decos


def audit_decorations(decos: list, index_html_path: Path) -> dict:
    html = index_html_path.read_text(encoding="utf-8")

    # Cross-check against RAW_SKILLS_GZ_B64
    m_sk = re.search(r'const\s+RAW_SKILLS_GZ_B64\s*=\s*"([A-Za-z0-9+/=]+)"', html)
    if not m_sk:
        raise RuntimeError("RAW_SKILLS_GZ_B64 not found in index.html")
    skills_raw = json.loads(gzip.decompress(base64.b64decode(m_sk.group(1))).decode("utf-8"))
    skill_set = {s["n"].lower(): s["n"] for s in skills_raw}

    # Cross-check against RAW_ITEMS_GZ_B64
    m_it = re.search(r'const\s+RAW_ITEMS_GZ_B64\s*=\s*"([A-Za-z0-9+/=]+)"', html)
    if not m_it:
        raise RuntimeError("RAW_ITEMS_GZ_B64 not found in index.html")
    items_raw = json.loads(gzip.decompress(base64.b64decode(m_it.group(1))).decode("utf-8"))
    item_set = {it[1].lower() for it in items_raw}

    missing_skills = set()
    missing_mats = set()
    empty_recipes = []
    invalid_slots = []
    invalid_pts = []
    slot_counts = {1: 0, 2: 0, 3: 0}
    seen_hex = set()
    seen_names = set()
    dup_hex = []
    dup_names = []

    for d in decos:
        hx, nm, sl, psk, ppts, nsk, npts, recs = d
        if hx in seen_hex:
            dup_hex.append(hx)
        seen_hex.add(hx)
        if nm.lower() in seen_names:
            dup_names.append(nm)
        seen_names.add(nm.lower())

        if sl not in (1, 2, 3):
            invalid_slots.append((nm, sl))
        else:
            slot_counts[sl] += 1

        if ppts <= 0:
            invalid_pts.append((nm, "pos", ppts))
        if nsk and npts >= 0:
            invalid_pts.append((nm, "neg", npts))

        if psk.lower() not in skill_set:
            missing_skills.add(psk)
        if nsk and nsk.lower() not in skill_set:
            missing_skills.add(nsk)

        if not recs:
            empty_recipes.append(nm)
        else:
            for _, mats in recs:
                for m_nm, m_qty in mats:
                    if m_nm.lower() not in item_set:
                        missing_mats.add(m_nm)
                    if m_qty <= 0:
                        invalid_pts.append((nm, "mat_qty", m_qty))

    unique_pos_skills = len({d[3].lower() for d in decos})
    with_neg = sum(1 for d in decos if d[5])
    multi_recipe = sum(1 for d in decos if len(d[7]) > 1)

    return {
        "total_decorations": len(decos),
        "slot_distribution": slot_counts,
        "unique_positive_skills": unique_pos_skills,
        "with_negative_skill": with_neg,
        "multi_recipe_count": multi_recipe,
        "missing_skills": sorted(missing_skills),
        "missing_materials_in_items_db": sorted(missing_mats),
        "empty_recipes": empty_recipes,
        "invalid_slots": invalid_slots,
        "invalid_pts": invalid_pts,
        "dup_hex": dup_hex,
        "dup_names": dup_names,
    }


def compress_decorations(decos: list) -> str:
    raw = json.dumps(decos, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return base64.b64encode(gzip.compress(raw, compresslevel=9)).decode("ascii")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audit", action="store_true", help="Print audit summary and exit")
    ap.add_argument("--embed", action="store_true", help="Embed RAW_DECOS_GZ_B64 into index.html")
    args = ap.parse_args()

    root = Path(__file__).resolve().parent.parent
    index_path = root / "index.html"

    decos = scrape_kiranico_decorations()
    report = audit_decorations(decos, index_path)
    b64 = compress_decorations(decos)
    report["gz_b64_bytes"] = len(b64)

    print(json.dumps(report, indent=2, ensure_ascii=False))

    hard_errors = (
        report["missing_skills"]
        or report["empty_recipes"]
        or report["invalid_slots"]
        or report["invalid_pts"]
        or report["dup_hex"]
        or report["dup_names"]
    )
    if hard_errors:
        print("AUDIT FAILED!", file=sys.stderr)
        sys.exit(1)

    if args.embed:
        html = index_path.read_text(encoding="utf-8")
        line = f'    const RAW_DECOS_GZ_B64 = "{b64}";'
        if re.search(r'^\s*const\s+RAW_DECOS_GZ_B64\s*=\s*"[^"]*";', html, flags=re.M):
            html_new = re.sub(
                r'^\s*const\s+RAW_DECOS_GZ_B64\s*=\s*"[^"]*";',
                line,
                html,
                count=1,
                flags=re.M,
            )
        else:
            anchor = r'(^\s*const\s+RAW_SKILLS_GZ_B64\s*=\s*"[^"]*";)'
            if not re.search(anchor, html, flags=re.M):
                raise RuntimeError("RAW_SKILLS_GZ_B64 anchor not found in index.html")
            html_new = re.sub(anchor, r"\1\n" + line, html, count=1, flags=re.M)
        index_path.write_text(html_new, encoding="utf-8")
        print(f"Embedded RAW_DECOS_GZ_B64 ({len(b64)} bytes) into {index_path.name}")


if __name__ == "__main__":
    main()
