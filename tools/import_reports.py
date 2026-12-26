#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把用户提供的 2026-12 报表转换为平台数据表。

输入（raw/）：
  - 黄河流域9省博物馆_2019-2025面板_AI补全版_长表.csv   154 行长表
  - museum_metadata.csv                                  11 馆元数据（平台整理）
输出（site/data/）：
  - museums_clean.csv         11 馆元数据 + 可比口径标记
  - history_visitors.csv      11 馆 × 2019—2025 观众量
  - fiscal_appropriation.csv  11 馆 × 2019—2025 财政拨款
  - sources.csv               S01—S07 来源表

数据性质：
  实测 / 原有推算 / AI估算；2025 年河南、甘肃、内蒙古财政含一次性资金（one_time=1）。

用法：
  python tools/import_reports.py
"""
from __future__ import annotations

import csv
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
RAW = BASE / "raw"
DATA = BASE / "site" / "data"
DATA.mkdir(parents=True, exist_ok=True)

PANEL_CSV = RAW / "黄河流域9省博物馆_2019-2025面板_AI补全版_长表.csv"
META_CSV = RAW / "museum_metadata.csv"

NAME_TO_ID = {
    "河南博物院": "henan",
    "陕西历史博物馆": "shaanxi",
    "山东博物馆": "shandong",
    "甘肃省博物馆": "gansu",
    "山西博物院": "shanxi",
    "内蒙古博物院": "neimenggu",
    "四川博物院": "sichuan",
    "青海省博物馆": "qinghai",
    "宁夏回族自治区博物馆": "ningxia",
    "秦始皇帝陵博物院": "qinling",
    "孔子博物馆": "kongzi",
}

# 2025 年含一次性资金（北院区项目、扩建工程、新馆搬迁/布展）
ONE_TIME = {("henan", 2025), ("gansu", 2025), ("neimenggu", 2025)}
YEARS = list(range(2019, 2026))


def read_csv(path: Path) -> list[dict]:
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def write_csv(name: str, header: list[str], rows: list[dict]) -> None:
    path = DATA / name
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=header)
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {path.relative_to(BASE)} ({len(rows)} rows)")


def main() -> None:
    meta_rows = read_csv(META_CSV)
    panel_rows = read_csv(PANEL_CSV)
    by_id = {r["id"]: r for r in meta_rows}
    if len(meta_rows) != 11:
        raise SystemExit(f"museum_metadata.csv 应有 11 行，实际 {len(meta_rows)}")
    if len(panel_rows) != 154:
        raise SystemExit(f"长表应有 154 行，实际 {len(panel_rows)}")

    history: list[dict] = []
    fiscal: list[dict] = []
    seen: set[tuple[str, int, str]] = set()

    for r in panel_rows:
        museum = r["博物馆"].strip()
        if museum not in NAME_TO_ID:
            raise SystemExit(f"未知博物馆：{museum}")
        mid = NAME_TO_ID[museum]
        year = int(r["年份"])
        indicator = r["指标"].strip()
        value_text = r["数值"].strip()
        value = float(value_text)
        nature = r["数据性质"].strip()
        method = r["估算方法/依据"].strip()
        confidence = r["置信度"].strip()
        interval = r["参考区间"].strip()
        note = r["备注"].strip()
        key = (mid, year, indicator)
        if key in seen:
            raise SystemExit(f"重复单元：{key}")
        seen.add(key)
        if indicator == "接待观众":
            history.append(
                {
                    "id": mid,
                    "year": str(year),
                    "visitors_wan": value_text,
                    "data_nature": nature,
                    "method": method,
                    "confidence": confidence,
                    "interval": interval,
                    "source_id": "S06",
                    "note": note,
                }
            )
        elif indicator == "一般公共预算财政拨款收入":
            fiscal.append(
                {
                    "id": mid,
                    "year": str(year),
                    "value_wan": value_text,
                    "data_nature": nature,
                    "method": method,
                    "confidence": confidence,
                    "interval": interval,
                    "one_time": "1" if (mid, year) in ONE_TIME else "0",
                    "source_id": "S06",
                    "note": note,
                }
            )
        else:
            raise SystemExit(f"未知指标：{indicator}")

    # 校验 11 馆 × 7 年 × 2 指标
    expected = {(mid, year) for mid in by_id for year in YEARS}
    if {(r["id"], int(r["year"])) for r in history} != expected:
        raise SystemExit("观众量序列不完整")
    if {(r["id"], int(r["year"])) for r in fiscal} != expected:
        raise SystemExit("财政拨款序列不完整")

    history.sort(key=lambda r: (r["id"], int(r["year"])))
    fiscal.sort(key=lambda r: (r["id"], int(r["year"])))

    write_csv(
        "museums_clean.csv",
        [
            "id", "province", "museum", "short_name", "region_key", "region",
            "category_key", "category_label", "comparable6", "note",
            "fiscal_source_links", "source_id",
        ],
        meta_rows,
    )
    write_csv(
        "history_visitors.csv",
        [
            "id", "year", "visitors_wan", "data_nature", "method",
            "confidence", "interval", "source_id", "note",
        ],
        history,
    )
    write_csv(
        "fiscal_appropriation.csv",
        [
            "id", "year", "value_wan", "data_nature", "method",
            "confidence", "interval", "one_time", "source_id", "note",
        ],
        fiscal,
    )

    sources = [
        {
            "id": "S01",
            "title": "黄河流域9省博物馆_2019-2024客流量序列.csv / 完整序列.md",
            "type": "CSV + Markdown",
            "location": "raw/（历史版本，2026-12-23）",
            "accessed": "2026-12-23",
            "usage": "2019—2024 年观众量历史底稿；已并入 S06 的 2019—2025 面板",
            "note": "历史版本；2024 年宁夏为 125 万存疑值，本版 S06 采用 120 万原有推算",
        },
        {
            "id": "S02",
            "title": "黄河流域9省博物馆_2019-2024财政拨款序列.csv / .md",
            "type": "CSV + Markdown",
            "location": "raw/（历史版本，2026-12-23）",
            "accessed": "2026-12-23",
            "usage": "2019—2024 年财政拨款历史底稿；已并入 S06 的 2019—2025 面板",
            "note": "历史版本；原缺失年份在 S06 中以 AI 估算补齐",
        },
        {
            "id": "S03",
            "title": "黄河流域博物馆联盟成员馆_游客量与政府资助数据汇总.md",
            "type": "Markdown",
            "location": "raw/（用户提供，2026-12-16 提取）",
            "accessed": "2026-12-16",
            "usage": "2024 年联盟成员馆游客量与政府资助补充核对；平台仅作补充资料展示",
            "note": "预算数、决算数、专项补助口径不同，未与 S06 主指标混算",
        },
        {
            "id": "S04",
            "title": "45家博物馆数据.xlsx（实验三清洗口径）",
            "type": "Excel 工作簿",
            "location": "raw/45家博物馆数据.xlsx",
            "accessed": "2026-12-16",
            "usage": "2019—2023 年单馆观众量底稿",
            "note": "9 家省级馆 2019—2023 年数值与 S06 序列一致；秦陵、孔子 2 馆同表提供",
        },
        {
            "id": "S05",
            "title": "各馆官网 / 事业单位年度报告 / 部门预决算 / 文物局与政府网站",
            "type": "网页公开",
            "location": "逐馆链接见 museums_clean.csv 的 fiscal_source_links 列",
            "accessed": "2026-12",
            "usage": "2019—2025 年观众量与财政拨款的原始出处",
            "note": "预算数、决算数、专项补助不可混用；平台主指标统一为一般公共预算财政拨款收入（决算数）",
        },
        {
            "id": "S06",
            "title": "黄河流域9省博物馆_2019-2025面板_AI补全版_长表.csv",
            "type": "CSV（154 行长表）",
            "location": "raw/（用户提供，2026-12-26）",
            "accessed": "2026-12-26",
            "usage": "11 馆 × 2019—2025 × 2 指标完整面板；平台主数据源",
            "note": "154 格：实测 117、原有推算 6、AI 估算 31；AI 估算必须标注，不得用于精确同比/考核/决算",
        },
        {
            "id": "S07",
            "title": "黄河流域9省博物馆_2019-2025数据总览_AI补全版.md",
            "type": "Markdown",
            "location": "raw/（用户提供，2026-12-26）",
            "accessed": "2026-12-26",
            "usage": "估算方法、置信度、参考区间、一次性资金标记与使用红线",
            "note": "以 AI 估算补全面板；2025 年河南、甘肃、内蒙古财政含一次性资金（†）；6 家可比馆为趋势口径",
        },
    ]
    write_csv(
        "sources.csv",
        ["id", "title", "type", "location", "accessed", "usage", "note"],
        sources,
    )

    print("museums:", len(meta_rows), "history:", len(history), "fiscal:", len(fiscal))
    print("2025 fiscal:", sum(float(r["value_wan"]) for r in fiscal if r["year"] == "2025"))
    print("2025 visitors:", sum(float(r["visitors_wan"]) for r in history if r["year"] == "2025"))


if __name__ == "__main__":
    main()
