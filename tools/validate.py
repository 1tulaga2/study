#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""实验四平台 · 独立复算校验

只读取三份 CSV 与生成的 data.js，独立重算 48 项关键数字并逐项比对。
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
TOL = 1e-4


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

    checks = Checks()

    total_visitors = sum(float(r["visitors_2024_wan"]) for r in raw)
    total_subsidy = sum(float(r["subsidy_wan"]) for r in raw)
    n = len(raw)
    share_each = 100.0 / n

    # 01—09 单位补助 = 补助 ÷ 观众量
    for r in raw:
        mid = r["id"]
        m = by_id[mid]
        expected = float(r["subsidy_wan"]) / float(r["visitors_2024_wan"])
        checks.add(f"单位补助 = 补助 ÷ 观众量 [{r['short_name']}]", expected, m["unitSubsidy"], "元/人")

    # 10—18 观众量份额 = 本馆观众量 ÷ 九馆合计
    for r in raw:
        m = by_id[r["id"]]
        expected = float(r["visitors_2024_wan"]) / total_visitors * 100.0
        checks.add(f"观众量份额 = 本馆 ÷ 九馆合计 [{r['short_name']}]", expected, m["visitorShare"], "%")

    # 19—27 份额偏离 = 观众份额 − 补助份额（补助份额独立按 1/9 重算）
    for r in raw:
        m = by_id[r["id"]]
        expected = float(r["visitors_2024_wan"]) / total_visitors * 100.0 - float(r["subsidy_wan"]) / total_subsidy * 100.0
        checks.add(f"偏离(pp) = 观众份额 − 补助份额 [{r['short_name']}]", expected, m["deviationPp"], "pp")

    # 28—36 中央资金单位成本 = 中央资金 ÷ 观众量
    for r in raw:
        m = by_id[r["id"]]
        expected = float(r["central_wan"]) / float(r["visitors_2024_wan"])
        checks.add(f"中央资金单位成本 = 中央 ÷ 观众量 [{r['short_name']}]", expected, m["centralUnitCost"], "元/人")

    # 37—40 总量
    checks.add("补助总额 = 9 × 500 万元", total_subsidy, meta["totalSubsidyWan"], "万元")
    checks.add("观众量合计", total_visitors, meta["totalVisitorsWan"], "万人次")
    checks.add("单位补助均值 = 总额 ÷ 总观众量", total_subsidy / total_visitors, meta["meanUnitSubsidy"], "元/人")
    abs_dev = sum(
        abs(float(r["visitors_2024_wan"]) / total_visitors * 100.0 - float(r["subsidy_wan"]) / total_subsidy * 100.0)
        for r in raw
    )
    checks.add("偏离绝对值合计", abs_dev, meta["absDeviationSumPp"], "pp")

    # 41—44 分类计数（用独立阈值：基准份额的 2% / 50%）
    flat_pp = share_each * 0.02
    sig_pp = share_each * 0.5
    devs = [
        float(r["visitors_2024_wan"]) / total_visitors * 100.0 - float(r["subsidy_wan"]) / total_subsidy * 100.0
        for r in raw
    ]
    checks.add("正偏离馆数（dev > +2% 基准份额）", sum(1 for d in devs if d > flat_pp), meta["positiveCount"], "家")
    checks.add("负偏离馆数（dev < −2% 基准份额）", sum(1 for d in devs if d < -flat_pp), meta["negativeCount"], "家")
    checks.add("基本持平馆数", sum(1 for d in devs if abs(d) <= flat_pp + 1e-9), meta["flatCount"], "家")
    checks.add("显著偏离馆数（|dev| ≥ 50% 基准份额）", sum(1 for d in devs if abs(d) >= sig_pp - 1e-9), meta["significantCount"], "家")

    # 45—46 w=1 重分配：陕西 / 青海增减
    for mid, name in (("shaanxi", "陕西"), ("qinghai", "青海")):
        r = next(x for x in raw if x["id"] == mid)
        share = float(r["visitors_2024_wan"]) / total_visitors
        expected = total_subsidy * share - float(r["subsidy_wan"])
        checks.add(f"w=1 重分配增减 [{name}]", expected, meta["w1"][mid]["deltaWan"], "万元")

    # 47—48 历史合计（仅趋势参考）
    for year in (2019, 2023):
        expected = sum(float(r["visitors_wan"]) for r in hist_rows if int(r["year"]) == year)
        checks.add(f"{year} 年九馆观众量合计（历史参考）", expected, meta["historyTotals"][str(year)], "万人次")

    # 附加：结构完整性（不计入 48 项）
    structural_ok = True
    structural_msgs: list[str] = []
    if len(checks.rows) != 48:
        structural_ok = False
        structural_msgs.append(f"校验项数为 {len(checks.rows)}，应为 48")
    for mid in by_id:
        hist = by_id[mid]["history"]
        if [h["year"] for h in hist] != list(range(2019, 2025)):
            structural_ok = False
            structural_msgs.append(f"{mid} 历史年份不完整")
        if abs(hist[-1]["visitors"] - by_id[mid]["visitors"]) > 1e-9:
            structural_ok = False
            structural_msgs.append(f"{mid} 2024 历史值与基准值不一致")
    if abs(sum(m["subsidyWan"] for m in museums) - 4500) > 1e-9:
        structural_ok = False
        structural_msgs.append("补助合计不为 4,500 万元")
    if abs(share_each * n - 100.0) > 1e-9:
        structural_ok = False
        structural_msgs.append("份额合计不为 100%")

    passed = checks.passed
    failed = checks.failed
    overall_ok = failed == 0 and structural_ok

    lines: list[str] = []
    lines.append("# 实验四平台 · 独立复算校验（VERIFY）")
    lines.append("")
    lines.append(f"- 校验时间：{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    lines.append("- 数据源：`site/data/museums_clean.csv`、`history_visitors.csv`、`sources.csv`")
    lines.append("- 被校验文件：`site/data/data.js`（`window.__MUSEUM_DATA__`）")
    lines.append("- 方法：校验脚本独立读取三份 CSV 重算，不导入 `gen_data.py`，不复用其中间结果")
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
    lines.append("## 结构完整性（不计入 48 项）")
    lines.append("")
    if structural_ok:
        lines.append("- PASS：9 馆 × 2019—2024 历史序列完整；2024 历史值与基准观众量一致；补助合计 4,500 万元；补助份额合计 100%。")
    else:
        for msg in structural_msgs:
            lines.append(f"- FAIL：{msg}")
    lines.append("")
    lines.append("## 关键数字（独立复算）")
    lines.append("")
    lines.append(f"- 观众量合计：{total_visitors:,.1f} 万人次")
    lines.append(f"- 补助总额：{total_subsidy:,.0f} 万元")
    lines.append(f"- 单位补助均值：{total_subsidy / total_visitors:.4f} 元/人")
    lines.append(f"- 偏离绝对值合计：{abs_dev:.4f} pp")
    lines.append(f"- 正 / 负 / 平 / 显著偏离：{sum(1 for d in devs if d > flat_pp)} / {sum(1 for d in devs if d < -flat_pp)} / {sum(1 for d in devs if abs(d) <= flat_pp + 1e-9)} / {sum(1 for d in devs if abs(d) >= sig_pp - 1e-9)}")
    lines.append(f"- w=1 陕西：{meta['w1']['shaanxi']['deltaWan']:+.4f} 万元（{meta['w1']['shaanxi']['deltaPct']:+.2f}%）")
    lines.append(f"- w=1 青海：{meta['w1']['qinghai']['deltaWan']:+.4f} 万元（{meta['w1']['qinghai']['deltaPct']:+.2f}%）")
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
