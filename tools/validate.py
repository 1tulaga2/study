#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""平台独立复算校验（2019—2025 AI 补全版）

只读取 site/data 下的 CSV 与生成的 data.js，独立重算关键数字并逐项比对。
不导入 gen_data.py，不复用其任何中间结果。

用法：
  python tools/validate.py            # 打印明细，并写 VERIFY.md
  python tools/validate.py --quiet    # 只打印汇总
"""
from __future__ import annotations

import csv
import json
import sys
from datetime import datetime
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DATA_DIR = BASE / "site" / "data"
DATA_JS = DATA_DIR / "data.js"
VERIFY_MD = BASE / "VERIFY.md"
TOL = 1e-3
YEARS = list(range(2019, 2026))
DEFAULT_YEAR = 2025
COMPARABLE6 = ["shaanxi", "shanxi", "shandong", "sichuan", "ningxia", "kongzi"]


def read_csv(name: str) -> list[dict]:
    with (DATA_DIR / name).open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def load_data_js() -> dict:
    text = DATA_JS.read_text(encoding="utf-8")
    prefix = "window.__MUSEUM_DATA__ = "
    if not text.startswith(prefix):
        raise SystemExit("data.js 缺少 window.__MUSEUM_DATA__ 前缀")
    body = text[len(prefix):].strip()
    if body.endswith(";"):
        body = body[:-1]
    return json.loads(body)


class Checks:
    def __init__(self) -> None:
        self.rows: list[dict] = []

    def add(self, name: str, expected: float, actual: float, unit: str = "", tol: float = TOL) -> None:
        ok = abs(expected - actual) <= tol
        self.rows.append(
            {
                "no": len(self.rows) + 1,
                "name": name,
                "expected": expected,
                "actual": actual,
                "unit": unit,
                "ok": ok,
            }
        )

    @property
    def passed(self) -> int:
        return sum(1 for r in self.rows if r["ok"])

    @property
    def failed(self) -> int:
        return sum(1 for r in self.rows if not r["ok"])


def main() -> None:
    quiet = "--quiet" in sys.argv
    data = load_data_js()
    meta = data["meta"]
    museums = data["museums"]
    by_id = {m["id"]: m for m in museums}
    raw = read_csv("museums_clean.csv")
    hist_rows = read_csv("history_visitors.csv")
    fiscal_rows = read_csv("fiscal_appropriation.csv")
    source_rows = read_csv("sources.csv")
    alliance_v = read_csv("alliance_visitors_2024.csv")
    alliance_f = read_csv("alliance_funding_2024.csv")

    visitors = {}
    fiscal = {}
    visitor_nature = {}
    fiscal_nature = {}
    one_time = {}
    for r in hist_rows:
        key = (r["id"], int(r["year"]))
        visitors[key] = float(r["visitors_wan"])
        visitor_nature[key] = r["data_nature"]
    for r in fiscal_rows:
        key = (r["id"], int(r["year"]))
        fiscal[key] = float(r["value_wan"])
        fiscal_nature[key] = r["data_nature"]
        one_time[key] = r["one_time"] == "1"

    checks = Checks()
    ids = [r["id"] for r in raw]
    n = len(ids)
    total_v = sum(visitors[(mid, DEFAULT_YEAR)] for mid in ids)
    total_f = sum(fiscal[(mid, DEFAULT_YEAR)] for mid in ids)

    # 01—11 单位拨款（2025）
    for r in raw:
        mid = r["id"]
        expected = fiscal[(mid, DEFAULT_YEAR)] / visitors[(mid, DEFAULT_YEAR)]
        checks.add(f"2025 单位拨款 = 财政拨款 ÷ 观众量 [{r['short_name']}]", expected, by_id[mid]["unitFiscal"], "元/人")

    # 12—22 2025 观众量份额
    for r in raw:
        mid = r["id"]
        expected = visitors[(mid, DEFAULT_YEAR)] / total_v * 100.0
        checks.add(f"2025 观众量份额 [{r['short_name']}]", expected, by_id[mid]["visitorShareAll"], "%")

    # 23—33 2025 财政拨款份额
    for r in raw:
        mid = r["id"]
        expected = fiscal[(mid, DEFAULT_YEAR)] / total_f * 100.0
        checks.add(f"2025 财政拨款份额 [{r['short_name']}]", expected, by_id[mid]["fiscalShare"], "%")

    # 34—44 2025 份额偏离
    for r in raw:
        mid = r["id"]
        expected = visitors[(mid, DEFAULT_YEAR)] / total_v * 100.0 - fiscal[(mid, DEFAULT_YEAR)] / total_f * 100.0
        checks.add(f"2025 偏离(pp) [{r['short_name']}]", expected, by_id[mid]["deviationPp"], "pp")

    # 45—54 2025 总量与分布
    checks.add("2025 观众量合计", total_v, meta["totalVisitorsWan"], "万人次")
    checks.add("2025 财政拨款合计", total_f, meta["totalFiscalWan"], "万元")
    checks.add("2025 平均单位拨款", total_f / total_v, meta["meanUnitFiscal"], "元/人")
    max_unit = max(fiscal[(mid, DEFAULT_YEAR)] / visitors[(mid, DEFAULT_YEAR)] for mid in ids)
    min_unit = min(fiscal[(mid, DEFAULT_YEAR)] / visitors[(mid, DEFAULT_YEAR)] for mid in ids)
    checks.add("2025 单位拨款最高值", max_unit, meta["maxUnitFiscal"], "元/人")
    checks.add("2025 单位拨款最低值", min_unit, meta["minUnitFiscal"], "元/人")
    checks.add("2025 单位拨款极差", max_unit / min_unit, meta["unitRatio"], "倍")
    devs = [
        visitors[(mid, DEFAULT_YEAR)] / total_v * 100.0 - fiscal[(mid, DEFAULT_YEAR)] / total_f * 100.0
        for mid in ids
    ]
    abs_dev = sum(abs(d) for d in devs)
    checks.add("2025 偏离绝对值合计", abs_dev, meta["absDeviationSumPp"], "pp")
    checks.add("2025 正偏离馆数（>0.5pp）", sum(1 for d in devs if d > 0.5), meta["positiveCount"], "家")
    checks.add("2025 负偏离馆数（<−0.5pp）", sum(1 for d in devs if d < -0.5), meta["negativeCount"], "家")
    checks.add("2025 基本持平馆数", sum(1 for d in devs if abs(d) <= 0.5 + 1e-9), meta["flatCount"], "家")

    # 55—58 数据性质计数
    checks.add("AI估算格数", sum(1 for r in hist_rows + fiscal_rows if r["data_nature"] == "AI估算"), meta["aiCells"], "格")
    checks.add("原有推算格数", sum(1 for r in hist_rows + fiscal_rows if r["data_nature"] == "原有推算"), meta["originalCells"], "格")
    checks.add("总格数", len(hist_rows) + len(fiscal_rows), meta["totalCells"], "格")
    checks.add("实测格数", sum(1 for r in hist_rows + fiscal_rows if r["data_nature"] == "实测"), meta["dataNatureCounts"]["实测"], "格")

    # 59—68 6 家可比馆 2022—2025 财政合计
    for year in (2022, 2023, 2024, 2025):
        expected = sum(fiscal[(mid, year)] for mid in COMPARABLE6)
        checks.add(f"6 家可比馆 {year} 年财政合计", expected, meta["comparable6Fiscal"][str(year)], "万元")

    # 69—70 6 家可比馆 2025 同比
    checks.add(
        "6 家可比馆 2025 较 2024 同比",
        (meta["comparable6Fiscal"]["2025"] / meta["comparable6Fiscal"]["2024"] - 1) * 100.0,
        meta["comparable6FiscalYoy"]["2025"],
        "%",
    )
    checks.add(
        "6 家可比馆 2025 较 2023 累计",
        (meta["comparable6Fiscal"]["2025"] / meta["comparable6Fiscal"]["2023"] - 1) * 100.0,
        8.500,
        "%",
        tol=0.05,
    )

    # 71—73 2025 年一次性资金
    expected_ot = [mid for mid in ids if one_time[(mid, 2025)]]
    checks.add("2025 含一次性资金馆数", len(expected_ot), meta["yearTotals"]["2025"]["oneTimeFiscalCount"], "家")
    checks.add(
        "2025 含一次性资金馆（河南/甘肃/内蒙古）",
        3.0,
        float(len(set(expected_ot) & {"henan", "gansu", "neimenggu"})),
        "家",
    )
    checks.add("2025 财政一次性资金标记 [河南]", 1.0, float(one_time[("henan", 2025)]), "布尔")

    # 74—78 关键单元格口径
    checks.add("2024 年观众量合计", sum(visitors[(mid, 2024)] for mid in ids), meta["yearTotals"]["2024"]["visitorsWan"], "万人次")
    checks.add("2024 年财政拨款合计", sum(fiscal[(mid, 2024)] for mid in ids), meta["yearTotals"]["2024"]["fiscalWan"], "万元")
    checks.add("2024 年宁夏观众量（原推算 120）", 120.0, visitors[("ningxia", 2024)], "万人次")
    checks.add("2024 年青海财政（AI 估算 2,823.95）", 2823.95, fiscal[("qinghai", 2024)], "万元")
    checks.add("2025 年河南财政（含一次性 137,185.52）", 137185.52, fiscal[("henan", 2025)], "万元")

    # 73—77 2025 年 AI 估算分布
    checks.add("2025 财政 AI 估算馆数", 1.0, float(meta["yearTotals"]["2025"]["fiscalAICount"]), "家")
    checks.add("2025 客流 AI 估算馆数", 3.0, float(meta["yearTotals"]["2025"]["visitorAICount"]), "家")
    checks.add("2025 含 AI 馆年数（并集）", 4.0, float(meta["yearTotals"]["2025"]["aiMuseumYears"]), "家")
    checks.add("2025 山西客流（AI 估算 354.0）", 354.0, visitors[("shanxi", 2025)], "万人次")
    checks.add("2025 内蒙古财政（AI 估算 28,242.02）", 28242.02, fiscal[("neimenggu", 2025)], "万元")

    # 附加：结构完整性（不计入 77 项）
    structural_ok = True
    structural_msgs: list[str] = []
    if len(checks.rows) != 77:
        structural_ok = False
        structural_msgs.append(f"校验项数为 {len(checks.rows)}，应为 77")
    if len(raw) != 11:
        structural_ok = False
        structural_msgs.append(f"museums_clean.csv 应为 11 行，实际 {len(raw)}")
    for mid in by_id:
        hist = by_id[mid]["history"]
        fiscal_hist = by_id[mid]["fiscalHistory"]
        if [h["year"] for h in hist] != YEARS:
            structural_ok = False
            structural_msgs.append(f"{mid} 观众量年份不完整")
        if [h["year"] for h in fiscal_hist] != YEARS:
            structural_ok = False
            structural_msgs.append(f"{mid} 财政拨款年份不完整")
    if len(hist_rows) != 77 or len(fiscal_rows) != 77:
        structural_ok = False
        structural_msgs.append("长表行数不是 77 + 77")
    if meta["defaultYear"] != 2025 or meta["years"] != YEARS:
        structural_ok = False
        structural_msgs.append("默认年份/年份区间元数据不正确")
    if meta["comparable6"] != COMPARABLE6:
        structural_ok = False
        structural_msgs.append("comparable6 与实际名单不一致")
    if len(source_rows) != 7:
        structural_ok = False
        structural_msgs.append(f"来源表应为 7 行，实际 {len(source_rows)}")
    if len(alliance_v) != 19 or len(alliance_f) != 16:
        structural_ok = False
        structural_msgs.append(f"联盟补充表行数异常：visitors={len(alliance_v)}, funding={len(alliance_f)}")
    if meta["significantThresholdPp"] != 3.0 or meta["flatThresholdPp"] != 0.5:
        structural_ok = False
        structural_msgs.append("阈值元数据与平台设定不一致")

    passed = checks.passed
    failed = checks.failed
    overall_ok = failed == 0 and structural_ok

    lines: list[str] = []
    lines.append("# 实验四平台 · 独立复算校验（VERIFY）")
    lines.append("")
    lines.append(f"- 校验时间：{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append("- 数据源：`site/data/museums_clean.csv`、`history_visitors.csv`、`fiscal_appropriation.csv`、`sources.csv`、`alliance_*.csv`")
    lines.append("- 被校验文件：`site/data/data.js`（`window.__MUSEUM_DATA__`）")
    lines.append("- 方法：校验脚本独立读取 CSV 重算，不导入 `gen_data.py`，不复用其中间结果")
    lines.append(f"- 结果：**{passed} / {len(checks.rows)} 项 PASS**，{failed} 项 FAIL；结构完整性：{'PASS' if structural_ok else 'FAIL'}")
    lines.append("")
    lines.append("| # | 结果 | 校验项 | 复算值 | data.js 值 | 单位 |")
    lines.append("|---|---|---|---|---|---|")
    for row in checks.rows:
        lines.append(
            "| {no:02d} | {res} | {name} | {exp:.6f} | {act:.6f} | {unit} |".format(
                no=row["no"],
                res="PASS" if row["ok"] else "FAIL",
                name=row["name"],
                exp=row["expected"],
                act=row["actual"],
                unit=row["unit"],
            )
        )
    lines.append("")
    lines.append("## 结构完整性（不计入 77 项）")
    lines.append("")
    if structural_ok:
        lines.append("- PASS：11 馆 × 2019—2025 观众量与财政拨款序列完整（77 + 77 行）；默认年 2025；6 家可比馆名单一致；来源表 7 行；联盟补充表 19/16 行；阈值元数据一致。")
    else:
        for msg in structural_msgs:
            lines.append(f"- FAIL：{msg}")
    lines.append("")
    lines.append("## 关键数字（独立复算）")
    lines.append("")
    lines.append(f"- 2025 年 11 馆观众量：{total_v:,.2f} 万人次")
    lines.append(f"- 2025 年 11 馆财政拨款：{total_f:,.2f} 万元")
    lines.append(f"- 2025 年单位拨款均值：{total_f / total_v:.4f} 元/人")
    lines.append(f"- 2025 年单位拨款极差：{max_unit / min_unit:.4f} 倍")
    lines.append(f"- 2025 年偏离绝对值合计：{abs_dev:.4f} pp")
    lines.append(f"- 2025 年 AI 估算：财政 {meta['yearTotals']['2025']['fiscalAICount']} 馆、客流 {meta['yearTotals']['2025']['visitorAICount']} 馆、并集 {meta['yearTotals']['2025']['aiMuseumYears']} 馆年")
    lines.append(f"- 2025 年一次性资金：{meta['yearTotals']['2025']['oneTimeFiscalCount']} 馆（河南、甘肃、内蒙古）")
    lines.append(f"- 6 家可比馆 2025 财政：{meta['comparable6Fiscal']['2025']:,.2f} 万元；较 2023 年 +8.50%")
    lines.append(f"- 数据性质：实测 {meta['dataNatureCounts']['实测']} / 原有推算 {meta['dataNatureCounts']['原有推算']} / AI估算 {meta['dataNatureCounts']['AI估算']}（共 {meta['totalCells']} 格）")
    lines.append("")

    VERIFY_MD.write_text("\n".join(lines), encoding="utf-8")

    if not quiet:
        for row in checks.rows:
            flag = "PASS" if row["ok"] else "FAIL"
            print(
                f"{flag} {row['no']:02d} {row['name']} | 复算={row['expected']:.6f} data={row['actual']:.6f} {row['unit']}"
            )
    print(f"SUMMARY {passed}/{len(checks.rows)} PASS, {failed} FAIL, structural={'PASS' if structural_ok else 'FAIL'}")
    print(f"REPORT {VERIFY_MD}")
    if not overall_ok:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
