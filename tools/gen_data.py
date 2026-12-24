#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""实验四平台数据构建：CSV -> site/data/data.js

数据链：
  museums_clean.csv + history_visitors.csv + sources.csv
      -> tools/gen_data.py -> site/data/data.js  (window.__MUSEUM_DATA__)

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


def read_csv(name: str) -> list[dict]:
    with (DATA_DIR / name).open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def num(value, digits: int = 4) -> float:
    return round(float(value), digits)


def main() -> None:
    raw_museums = read_csv("museums_clean.csv")
    raw_history = read_csv("history_visitors.csv")
    raw_sources = read_csv("sources.csv")

    if len(raw_museums) != 9:
        raise SystemExit(f"museums_clean.csv 应有 9 行，实际 {len(raw_museums)} 行")

    museums: list[dict] = []
    for r in raw_museums:
        visitors = num(r["visitors_2024_wan"], 1)
        subsidy = num(r["subsidy_wan"], 1)
        central = num(r["central_wan"], 1)
        local = num(r["local_wan"], 1)
        museums.append(
            {
                "id": r["id"],
                "province": r["province"],
                "museum": r["museum"],
                "shortName": r["short_name"],
                "regionKey": r["region_key"],
                "region": r["region"],
                "tierKey": r["tier_key"],
                "tierLabel": r["tier_label"],
                "centralWan": central,
                "localWan": local,
                "subsidyWan": subsidy,
                "visitors": visitors,
                "unitSubsidyPoster": num(r["unit_subsidy_poster"], 2),
                "sourceId": r["source_id"],
                "note": r["note"],
            }
        )

    # ---- history ----
    history_map: dict[str, list[dict]] = {m["id"]: [] for m in museums}
    for r in raw_history:
        mid = r["id"]
        if mid not in history_map:
            raise SystemExit(f"history_visitors.csv 存在未知馆代码: {mid}")
        history_map[mid].append(
            {
                "year": int(r["year"]),
                "visitors": num(r["visitors_wan"], 2),
                "segment": r["segment"],
                "sourceId": r["source_id"],
                "note": r["note"],
            }
        )
    for m in museums:
        hist = sorted(history_map[m["id"]], key=lambda h: h["year"])
        if [h["year"] for h in hist] != list(range(2019, 2025)):
            raise SystemExit(f"{m['id']} 历史观众量年份不完整: {[h['year'] for h in hist]}")
        if abs(hist[-1]["visitors"] - m["visitors"]) > 1e-9:
            raise SystemExit(f"{m['id']} 2024 历史值与 museums_clean.csv 不一致")
        m["history"] = hist

    # ---- 全量 9 馆派生指标 ----
    n = len(museums)
    total_visitors = sum(m["visitors"] for m in museums)
    total_subsidy = sum(m["subsidyWan"] for m in museums)
    central_total = sum(m["centralWan"] for m in museums)
    local_total = sum(m["localWan"] for m in museums)
    share_each = 100.0 / n

    for m in museums:
        m["unitSubsidy"] = round(m["subsidyWan"] / m["visitors"], 6)
        m["visitorShare"] = round(m["visitors"] / total_visitors * 100.0, 6)
        m["subsidyShare"] = round(m["subsidyWan"] / total_subsidy * 100.0, 6)
        m["deviationPp"] = round(m["visitorShare"] - m["subsidyShare"], 6)
        m["centralUnitCost"] = round(m["centralWan"] / m["visitors"], 6)
        m["localUnitCost"] = round(m["localWan"] / m["visitors"], 6)

    # 排名（全量口径，数值越大排名越靠前）
    for key, out in (("unitSubsidy", "rankUnit"), ("visitors", "rankVisitors")):
        ordered = sorted(museums, key=lambda m: (-m[key], m["id"]))
        for i, m in enumerate(ordered, start=1):
            m[out] = i

    by_id = {m["id"]: m for m in museums}
    mean_unit = total_subsidy / total_visitors
    max_unit_m = max(museums, key=lambda m: m["unitSubsidy"])
    min_unit_m = min(museums, key=lambda m: m["unitSubsidy"])

    significant_threshold = round(share_each * 0.5, 6)  # 全量 5.5556pp，显示 5.5pp
    flat_threshold_pp = round(share_each * 0.02, 6)      # 全量 0.2222pp
    flat_threshold_wan = 10.0                            # 模拟增减 |Δ|<10 万记“基本持平”

    positive = [m for m in museums if m["deviationPp"] > flat_threshold_pp]
    negative = [m for m in museums if m["deviationPp"] < -flat_threshold_pp]
    flat = [m for m in museums if abs(m["deviationPp"]) <= flat_threshold_pp + 1e-9]
    significant = [m for m in museums if abs(m["deviationPp"]) >= significant_threshold - 1e-9]

    # 历史合计
    history_totals = {}
    for year in range(2019, 2025):
        history_totals[str(year)] = round(
            sum(next(h["visitors"] for h in m["history"] if h["year"] == year) for m in museums), 2
        )

    # w=1 重分配关键值（全量）
    def simulated_subsidy(m: dict, w: float) -> float:
        return 500.0 * (1.0 - w) + total_subsidy * w * (m["visitorShare"] / 100.0)

    w1 = {}
    for mid in ("shaanxi", "qinghai"):
        m = by_id[mid]
        delta = simulated_subsidy(m, 1.0) - m["subsidyWan"]
        w1[mid] = {
            "newSubsidyWan": round(simulated_subsidy(m, 1.0), 4),
            "deltaWan": round(delta, 4),
            "deltaPct": round(delta / m["subsidyWan"] * 100.0, 4),
        }

    meta = {
        "title": "黄河九省省级馆免费开放补助分析平台",
        "version": "v0.2（试用版，缺失资产重建）",
        "generatedAt": date.today().isoformat(),
        "year": 2024,
        "n": n,
        "totalSubsidyWan": round(total_subsidy, 2),
        "totalVisitorsWan": round(total_visitors, 2),
        "meanUnitSubsidy": round(mean_unit, 6),
        "maxUnitSubsidy": round(max_unit_m["unitSubsidy"], 6),
        "minUnitSubsidy": round(min_unit_m["unitSubsidy"], 6),
        "maxUnitMuseum": max_unit_m["id"],
        "minUnitMuseum": min_unit_m["id"],
        "unitRatio": round(max_unit_m["unitSubsidy"] / min_unit_m["unitSubsidy"], 4),
        "shareEachPct": round(share_each, 6),
        "absDeviationSumPp": round(sum(abs(m["deviationPp"]) for m in museums), 4),
        "positiveCount": len(positive),
        "negativeCount": len(negative),
        "flatCount": len(flat),
        "significantCount": len(significant),
        "significantThresholdPp": significant_threshold,
        "flatThresholdPp": flat_threshold_pp,
        "flatThresholdWan": flat_threshold_wan,
        "centralTotalWan": round(central_total, 2),
        "localTotalWan": round(local_total, 2),
        "centralSharePct": round(central_total / total_subsidy * 100.0, 4),
        "centralUnitCostMean": round(central_total / total_visitors, 6),
        "historyTotals": history_totals,
        "w1": w1,
        "notes": {
            "range": "仅黄河九省 9 家省级馆、2024 基准年",
            "history": "2019—2023 年观众量仅作趋势参考，不参与补助、份额与模拟计算",
            "classification": "显著偏离阈值 = 基准份额 × 50%（全量 5.55pp，页面显示 5.5pp）；基本持平阈值 = 基准份额 × 2%（全量 0.22pp）；模拟增减 |Δ| < 10 万元记为基本持平",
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

    out = {"meta": meta, "museums": museums, "sources": sources}
    js = "window.__MUSEUM_DATA__ = " + json.dumps(out, ensure_ascii=False, indent=1) + ";\n"
    OUT_FILE.write_text(js, encoding="utf-8")
    print(f"wrote {OUT_FILE}")
    print(
        f"museums={len(museums)} totalVisitors={meta['totalVisitorsWan']} "
        f"totalSubsidy={meta['totalSubsidyWan']} meanUnit={meta['meanUnitSubsidy']:.4f} "
        f"absDev={meta['absDeviationSumPp']} pos={meta['positiveCount']} "
        f"neg={meta['negativeCount']} flat={meta['flatCount']} sig={meta['significantCount']}"
    )
    print(f"historyTotals={meta['historyTotals']}")
    print(f"w1={meta['w1']}")


if __name__ == "__main__":
    main()
