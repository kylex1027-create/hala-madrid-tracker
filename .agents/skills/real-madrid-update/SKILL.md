---
name: real-madrid-update
description: 皇马动态追踪站（hala-madrid-tracker）的每日早9点刷新、双机防覆盖同步与赛后次日飞书推送操作规范。
---

# 皇马动态追踪站 · 协同与刷新规范

本仓库托管在 `https://github.com/kylex1027-create/hala-madrid-tracker`，线上网页地址为 `https://kylex1027-create.github.io/hala-madrid-tracker/`。

## 双机协同原则（MacBook Pro + Mac mini）
- **定时任务只在一台机器启用**（推荐在常开的 Mac mini 上开启，MacBook Pro 保持关闭，避免重复推送）。
- **更新前先拉取，日常刷新只提交数据文件**：
  1. 先运行 `python3 scripts/publish_github.py --pull` 拉取 GitHub 最新 `data/match-data.json`。
  2. 更新 `data/match-data.json` 后运行 `python3 scripts/sync_data_js.py`（自动保留《小周侃球》《天蓝足球》已核实的真实抖音主页链接）。
  3. 日常定时数据刷新运行 `python3 scripts/publish_github.py --data-only`（只更新 `data/match-data.json` 与 `data/match-data.js`，绝不覆盖另一台 Mac 对前端页面的样式/布局修改）。
  4. 修改页面 HTML/CSS/JS 时，才运行不带 `--data-only` 的 `python3 scripts/publish_github.py "commit msg"`。

## 每日早上 09:00（北京时间）刷新规则
- **若 09:00 前有新的皇马正式比赛结束**：完整更新 `lastMatch`、`clubStatus`（含四线赛事积分与进度 `competitions`、下一场前瞻 `nextMatchPreview`、最新新闻 `latestNews`）及 `meta.updatedAt`。
- **若 09:00 前没有新比赛**：严格保留 `lastMatch` 不变，仅更新 `clubStatus` 中的最新新闻、伤病变化、四线赛事积分与下一场前瞻及 `meta.updatedAt`。
- **飞书通知**：运行 `python3 scripts/notify_feishu.py --only-if-yesterday`，严格仅在比赛结束后的下一个北京日历日早上 09:00 推送一次（密钥保存在仓库外的 `~/.gemini/config/real-madrid-tracker/feishu.env`，绝不提交到 GitHub）。
