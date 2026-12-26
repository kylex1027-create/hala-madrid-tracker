#!/usr/bin/env python3
from __future__ import annotations
"""
Sends a rich Feishu (飞书) Interactive Card summarizing Real Madrid's latest match
and linking to the public Real Madrid Tracker webpage + 小周侃球 commentary.

Supports BOTH:
1) Feishu Self-Built App Bot (企业自建应用机器人: FEISHU_APP_ID + FEISHU_APP_SECRET)
   via Open Platform IM API (/open-apis/im/v1/messages)
2) Feishu Group Custom Webhook Bot (FEISHU_WEBHOOK_URL)

Configuration (stored outside git for security):
  ~/.gemini/config/real-madrid-tracker/feishu.env
"""

import argparse
import base64
import datetime
import hashlib
import hmac
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
JSON_PATH = ROOT / "data" / "match-data.json"
CONFIG_DIR = pathlib.Path.home() / ".gemini" / "config" / "real-madrid-tracker"
ENV_FILE = CONFIG_DIR / "feishu.env"
STATE_FILE = CONFIG_DIR / "state.json"
BEIJING_TZ = ZoneInfo("Asia/Shanghai")


def load_env_file(path: pathlib.Path) -> dict[str, str]:
    result: dict[str, str] = {}
    if not path.exists():
        return result
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        result[k.strip()] = v.strip().strip('"').strip("'")
    return result


def gen_feishu_sign(timestamp: str, secret: str) -> str:
    string_to_sign = f"{timestamp}\n{secret}"
    hmac_code = hmac.new(
        string_to_sign.encode("utf-8"), digestmod=hashlib.sha256
    ).digest()
    return base64.b64encode(hmac_code).decode("utf-8")


def build_feishu_card(data: dict, page_url: str) -> dict:
    lm = data["lastMatch"]
    club = data.get("clubStatus", {})
    home = lm["homeTeam"]
    away = lm["awayTeam"]
    score_title = f"⚽ 皇马赛后早报｜{home['name']} {home['score']} - {away['score']} {away['name']}"

    goals_lines = []
    for g in lm.get("goals", []):
        assist_str = f"（助攻/制造：{g['assist']}）" if g.get("assist") else ""
        goals_lines.append(f"• **{g['minute']} {g['scorer']}** [{g['type']}] {assist_str}")
    goals_md = "\n".join(goals_lines) if goals_lines else "• 本场无进球"

    mvp = lm.get("mvp", {})
    mvp_line = (
        f"⭐ **全场最佳**：#{mvp.get('number', '')} {mvp.get('name', '')}（**{mvp.get('rating', '')}分**）— {mvp.get('summary', '')}"
        if mvp
        else ""
    )

    starters = sorted(
        lm.get("lineup", {}).get("starters", []),
        key=lambda x: x.get("rating") or 0,
        reverse=True,
    )[:5]
    top_ratings_str = " ｜ ".join(
        f"{p['name']} **{p['rating']}**" for p in starters
    )

    highlights = lm.get("highlights", [])
    primary = next((h for h in highlights if h.get("isPrimary")), highlights[0] if highlights else {})
    xiaozhou_url = primary.get("douyinUserUrl") or primary.get("douyinVideoSearchUrl") or page_url

    actions = [
        {
            "tag": "button",
            "text": {"tag": "plain_text", "content": "🌐 打开皇马追踪网页（可微信分享）"},
            "type": "primary",
            "url": page_url,
        },
        {
            "tag": "button",
            "text": {"tag": "plain_text", "content": "🎬 《小周侃球》抖音主页（最新集锦）"},
            "type": "default",
            "url": xiaozhou_url,
        },
    ]

    card = {
        "config": {"wide_screen_mode": True},
        "header": {
            "template": "blue",
            "title": {"tag": "plain_text", "content": score_title},
        },
        "elements": [
            {
                "tag": "div",
                "text": {
                    "tag": "lark_md",
                    "content": (
                        f"**赛事**：{lm['competition']} ｜ {lm['dateBeijing']}\n"
                        f"**球场**：{lm['venue']}\n"
                        f"**核心战报**：{lm['headline']}"
                    ),
                },
            },
            {"tag": "hr"},
            {
                "tag": "div",
                "text": {
                    "tag": "lark_md",
                    "content": f"**🎯 进球与助攻明细**\n{goals_md}",
                },
            },
            {
                "tag": "div",
                "text": {
                    "tag": "lark_md",
                    "content": (
                        f"{mvp_line}\n"
                        f"📊 **高分球员 TOP5**：{top_ratings_str}\n"
                        f"📈 **近期走势**：{club.get('recentFormSummary', '')}"
                    ),
                },
            },
            {"tag": "hr"},
            {"tag": "action", "actions": actions},
            {
                "tag": "note",
                "elements": [
                    {
                        "tag": "plain_text",
                        "content": f"HALA MADRID 动态追踪站 · 网页链接：{page_url}",
                    }
                ],
            },
        ],
    }
    return card


