#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""平台数据构建：CSV -> site/data/data.js

数据链：
  museums_clean.csv + history_visitors.csv + fiscal_appropriation.csv + sources.csv
      -> tools/gen_data.py -> site/data/data.js  (window.__MUSEUM_DATA__)

口径：
  - 11 馆 × 2019—2025 × 2 指标完整面板
  - 数据性质：实测 / 原有推算 / AI估算
  - 2025 年河南、甘肃、内蒙古财政含一次性资金；6 家可比馆为 2022—2025 财政趋势口径
  - 默认分析年 2025；页面可按年份与数据性质筛选

用法：
  python tools/gen_data.py
"""
from __future__ import annotations

import csv
import json
from datetime import date
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DATA_DIR = BASE / "site" / "data"
OUT_FILE = DATA_DIR / "data.js"

SIG_PP = 3.0          # |偏离| ≥ 3pp 视为显著偏离
FLAT_PP = 0.5         # |偏离| ≤ 0.5pp 视为基本持平
FLAT_WAN = 10.0       # 模拟增减 |Δ| < 10 万元视为基本持平
YEARS = list(range(2019, 2026))
DEFAULT_YEAR = 2025
COMPARABLE6 = ["shaanxi", "shanxi", "shandong", "sichuan", "ningxia", "kongzi"]
COMPARABLE6_CLEAN_YEARS = [2022, 2023, 2024, 2025]


def read_csv(name: str) -> list[dict]:
    with (DATA_DIR / name).open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def num(value, digits: int = 4) -> float:
    return round(float(value), digits)


def main() -> None:
    raw_museums = read_csv("museums_clean.csv")
    raw_history = read_csv("history_visitors.csv")
    raw_fiscal = read_csv("fiscal_appropriation.csv")
    raw_sources = read_csv("sources.csv")
    raw_alliance_visitors = read_csv("alliance_visitors_2024.csv")
    raw_alliance_funding = read_csv("alliance_funding_2024.csv")

    if len(raw_museums) != 11:
        raise SystemExit(f"museums_clean.csv 应有 11 行，实际 {len(raw_museums)} 行")

    museums: list[dict] = []
    for r in raw_museums:
        museums.append(
            {
                "id": r["id"],
                "province": r["province"],
                "museum": r["museum"],
                "shortName": r["short_name"],
                "regionKey": r["region_key"],
                "region": r["region"],
                "categoryKey": r["category_key"],
                "categoryLabel": r["category_label"],
                "comparable6": r["comparable6"] == "1",
                "note": r["note"],
                "fiscalSourceLinks": [
                    x.strip()
                    for x in r["fiscal_source_links"].split("|")
                    if x.strip().startswith("http") and " " not in x.strip()
                ],
                "sourceId": "S06",
                "fiscalSourceId": "S06",
            }
        )

    by_id = {m["id"]: m for m in museums}

    # ---- 观众量历史 ----
    history_map: dict[str, list[dict]] = {m["id"]: [] for m in museums}
    for r in raw_history:
        mid = r["id"]
        if mid not in history_map:
            raise SystemExit(f"history_visitors.csv 存在未知馆代码: {mid}")
        year = int(r["year"])
        nature = r["data_nature"]
        history_map[mid].append(
            {
                "year": year,
                "visitors": num(r["visitors_wan"], 4),
                "dataNature": nature,
                "quality": nature,
                "method": r["method"],
                "confidence": r["confidence"],
                "interval": r["interval"],
                "segment": "基准年" if year == DEFAULT_YEAR else "历史参考",
                "sourceId": r["source_id"],
                "note": r["note"],
            }
        )
    for m in museums:
        hist = sorted(history_map[m["id"]], key=lambda h: h["year"])
        if [h["year"] for h in hist] != YEARS:
            raise SystemExit(f"{m['id']} 观众量年份不完整: {[h['year'] for h in hist]}")
        m["history"] = hist

    # ---- 财政拨款历史 ----
    fiscal_map: dict[str, list[dict]] = {m["id"]: [] for m in museums}
    for r in raw_fiscal:
        mid = r["id"]
        if mid not in fiscal_map:
            raise SystemExit(f"fiscal_appropriation.csv 存在未知馆代码: {mid}")
        year = int(r["year"])
        nature = r["data_nature"]
        fiscal_map[mid].append(
            {
                "year": year,
                "valueWan": num(r["value_wan"], 4),
                "dataNature": nature,
                "quality": nature,
                "method": r["method"],
                "confidence": r["confidence"],
                "interval": r["interval"],
                "oneTime": r["one_time"] == "1",
                "sourceId": r["source_id"],
                "note": r["note"],
            }
        )
    for m in museums:
        fh = sorted(fiscal_map[m["id"]], key=lambda h: h["year"])
        if [h["year"] for h in fh] != YEARS:
            raise SystemExit(f"{m['id']} 财政拨款年份不完整: {[h['year'] for h in fh]}")
        m["fiscalHistory"] = fh

    # ---- 年度汇总与数据性质统计 ----
    year_totals: dict[str, dict] = {}
    history_totals: dict[str, float] = {}
    fiscal_totals: dict[str, float] = {}
    comparable6_fiscal: dict[str, float] = {}
    comparable6_visitors: dict[str, float] = {}
    data_nature_counts = {"实测": 0, "原有推算": 0, "AI估算": 0}
    data_nature_by_indicator = {
        "visitors": {"实测": 0, "原有推算": 0, "AI估算": 0},
        "fiscal": {"实测": 0, "原有推算": 0, "AI估算": 0},
    }

    for year in YEARS:
        hist_vals = []
        fiscal_vals = []
        for m in museums:
            h = next(x for x in m["history"] if x["year"] == year)
            f = next(x for x in m["fiscalHistory"] if x["year"] == year)
            hist_vals.append((m, h))
            fiscal_vals.append((m, f))
            data_nature_counts[h["dataNature"]] += 1
            data_nature_counts[f["dataNature"]] += 1
            data_nature_by_indicator["visitors"][h["dataNature"]] += 1
            data_nature_by_indicator["fiscal"][f["dataNature"]] += 1
        visitors_total = sum(h["visitors"] for _, h in hist_vals)
        fiscal_total = sum(f["valueWan"] for _, f in fiscal_vals)
        history_totals[str(year)] = round(visitors_total, 2)
        fiscal_totals[str(year)] = round(fiscal_total, 2)

        fiscal_ai_ids = [m["id"] for m, f in fiscal_vals if f["dataNature"] == "AI估算"]
        visitor_ai_ids = [m["id"] for m, h in hist_vals if h["dataNature"] == "AI估算"]
        fiscal_orig_ids = [m["id"] for m, f in fiscal_vals if f["dataNature"] == "原有推算"]
        visitor_orig_ids = [m["id"] for m, h in hist_vals if h["dataNature"] == "原有推算"]
        ai_ids = sorted(set(fiscal_ai_ids) | set(visitor_ai_ids))
        one_time_ids = [m["id"] for m, f in fiscal_vals if f["oneTime"]]

        comp = [(m, h, f) for m, h, f in
                [(m, next(x for x in m["history"] if x["year"] == year), next(x for x in m["fiscalHistory"] if x["year"] == year)) for m in museums]
                if m["comparable6"]]
        comp_f = sum(f["valueWan"] for _, _, f in comp)
        comp_v = sum(h["visitors"] for _, h, _ in comp)
        comp_ai = sum(1 for _, _, f in comp if f["dataNature"] == "AI估算")
        comp_one = sum(1 for _, _, f in comp if f["oneTime"])
        comparable6_fiscal[str(year)] = round(comp_f, 2)
        comparable6_visitors[str(year)] = round(comp_v, 2)

        year_totals[str(year)] = {
            "visitorsWan": round(visitors_total, 2),
            "fiscalWan": round(fiscal_total, 2),
            "fiscalAICount": len(fiscal_ai_ids),
            "visitorAICount": len(visitor_ai_ids),
            "fiscalOriginalCount": len(fiscal_orig_ids),
            "visitorOriginalCount": len(visitor_orig_ids),
            "aiMuseumYears": len(ai_ids),
            "aiIds": ai_ids,
            "fiscalAIIds": fiscal_ai_ids,
            "visitorAIIds": visitor_ai_ids,
            "oneTimeFiscalCount": len(one_time_ids),
            "oneTimeIds": one_time_ids,
            "comparable6FiscalWan": round(comp_f, 2),
            "comparable6VisitorsWan": round(comp_v, 2),
            "comparable6FiscalAICount": comp_ai,
            "comparable6OneTimeCount": comp_one,
            "comparable6Clean": comp_ai == 0 and comp_one == 0,
        }

    comparable6_yoy: dict[str, float | None] = {}
    prev = None
    for year in YEARS:
        val = comparable6_fiscal[str(year)]
        comparable6_yoy[str(year)] = round((val / prev - 1) * 100.0, 4) if prev else None
        prev = val

    # ---- 默认年（2025）便利字段与派生指标 ----
    for m in museums:
        h = next(x for x in m["history"] if x["year"] == DEFAULT_YEAR)
        f = next(x for x in m["fiscalHistory"] if x["year"] == DEFAULT_YEAR)
        m["visitors"] = h["visitors"]
        m["visitorNature"] = h["dataNature"]
        m["visitorQuality"] = h["dataNature"]
        m["visitorMeta"] = h
        m["visitorSource"] = "S06"
        m["visitorNote"] = h["note"]
        m["fiscalWan"] = f["valueWan"]
        m["fiscalNature"] = f["dataNature"]
        m["fiscalQuality"] = f["dataNature"]
        m["fiscalMeta"] = f
        m["fiscalNote"] = f["note"]
        m["oneTime"] = f["oneTime"]
        m["hasAI"] = h["dataNature"] == "AI估算" or f["dataNature"] == "AI估算"
        m["hasOriginal"] = h["dataNature"] == "原有推算" or f["dataNature"] == "原有推算"

    default_museums = [m for m in museums if m["visitors"] > 0 and m["fiscalWan"] > 0]
    total_visitors = sum(m["visitors"] for m in default_museums)
    total_fiscal = sum(m["fiscalWan"] for m in default_museums)
    n = len(default_museums)
    share_each = 100.0 / n if n else 0.0

    for m in museums:
        m["visitorShareAll"] = round(m["visitors"] / total_visitors * 100.0, 6) if total_visitors else None
        m["unitFiscal"] = round(m["fiscalWan"] / m["visitors"], 6) if m["visitors"] else None
        m["visitorShare"] = m["visitorShareAll"]
        m["fiscalShare"] = round(m["fiscalWan"] / total_fiscal * 100.0, 6) if total_fiscal else None
        m["deviationPp"] = (
            round(m["visitorShare"] - m["fiscalShare"], 6)
            if m["visitorShare"] is not None and m["fiscalShare"] is not None
            else None
        )
        m["rankUnit"] = None
        m["rankVisitors"] = None
        m["rankVisitorsAll"] = None

    for key, out in (("unitFiscal", "rankUnit"), ("visitors", "rankVisitors")):
        ordered = sorted(default_museums, key=lambda x: (-x[key], x["id"]))
        for i, m in enumerate(ordered, start=1):
            m[out] = i
    for i, m in enumerate(sorted(default_museums, key=lambda x: (-x["visitors"], x["id"])), start=1):
        m["rankVisitorsAll"] = i

    mean_unit = total_fiscal / total_visitors if total_visitors else 0.0
    max_unit_m = max(default_museums, key=lambda x: x["unitFiscal"])
    min_unit_m = min(default_museums, key=lambda x: x["unitFiscal"])

    positive = [m for m in default_museums if m["deviationPp"] > FLAT_PP]
    negative = [m for m in default_museums if m["deviationPp"] < -FLAT_PP]
    flat = [m for m in default_museums if abs(m["deviationPp"]) <= FLAT_PP + 1e-9]
    significant = [m for m in default_museums if abs(m["deviationPp"]) >= SIG_PP - 1e-9]
    abs_dev = sum(abs(m["deviationPp"]) for m in default_museums)

    equal_abs_dev = sum(abs(m["visitorShare"] - share_each) for m in default_museums)
    equal_ratio = (
        max(m["visitors"] for m in default_museums) / min(m["visitors"] for m in default_museums)
        if default_museums
        else 1.0
    )

    # ---- 默认年 w=1 重分配关键值 ----
    def simulated_fiscal(m: dict, w: float) -> float:
        return m["fiscalWan"] * (1.0 - w) + total_fiscal * w * (m["visitors"] / total_visitors)

    w1 = {}
    for m in default_museums:
        new_val = simulated_fiscal(m, 1.0)
        delta = new_val - m["fiscalWan"]
        w1[m["id"]] = {
            "newFiscalWan": round(new_val, 4),
            "deltaWan": round(delta, 4),
            "deltaPct": round(delta / m["fiscalWan"] * 100.0, 4),
        }
    top_gain = max(default_museums, key=lambda x: w1[x["id"]]["deltaWan"])
    top_loss = min(default_museums, key=lambda x: w1[x["id"]]["deltaWan"])

    ai_cells = data_nature_counts["AI估算"]
    original_cells = data_nature_counts["原有推算"]

    meta = {
        "title": "黄河九省重点博物馆 2019—2025 客流与财政拨款分析平台",
        "version": "v2.0（2019—2025 AI补全版）",
        "generatedAt": date.today().isoformat(),
        "defaultYear": DEFAULT_YEAR,
        "year": DEFAULT_YEAR,
        "years": YEARS,
        "comparable6": COMPARABLE6,
        "comparable6CleanYears": COMPARABLE6_CLEAN_YEARS,
        "n": n,
        "nFiscal": n,
        "totalVisitorsWan": round(total_visitors, 2),
        "totalVisitorsAllWan": round(total_visitors, 2),
        "totalFiscalWan": round(total_fiscal, 2),
        "meanUnitFiscal": round(mean_unit, 6),
        "maxUnitFiscal": round(max_unit_m["unitFiscal"], 6),
        "minUnitFiscal": round(min_unit_m["unitFiscal"], 6),
        "maxUnitMuseum": max_unit_m["id"],
        "minUnitMuseum": min_unit_m["id"],
        "unitRatio": round(max_unit_m["unitFiscal"] / min_unit_m["unitFiscal"], 4),
        "shareEachPct": round(share_each, 6),
        "absDeviationSumPp": round(abs_dev, 4),
        "positiveCount": len(positive),
        "negativeCount": len(negative),
        "flatCount": len(flat),
        "significantCount": len(significant),
        "significantThresholdPp": SIG_PP,
        "flatThresholdPp": FLAT_PP,
        "flatThresholdWan": FLAT_WAN,
        "equalAllocAbsDeviationSumPp": round(equal_abs_dev, 4),
        "equalAllocUnitRatio": round(equal_ratio, 4),
        "fiscalCoveragePct": 100.0,
        "missingFiscalIds": [],
        "dataNatureCounts": data_nature_counts,
        "dataNatureByIndicator": data_nature_by_indicator,
        "aiCells": ai_cells,
        "originalCells": original_cells,
        "totalCells": len(raw_history) + len(raw_fiscal),
        "oneTime2025": year_totals["2025"]["oneTimeIds"],
        "yearTotals": year_totals,
        "historyTotals": history_totals,
        "fiscalTotals": fiscal_totals,
        "comparable6Fiscal": comparable6_fiscal,
        "comparable6Visitors": comparable6_visitors,
        "comparable6FiscalYoy": comparable6_yoy,
        "w1": w1,
        "w1TopGain": top_gain["id"],
        "w1TopLoss": top_loss["id"],
        "notes": {
            "range": "11 家馆（9 家九省省级馆 + 秦陵、孔子 2 家扩展重点馆）；2019—2025 共 154 格完整面板",
            "nature": "实测 / 原有推算 / AI估算；AI估算 31 格、原有推算 6 格、实测 117 格",
            "fiscal": "财政指标 = 一般公共预算财政拨款收入（决算数，万元）；AI估算/原有推算必须标注，不得用于精确同比、考核或决算引用",
            "oneTime": "2025 年河南、甘肃、内蒙古财政含一次性资金（†）；不能代表正常年度财力，不宜与正常年份直接比较",
            "comparable6": "6 家可比馆 = 陕历博、山西、山东、四川、宁夏、孔子；2022—2025 年财政无 AI、无一次性，是本表唯一可作趋势读数的口径",
            "threshold": "显著偏离 |偏离| ≥ 3pp；基本持平 |偏离| ≤ 0.5pp；模拟增减 |Δ| < 10 万元记为基本持平（经验阈值）",
            "visitors": "2025 年山西、四川、孔子客流为 AI 估算；2024 年宁夏客运量采用 120 万原有推算（替代上一版 125 万存疑值）",
        },
    }

    sources = [
        {
            "id": s["id"],
            "title": s["title"],
            "type": s["type"],
            "location": s["location"],
            "accessed": s["accessed"],
            "usage": s["usage"],
            "note": s["note"],
        }
        for s in raw_sources
    ]

    out = {
        "meta": meta,
        "museums": museums,
        "sources": sources,
        "alliance": {
            "visitors": raw_alliance_visitors,
            "funding": raw_alliance_funding,
        },
    }
    js = "window.__MUSEUM_DATA__ = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n"
    OUT_FILE.write_text(js, encoding="utf-8")
    print(f"wrote {OUT_FILE}")
    print(
        f"museums={len(museums)} years={YEARS[0]}—{YEARS[-1]} "
        f"2025 visitors={meta['totalVisitorsWan']} fiscal={meta['totalFiscalWan']} "
        f"meanUnit={meta['meanUnitFiscal']:.4f} unitRatio={meta['unitRatio']} "
        f"ai={meta['aiCells']} original={meta['originalCells']} cells={meta['totalCells']}"
    )
    print(f"comparable6Fiscal={meta['comparable6Fiscal']}")
    print(f"w1 top gain={top_gain['id']} top loss={top_loss['id']}")
    print(f"yearTotals 2025={meta['yearTotals']['2025']}")


if __name__ == "__main__":
    main()
