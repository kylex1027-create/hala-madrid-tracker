#!/usr/bin/env python3
from __future__ import annotations
"""
Synchronizes and publishes hala-madrid-tracker with GitHub repository
kylex1027-create/hala-madrid-tracker (branch: main) and GitHub Pages.

Multi-Mac safe design:
  --pull       Pulls the latest whitelisted files from GitHub main into local workspace
               before editing (so Mac mini always sees edits made on MacBook Pro).
  --data-only  Commits ONLY data/match-data.json and data/match-data.js on top of the
               latest GitHub main tree, guaranteeing daily automated runs NEVER
               overwrite UI/CSS/HTML changes made on another Mac.

Uses the Antigravity GitHub plugin CLI (`gh api`) via pathlib.Path.home(), so it works
across any macOS username without hardcoded home paths or interactive git prompts.
"""

import argparse
import base64
import json
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
GH_BIN = str(
    pathlib.Path.home()
    / ".gemini"
    / "config"
    / "plugins"
    / "github"
    / "skills"
    / "github"
    / "scripts"
    / "gh"
)
OWNER = "kylex1027-create"
REPO = "hala-madrid-tracker"
FULL_REPO = f"{OWNER}/{REPO}"

DATA_ONLY_PATHS = [
    "data/match-data.json",
    "data/match-data.js",
]

WHITELIST_PATHS = [
    ".nojekyll",
    "README.md",
    "index.html",
    "styles.css",
    "app.js",
    "data/match-data.json",
    "data/match-data.js",
    "scripts/sync_data_js.py",
    "scripts/notify_feishu.py",
    "scripts/publish_github.py",
    ".agents/skills/real-madrid-update/SKILL.md",
    "assets/images/real-madrid-crest.svg",
    "assets/images/real-madrid-crest.png",
    "assets/images/crest-share.svg",
    "assets/images/mbappe.jpg",
    "assets/images/bellingham.jpg",
    "assets/images/courtois.jpg",
    "assets/images/guler.jpg",
    "assets/images/vinicius.jpg",
    "assets/images/valverde.jpg",
    "assets/images/rodrygo.jpg",
    "assets/images/mourinho.jpg",
    "assets/images/bernabeu.jpg",
    "assets/images/riazor.jpg",
    "assets/images/news-action.jpg",
    "assets/images/news-club.jpg",
    "assets/images/news-stadium-ext.jpg",
]


def run_gh(args: list[str], input_bytes: bytes | None = None, check: bool = True) -> subprocess.CompletedProcess:
    proc = subprocess.run(
        [GH_BIN, *args],
        input=input_bytes,
        capture_output=True,
        check=False,
    )
    if check and proc.returncode != 0:
        err = proc.stderr.decode("utf-8", "replace").strip()
        out = proc.stdout.decode("utf-8", "replace").strip()
        raise RuntimeError(f"gh {' '.join(args[:4])} failed (exit {proc.returncode}): {err or out}")
    return proc


def ensure_repo_exists() -> None:
    res = run_gh(["api", f"repos/{FULL_REPO}"], check=False)
    if res.returncode == 0:
        return
    print(f"Creating public repository {FULL_REPO}...")
    payload = json.dumps(
        {
            "name": REPO,
            "description": "皇马动态追踪站 · 上一场战报、小周侃球解说集锦、球员评分与俱乐部动态",
            "private": False,
            "auto_init": True,
        },
        ensure_ascii=False,
    ).encode("utf-8")
    run_gh(["api", "-X", "POST", "user/repos", "--input", "-"], input_bytes=payload)
    time.sleep(2)


def pull_latest_from_github(paths: list[str]) -> None:
    """Downloads latest files from GitHub main into local ROOT."""
    pulled = 0
    for rel in paths:
        res = run_gh(["api", f"repos/{FULL_REPO}/contents/{rel}?ref=main"], check=False)
        if res.returncode != 0:
            continue
        meta = json.loads(res.stdout.decode("utf-8"))
        content_b64 = meta.get("content", "")
        if not content_b64:
            continue
        raw = base64.b64decode(content_b64)
        dest = ROOT / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(raw)
        pulled += 1
    print(f"Pulled {pulled} latest file(s) from {FULL_REPO}@main")