def get_tenant_access_token(app_id: str, app_secret: str) -> str:
    req = urllib.request.Request(
        "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
        data=json.dumps({"app_id": app_id, "app_secret": app_secret}).encode("utf-8"),
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    if body.get("code") != 0 or not body.get("tenant_access_token"):
        raise RuntimeError(f"Failed to get Feishu tenant_access_token: code={body.get('code')} msg={body.get('msg')}")
    return body["tenant_access_token"]


def discover_targets(token: str) -> list[tuple[str, str]]:
    """Returns ordered list of (receive_id_type, receive_id) candidates."""
    headers = {"Authorization": f"Bearer {token}"}
    targets: list[tuple[str, str]] = []

    # 1) Check visible user open_ids from contact scopes (direct 1:1 bot message)
    try:
        req = urllib.request.Request(
            "https://open.feishu.cn/open-apis/contact/v3/scopes?page_size=10",
            headers=headers,
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            sc = json.loads(r.read().decode("utf-8"))
            for uid in sc.get("data", {}).get("user_ids", []):
                targets.append(("open_id", uid))
    except Exception:
        pass

    # 2) Check chats the bot belongs to (both owner open_id and group chat_id)
    try:
        req = urllib.request.Request(
            "https://open.feishu.cn/open-apis/im/v1/chats?page_size=10",
            headers=headers,
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            ch = json.loads(r.read().decode("utf-8"))
            for item in ch.get("data", {}).get("items", []):
                owner_id = item.get("owner_id")
                if owner_id and item.get("owner_id_type") == "open_id":
                    if ("open_id", owner_id) not in targets:
                        targets.append(("open_id", owner_id))
                chat_id = item.get("chat_id")
                if chat_id:
                    targets.append(("chat_id", chat_id))
    except Exception:
        pass

    return targets


def send_via_app_api(app_id: str, app_secret: str, card: dict, cfg: dict[str, str]) -> str:
    token = get_tenant_access_token(app_id, app_secret)
    explicit_type = os.environ.get("FEISHU_RECEIVE_ID_TYPE") or cfg.get("FEISHU_RECEIVE_ID_TYPE", "")
    explicit_id = os.environ.get("FEISHU_RECEIVE_ID") or cfg.get("FEISHU_RECEIVE_ID", "")

    candidates: list[tuple[str, str]] = []
    if explicit_type and explicit_id:
        candidates.append((explicit_type, explicit_id))
    for cand in discover_targets(token):
        if cand not in candidates:
            candidates.append(cand)

    if not candidates:
        raise RuntimeError(
            "No target user open_id or group chat_id found for Feishu app bot. "
            "Please message the bot in Feishu or add it to a group chat."
        )

    last_err = ""
    for id_type, recv_id in candidates:
        url = f"https://open.feishu.cn/open-apis/im/v1/messages?{urllib.parse.urlencode({'receive_id_type': id_type})}"
        body = {
            "receive_id": recv_id,
            "msg_type": "interactive",
            "content": json.dumps(card, ensure_ascii=False),
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json; charset=utf-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                resp_json = json.loads(resp.read().decode("utf-8"))
            if resp_json.get("code") == 0:
                msg_id = resp_json.get("data", {}).get("message_id", "")
                return f"{id_type}={recv_id} (message_id={msg_id})"
            last_err = f"{id_type}={recv_id}: {resp_json}"
        except urllib.error.HTTPError as e:
            err_text = e.read().decode("utf-8", "replace")
            last_err = f"{id_type}={recv_id}: HTTP {e.code} {err_text}"
        except Exception as e:
            last_err = f"{id_type}={recv_id}: {e}"

    raise RuntimeError(f"All Feishu IM targets failed. Last error: {last_err}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Send Real Madrid post-match Feishu notification.")
    parser.add_argument("--force", action="store_true", help="Send regardless of date/already-notified state.")
    parser.add_argument(
        "--only-if-yesterday",
        action="store_true",
        help="Strict next-calendar-day check: only send if lastMatch.matchEndDateBeijing == yesterday in Asia/Shanghai.",
    )
    parser.add_argument("--dry-run", action="store_true", help="Print payload without sending HTTP request.")
    parser.add_argument("--page-url", default="", help="Override public webpage URL.")
    args = parser.parse_args()

    cfg = load_env_file(ENV_FILE)
    app_id = os.environ.get("FEISHU_APP_ID") or cfg.get("FEISHU_APP_ID", "")
    app_secret = os.environ.get("FEISHU_APP_SECRET") or cfg.get("FEISHU_APP_SECRET", "")
    webhook_url = os.environ.get("FEISHU_WEBHOOK_URL") or cfg.get("FEISHU_WEBHOOK_URL", "")
    secret = os.environ.get("FEISHU_SECRET") or cfg.get("FEISHU_SECRET", "")
    page_url = (
        args.page_url
        or os.environ.get("PUBLIC_PAGE_URL")
        or cfg.get("PUBLIC_PAGE_URL")
        or "https://kylex1027-create.github.io/hala-madrid-tracker/"
    )

    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    lm = data["lastMatch"]
    match_id = lm["matchId"]
    match_end_date = lm.get("matchEndDateBeijing", "")

    yesterday_bj = (datetime.datetime.now(BEIJING_TZ).date() - datetime.timedelta(days=1)).isoformat()
    if args.only_if_yesterday and not args.force:
        if match_end_date != yesterday_bj:
            print(
                f"SKIP: Today's yesterday (Asia/Shanghai) is {yesterday_bj}, "
                f"but latest matchEndDateBeijing is '{match_end_date}'."
            )
            return 0

    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    state = {}
    if STATE_FILE.exists():
        try:
            state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except Exception:
            state = {}

    if not args.force and state.get("last_notified_match_id") == match_id:
        print(f"SKIP: matchId '{match_id}' was already notified.")
        return 0

    card = build_feishu_card(data, page_url)

    if args.dry_run:
        print(json.dumps({"msg_type": "interactive", "card": card}, ensure_ascii=False, indent=2))
        return 0

    if app_id and app_secret:
        target_info = send_via_app_api(app_id, app_secret, card, cfg)
        delivery_desc = f"Feishu App Bot -> {target_info}"
    elif webhook_url:
        payload: dict = {"msg_type": "interactive", "card": card}
        if secret:
            ts = str(int(time.time()))
            payload["timestamp"] = ts
            payload["sign"] = gen_feishu_sign(ts, secret)
        req = urllib.request.Request(
            webhook_url,
            data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
            headers={"Content-Type": "application/json; charset=utf-8"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            resp_body = json.loads(resp.read().decode("utf-8"))
        if resp_body.get("code", 0) != 0 and resp_body.get("StatusCode", 0) != 0:
            print(f"ERROR from Feishu Webhook API: {resp_body}", file=sys.stderr)
            return 1
        delivery_desc = "Feishu Custom Webhook"
    else:
        print(
            f"ERROR: Neither FEISHU_APP_ID/FEISHU_APP_SECRET nor FEISHU_WEBHOOK_URL configured in {ENV_FILE}.",
            file=sys.stderr,
        )
        return 2

    state["last_notified_match_id"] = match_id
    state["last_notified_date_beijing"] = datetime.datetime.now(BEIJING_TZ).isoformat()
    state["last_notified_at"] = int(time.time())
    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"SUCCESS: Sent Feishu card for matchId='{match_id}' via {delivery_desc} -> {page_url}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
