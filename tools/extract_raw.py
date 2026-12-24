#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从实验三工作簿重建 raw/m45_clean.csv（45 馆 × 2019—2023，共 225 行）。

说明：这是实验三清洗件的技术副本，仅用于留档与 2019—2023 年历史观众量核对；
平台实际读取的是 site/data/history_visitors.csv。本脚本需要 openpyxl。

用法：
  python tools/extract_raw.py
"""
from __future__ import annotations

import csv
from pathlib import Path

import openpyxl

BASE = Path(__file__).resolve().parent.parent
RAW_DIR = BASE / "raw"
SRC = RAW_DIR / "45家博物馆数据.xlsx"
OUT = RAW_DIR / "m45_clean.csv"
YEARS = set(range(2019, 2024))


def main() -> None:
    if not SRC.exists():
        raise SystemExit(f"找不到原始工作簿: {SRC}")
    wb = openpyxl.load_workbook(SRC, data_only=True, read_only=True)
    ws = wb["Sheet1"]
    rows = list(ws.iter_rows(values_only=True))
    header = rows[0]
    if len(header) < 8:
        raise SystemExit("工作簿列结构不符合预期")

    out_rows = []
    current = None
    for r in rows[1:]:
        name = r[0] or current
        current = name
        if not name:
            continue
        year = r[1]
        if year not in YEARS:
            continue
        out_rows.append(
            {
                "museum": name,
                "year": int(year),
                "visitors_wan": r[2] if r[2] is not None else "",
                "all_collections": r[3] if r[3] is not None else "",
                "precious_relics": r[4] if r[4] is not None else "",
                "exhibitions": r[5] if r[5] is not None else "",
                "grade": r[6] if r[6] is not None else "",
                "free_open": r[7] if r[7] is not None else "",
                "note": r[8] if len(r) > 8 and r[8] is not None else "",
            }
        )

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=["museum", "year", "visitors_wan", "all_collections", "precious_relics", "exhibitions", "grade", "free_open", "note"],
        )
        writer.writeheader()
        writer.writerows(out_rows)

    museums = sorted({r["museum"] for r in out_rows})
    print(f"wrote {OUT}")
    print(f"rows={len(out_rows)} museums={len(museums)}")
    if len(out_rows) != 225:
        raise SystemExit(f"应为 225 行，实际 {len(out_rows)} 行")
    if len(museums) != 45:
        raise SystemExit(f"应为 45 馆，实际 {len(museums)} 馆")


if __name__ == "__main__":
    main()