def upload_site_commit(commit_msg: str, paths: list[str]) -> str:
    ref_proc = run_gh(["api", f"repos/{FULL_REPO}/git/ref/heads/main"])
    ref_data = json.loads(ref_proc.stdout.decode("utf-8"))
    parent_sha = ref_data["object"]["sha"]

    commit_proc = run_gh(["api", f"repos/{FULL_REPO}/git/commits/{parent_sha}"])
    base_tree_sha = json.loads(commit_proc.stdout.decode("utf-8"))["tree"]["sha"]

    tree_entries = []
    for rel in paths:
        fpath = ROOT / rel
        if not fpath.exists():
            continue
        raw = fpath.read_bytes()
        b64 = base64.b64encode(raw).decode("ascii")
        blob_payload = json.dumps({"content": b64, "encoding": "base64"}).encode("utf-8")
        blob_proc = run_gh(
            ["api", "-X", "POST", f"repos/{FULL_REPO}/git/blobs", "--input", "-"],
            input_bytes=blob_payload,
        )
        blob_sha = json.loads(blob_proc.stdout.decode("utf-8"))["sha"]
        tree_entries.append(
            {
                "path": rel,
                "mode": "100644",
                "type": "blob",
                "sha": blob_sha,
            }
        )

    tree_payload = json.dumps({"base_tree": base_tree_sha, "tree": tree_entries}).encode("utf-8")
    tree_proc = run_gh(
        ["api", "-X", "POST", f"repos/{FULL_REPO}/git/trees", "--input", "-"],
        input_bytes=tree_payload,
    )
    new_tree_sha = json.loads(tree_proc.stdout.decode("utf-8"))["sha"]

    if new_tree_sha == base_tree_sha:
        print("No file changes detected on GitHub main branch.")
        return parent_sha

    commit_payload = json.dumps(
        {
            "message": commit_msg,
            "tree": new_tree_sha,
            "parents": [parent_sha],
        },
        ensure_ascii=False,
    ).encode("utf-8")
    new_commit_proc = run_gh(
        ["api", "-X", "POST", f"repos/{FULL_REPO}/git/commits", "--input", "-"],
        input_bytes=commit_payload,
    )
    new_commit_sha = json.loads(new_commit_proc.stdout.decode("utf-8"))["sha"]

    upd_payload = json.dumps({"sha": new_commit_sha, "force": False}).encode("utf-8")
    run_gh(
        ["api", "-X", "PATCH", f"repos/{FULL_REPO}/git/refs/heads/main", "--input", "-"],
        input_bytes=upd_payload,
    )
    return new_commit_sha


def ensure_pages_enabled() -> str:
    pages_check = run_gh(["api", f"repos/{FULL_REPO}/pages"], check=False)
    if pages_check.returncode == 0:
        info = json.loads(pages_check.stdout.decode("utf-8"))
        return info.get("html_url", f"https://{OWNER}.github.io/{REPO}/")

    payload = json.dumps(
        {"build_type": "legacy", "source": {"branch": "main", "path": "/"}}
    ).encode("utf-8")
    create_proc = run_gh(
        ["api", "-X", "POST", f"repos/{FULL_REPO}/pages", "--input", "-"],
        input_bytes=payload,
        check=False,
    )
    if create_proc.returncode == 0:
        info = json.loads(create_proc.stdout.decode("utf-8"))
        return info.get("html_url", f"https://{OWNER}.github.io/{REPO}/")
    return f"https://{OWNER}.github.io/{REPO}/"


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync/publish Real Madrid tracker to GitHub Pages.")
    parser.add_argument("message", nargs="?", default="chore: sync latest Real Madrid match & club status")
    parser.add_argument("--pull", action="store_true", help="Pull latest data/match-data.json from GitHub main before editing.")
    parser.add_argument("--pull-all", action="store_true", help="Pull all whitelisted project files from GitHub main.")
    parser.add_argument("--data-only", action="store_true", help="Publish only data/match-data.json and data/match-data.js.")
    args = parser.parse_args()

    ensure_repo_exists()
    if args.pull_all:
        pull_latest_from_github(WHITELIST_PATHS)
        return 0
    if args.pull:
        pull_latest_from_github(DATA_ONLY_PATHS)
        return 0

    target_paths = DATA_ONLY_PATHS if args.data_only else WHITELIST_PATHS
    sha = upload_site_commit(args.message, target_paths)
    pages_url = ensure_pages_enabled()
    print(f"Published commit {sha[:8]} -> {pages_url}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
