#!/usr/bin/env python3
from __future__ import annotations
"""
Synchronizes data/match-data.json -> data/match-data.js
and ensures Douyin / Xiaohongshu highlight links (prioritizing 小周侃球, 天蓝足球, 硬核足球)
are properly populated for the latest match.
"""

import json
import pathlib
import re
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "data" / "match-data.json"
JS_PATH = ROOT / "data" / "match-data.js"

PORTRAIT_FILES = {
    "assets/images/mbappe.jpg",
    "assets/images/bellingham.jpg",
    "assets/images/courtois.jpg",
    "assets/images/guler.jpg",
    "assets/images/vinicius.jpg",
    "assets/images/valverde.jpg",
    "assets/images/rodrygo.jpg",
    "assets/images/mourinho.jpg",
}

SCENE_POOL = [
    "assets/images/news-club.jpg",
    "assets/images/bernabeu.jpg",
    "assets/images/news-action.jpg",
    "assets/images/news-stadium-ext.jpg",
    "assets/images/riazor.jpg",
]

GENERIC_OG_PATTERNS = (
    "og-image.png",
    "twitter-image.png",
    "default-og",
    "logo",
    "favicon",
    "blt66552e98539d0ab4",
)


def extract_public_news_image(url: str) -> str | None:
    if not url or not url.startswith("http"):
        return None
    try:
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
                "Accept": "text/html",
            },
        )
        with urllib.request.urlopen(req, timeout=6) as resp:
            html = resp.read(120000).decode("utf-8", "ignore")
        for pat in (
            r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
            r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
            r'<meta[^>]+name=["\']twitter:image["\'][^>]+content=["\']([^"\']+)["\']',
            r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']twitter:image["\']',
        ):
            m = re.search(pat, html, re.I)
            if m:
                img = m.group(1).strip()
                low = img.lower()
                if img.startswith("http") and not any(g in low for g in GENERIC_OG_PATTERNS):
                    return img
    except Exception:
        return None
    return None


def pick_smart_scene(news_item: dict, idx: int, used: set[str]) -> str:
    text = f"{news_item.get('tag', '')} {news_item.get('title', '')} {news_item.get('summary', '')}"
    if any(k in text for k in ("伯纳乌", "球场", "世界杯", "球票", "主场", "容量")):
        preferred = ["assets/images/news-stadium-ext.jpg", "assets/images/bernabeu.jpg"]
    elif any(k in text for k in ("德比", "巴萨", "赛程", "欧冠", "国王杯", "竞争", "核心", "环球足球")):
        preferred = ["assets/images/news-club.jpg", "assets/images/news-action.jpg"]
    elif any(k in text for k in ("客场", "外租", "伤", "复出", "训练", "合练", "冬歇")):
        preferred = ["assets/images/riazor.jpg", "assets/images/news-action.jpg"]
    else:
        preferred = ["assets/images/bernabeu.jpg", "assets/images/news-club.jpg"]

    for cand in preferred + SCENE_POOL:
        if cand not in used:
            used.add(cand)
            return cand
    return SCENE_POOL[idx % len(SCENE_POOL)]


def enrich_news_images(data: dict) -> None:
    news_list = data.get("clubStatus", {}).get("latestNews", [])
    used_scenes: set[str] = set()
    for idx, item in enumerate(news_list):
        item.pop("avatars", None)
        cur_img = (item.get("image") or "").strip()
        if cur_img.startswith("http") and not any(g in cur_img.lower() for g in GENERIC_OG_PATTERNS):
            continue
        if not cur_img or cur_img in PORTRAIT_FILES:
            og_img = extract_public_news_image(item.get("sourceUrl", ""))
            if og_img:
                item["image"] = og_img
            else:
                item["image"] = pick_smart_scene(item, idx, used_scenes)
        elif cur_img in SCENE_POOL:
            used_scenes.add(cur_img)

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

    # Enrich news items with public news photos (og:image) or smart landscape scene photos (no close-up portraits)
    enrich_news_images(data)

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
