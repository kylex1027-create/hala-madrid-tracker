#!/usr/bin/env python3
from __future__ import annotations
"""
Synchronizes data/match-data.json -> data/match-data.js
and ensures Douyin / Xiaohongshu highlight links (prioritizing 小周侃球, 天蓝足球, 硬核足球)
are properly populated for the latest match.
"""

import json
import pathlib
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "data" / "match-data.json"
JS_PATH = ROOT / "data" / "match-data.js"

# 已核实的博主主页（来源：抖音公开主页）
KNOWN_PROFILES = {
    "小周侃球": {
        "douyinUserUrl": "https://www.douyin.com/user/MS4wLjABAAAAal4gje4d39ZOJ_8-9iYERrEVTCXqfaJd6Wm9-V9pF1pOwIlqeA-CKFu3oNSgrNSr",
        "douyinId": "58290001696",
        "profileNote": "抖音号 58290001696 · 约92万粉丝 · 做最快最好的足球赛事集锦",
        "xiaohongshuUrl": "",
        "weiboUrl": "https://s.weibo.com/user?q=%E5%B0%8F%E5%91%A8%E4%BE%83%E7%90%83%E8%B5%9B%E4%BA%8B%E9%80%9F%E9%80%92",
    },
    "天蓝足球": {
        "douyinUserUrl": "https://www.douyin.com/user/MS4wLjABAAAA40iznPHvotPHw4VR2S4paywMbGUdPTc85b0Y5FbCIMUE3bq9THl6eha6dNTWaC2H",
        "douyinId": "TianLfootball",
        "profileNote": "抖音号 TianLfootball · 百万级粉丝",
    },
}


def build_default_highlights(opponent_cn: str) -> list[dict]:
    creators = [
        ("xiaozhou", "小周侃球", True, "主推首选 · 必看解说", "激情复盘 · 皇马死忠视角 · 重点突出"),
        ("tianlan", "天蓝足球", False, "百万粉热门", "高燃集锦 · 球星焦点特写"),
        ("yinghe", "硬核足球", False, "战术干货", "阵型推演 · 攻防转换深度剖析"),
    ]
    items = []
    for cid, name, is_primary, badge, style in creators:
        kw = f"{name} 皇马 {opponent_cn}".strip()
        q_dy = urllib.parse.quote(kw)
        q_user = urllib.parse.quote(name)
        q_xhs = urllib.parse.quote(f"{name} 皇马")
        items.append(
            {
                "id": cid,
                "creator": name,
                "isPrimary": is_primary,
                "badge": badge,
                "styleTag": style,
                "title": f"《{name}》赛后解说复盘：皇马 vs {opponent_cn}",
                "desc": f"点击直达《{name}》针对本场皇马 vs {opponent_cn} 的最新赛后集锦与解说点评。",
                "searchKeyword": kw,
                "douyinVideoSearchUrl": f"https://www.douyin.com/search/{q_dy}?type=video",
                "douyinUserUrl": f"https://www.douyin.com/search/{q_user}?type=user",
                "xiaohongshuUrl": f"https://www.xiaohongshu.com/search_result?keyword={q_xhs}",
            }
        )
    return items


def main() -> None:
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    lm = data.get("lastMatch", {})
    is_home = lm.get("isRealMadridHome", True)
    opponent = lm.get("awayTeam", {}).get("name", "") if is_home else lm.get("homeTeam", {}).get("name", "")

    if not lm.get("highlights") and opponent:
        lm["highlights"] = build_default_highlights(opponent)

    # Always enforce verified creator profile links (survives automated data rewrites)
    for h in lm.get("highlights", []):
        prof = KNOWN_PROFILES.get(h.get("creator", ""))
        if prof:
            h.update(prof)
    JSON_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    payload = json.dumps(data, ensure_ascii=False, indent=2)
    js_content = (
        "// Auto-generated from data/match-data.json by scripts/sync_data_js.py\n"
        f"window.HALA_MADRID_DATA = {payload};\n"
    )
    JS_PATH.write_text(js_content, encoding="utf-8")
    print(f"Synced {JSON_PATH.name} -> {JS_PATH.name} (matchId={lm.get('matchId')})")


if __name__ == "__main__":
    main()
