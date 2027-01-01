#!/usr/bin/env python3
"""
Sync public GitHub repositories & latest releases for mic1491
into apps/apps.json for the simple software showcase page.
Uses Python standard library only (zero external dependencies).
"""

from __future__ import annotations

import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / "apps" / "catalog.json"
OUT_PATH = ROOT / "apps" / "apps.json"


def api_get(url: str, token: str | None = None):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "mic1491-apps-showcase-sync",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code in (404, 403):
            return None
        raise


def clean_markdown_line(line: str) -> str:
    line = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", line)
    line = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", line)
    line = re.sub(r"[*_`>#]", "", line)
    line = re.sub(r"<[^>]+>", "", line)
    return line.strip()


def extract_readme_summary(owner: str, repo_name: str, token: str | None) -> str:
    data = api_get(f"https://api.github.com/repos/{owner}/{repo_name}/readme", token)
    if not data or "content" not in data:
        return ""
    try:
        text = base64.b64decode(data["content"]).decode("utf-8", "ignore")
    except Exception:
        return ""
    for raw in text.splitlines():
        s = raw.strip()
        if not s or s.startswith("#") or s.startswith("<") or s.startswith("![") or s.startswith("---"):
            continue
        cleaned = clean_markdown_line(s)
        if len(cleaned) >= 8:
            return cleaned[:110] + ("…" if len(cleaned) > 110 else "")
    return ""


def pick_downloads(assets: list[dict], repo_name: str, default_platforms: list[str] | None = None) -> list[dict]:
    """Turn GitHub release assets into simple, friendly download buttons."""
    downloads: list[dict] = []
    if not assets:
        return downloads

    def size_str(n: int) -> str:
        if n >= 1024 * 1024:
            return f"{n / (1024 * 1024):.1f} MB"
        if n >= 1024:
            return f"{round(n / 1024)} KB"
        return f"{n} B"

    # Prefer Universal DMG for macOS, then arm64 DMG, then x86_64 DMG, then Universal ZIP, then any macOS ZIP
    mac_uni_dmg = next((a for a in assets if a["name"].lower().endswith(".dmg") and "universal" in a["name"].lower()), None)
    mac_arm_dmg = next((a for a in assets if a["name"].lower().endswith(".dmg") and ("arm64" in a["name"].lower() or "silicon" in a["name"].lower())), None)
    mac_x64_dmg = next((a for a in assets if a["name"].lower().endswith(".dmg") and ("x86_64" in a["name"].lower() or "intel" in a["name"].lower())), None)
    mac_any_dmg = next((a for a in assets if a["name"].lower().endswith(".dmg")), None)
    mac_uni_zip = next((a for a in assets if a["name"].lower().endswith(".zip") and "universal" in a["name"].lower()), None)
    mac_any_zip = next((a for a in assets if a["name"].lower().endswith(".zip") and "macos" in a["name"].lower()), None)
    win_exe = next((a for a in assets if a["name"].lower().endswith(".exe") and "apple" in a["name"].lower()), None)
    if not win_exe:
        win_exe = next((a for a in assets if a["name"].lower().endswith(".exe") and "standalone" in a["name"].lower()), None)
    if not win_exe:
        win_exe = next((a for a in assets if a["name"].lower().endswith(".exe")), None)
    win_light_exe = next((a for a in assets if a["name"].lower().endswith(".exe") and "light" in a["name"].lower() and a != win_exe), None)
    win_msi = next((a for a in assets if a["name"].lower().endswith(".msi")), None)
    any_zip = next((a for a in assets if a["name"].lower().endswith(".zip") and "sha" not in a["name"].lower()), None)

    if mac_uni_dmg:
        downloads.append({
            "label": "下載 Mac 版（通用）",
            "hint": "M 系列與 Intel 都能用",
            "os": "mac",
            "primary": True,
            "file": mac_uni_dmg["name"],
            "size": size_str(mac_uni_dmg.get("size", 0)),
            "url": mac_uni_dmg["browser_download_url"],
        })
    elif mac_any_dmg:
        downloads.append({
            "label": "下載 Mac 版",
            "hint": "打開拖進「應用程式」即可",
            "os": "mac",
            "primary": True,
            "file": mac_any_dmg["name"],
            "size": size_str(mac_any_dmg.get("size", 0)),
            "url": mac_any_dmg["browser_download_url"],
        })
    elif mac_uni_zip:
        downloads.append({
            "label": "下載 Mac 版（通用）",
            "hint": "解壓後打開即可",
            "os": "mac",
            "primary": True,
            "file": mac_uni_zip["name"],
            "size": size_str(mac_uni_zip.get("size", 0)),
            "url": mac_uni_zip["browser_download_url"],
        })
    elif mac_any_zip:
        downloads.append({
            "label": "下載 Mac 版",
            "hint": "解壓後打開即可",
            "os": "mac",
            "primary": True,
            "file": mac_any_zip["name"],
            "size": size_str(mac_any_zip.get("size", 0)),
            "url": mac_any_zip["browser_download_url"],
        })

    if mac_arm_dmg and mac_arm_dmg != mac_uni_dmg and mac_arm_dmg != mac_any_dmg:
        downloads.append({
            "label": "Mac (M1–M4)",
            "hint": "Apple Silicon 專用",
            "os": "mac",
            "primary": False,
            "file": mac_arm_dmg["name"],
            "size": size_str(mac_arm_dmg.get("size", 0)),
            "url": mac_arm_dmg["browser_download_url"],
        })
    if mac_x64_dmg and mac_x64_dmg != mac_uni_dmg and mac_x64_dmg != mac_any_dmg:
        downloads.append({
            "label": "Mac (Intel)",
            "hint": "舊款 Intel Mac 專用",
            "os": "mac",
            "primary": False,
            "file": mac_x64_dmg["name"],
            "size": size_str(mac_x64_dmg.get("size", 0)),
            "url": mac_x64_dmg["browser_download_url"],
        })

    if win_exe:
        downloads.append({
            "label": "下載 Windows 版",
            "hint": "免安裝，點兩下直接開",
            "os": "win",
            "primary": True,
            "file": win_exe["name"],
            "size": size_str(win_exe.get("size", 0)),
            "url": win_exe["browser_download_url"],
        })
        if win_light_exe:
            downloads.append({
                "label": "Windows 輕量版",
                "hint": "需已安裝 .NET 8，檔案最小",
                "os": "win",
                "primary": False,
                "file": win_light_exe["name"],
                "size": size_str(win_light_exe.get("size", 0)),
                "url": win_light_exe["browser_download_url"],
            })
    elif win_msi:
        downloads.append({
            "label": "下載 Windows 版",
            "hint": "點兩下安裝",
            "os": "win",
            "primary": True,
            "file": win_msi["name"],
            "size": size_str(win_msi.get("size", 0)),
            "url": win_msi["browser_download_url"],
        })

    # Windows 只有 .zip 時：x64 為主，ARM64 為輔
    if not win_exe and not win_msi:
        for keys, label, hint, primary in (
            (("x86_64", "x64"), "下載 Windows 版", "解壓縮後直接開", True),
            (("arm64",), "Windows (ARM)", "ARM 處理器專用", False),
        ):
            z = next((a for a in assets if a["name"].lower().endswith(".zip") and "windows" in a["name"].lower()
                      and any(k in a["name"].lower() for k in keys)), None)
            if z:
                downloads.append({
                    "label": label, "hint": hint, "os": "win", "primary": primary, "file": z["name"],
                    "size": size_str(z.get("size", 0)), "url": z["browser_download_url"],
                })

    if not downloads and any_zip:
        is_mac_only = default_platforms == ["macOS"]
        downloads.append({
            "label": "下載 Mac 版" if is_mac_only else "下載壓縮檔",
            "hint": "解壓後打開即可" if is_mac_only else "解壓縮即可使用",
            "os": "mac" if is_mac_only else "zip",
            "primary": True,
            "file": any_zip["name"],
            "size": size_str(any_zip.get("size", 0)),
            "url": any_zip["browser_download_url"],
        })

    return downloads


def guess_category(repo: dict, has_downloads: bool) -> str:
    text = f"{repo.get('name', '')} {repo.get('description') or ''}".lower()
    if any(k in text for k in ("game", "遊戲", "kart", "adventure", "rpg", "meadow", "isles", "monopoly")):
        return "game"
    if has_downloads:
        return "desktop"
    if repo.get("has_pages"):
        return "web"
    return "desktop"


# 給一般人看的白話標題、分組、縮圖和流程，原樣帶到頁面
def plain_fields(src: dict) -> dict:
    return {
        "plain": src.get("plain", ""), "group": src.get("group", ""), "groupOrder": src.get("groupOrder", 0),
        "before": src.get("before", ""), "after": src.get("after", ""), "steps": src.get("steps", []), "thumb": src.get("thumb"), "usedBy": src.get("usedBy", ""), "role": src.get("role", ""),
    }


# 首頁「最新」用：版本號或下載檔有變，就記下時間。只改說明文件不算改版
def news_key(app: dict, src: dict) -> tuple[str, str]:
    users = (app.get("story") or {}).get("users") or ""
    found = re.search(r"v?\d+(?:\.\d+)+|v\d+", users)
    files = sorted(d["url"] for d in app.get("downloads") or [])
    name_ver = next((m.group() for f in files if (m := re.search(r"v?\d+(?:\.\d+)+", f.rsplit("/", 1)[-1]))), "")
    ver = app.get("version") or (found.group() if found else "") or name_ver
    return "|".join(x for x in [ver, src.get("newDate", ""), *files] if x), ver


def add_news(apps: list[dict], catalog: dict, previous: list[dict], published: dict, now: str) -> None:
    sources = {**{x["id"]: x for x in catalog.get("extras", [])}, **catalog.get("overrides", {})}
    before = {a["repo"]: a.get("news") for a in previous}
    for app in apps:
        key, ver = news_key(app, sources.get(app["repo"], {}))
        old = before.get(app["repo"])
        if app["repo"] not in before:
            app["news"] = {"at": now, "kind": "add", "ver": ver, "key": key}
        elif old and (old["key"] == key or not key):
            app["news"] = old  # 沒變；或 GitHub 暫時查不到版本，沿用舊的
        else:
            app["news"] = {"at": published.get(app["repo"]) or now, "kind": "update", "ver": ver, "key": key}


def extra_apps(catalog: dict) -> list[dict]:
    return [{
        "repo": x["id"], "name": x["displayName"], "emoji": x.get("emoji", "☁️"), "icon": x.get("icon"),
        "category": x.get("category", "cloud"), "featured": False, "order": x.get("order", 100),
        "tagline": x.get("tagline", ""), "audience": x.get("audience", ""), "highlights": x.get("highlights", []),
        "platforms": x.get("platforms", []), "minOS": x.get("minOS", {}), "demo": bool(x.get("demo")), "version": None, "updatedAt": "", "downloads": x.get("downloads", []),
        "websiteUrl": x.get("websiteUrl"), "liveUrl": x.get("liveUrl"), "liveNote": x.get("liveNote", ""),
        **({"liveLabel": x["liveLabel"]} if x.get("liveLabel") else {}),
        "releaseUrl": None, "repoUrl": None, "isNew": False, "story": x.get("story"), "shot": x.get("shot"),
        "case": x.get("case", ""), "caseOrder": x.get("caseOrder", 0), **plain_fields(x),
    } for x in catalog.get("extras", [])]


def main():
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    owner = catalog.get("owner", "mic1491")
    hidden = set(catalog.get("hidden", []))
    overrides = catalog.get("overrides", {})
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")

    repos = api_get(f"https://api.github.com/users/{owner}/repos?per_page=100&type=public&sort=pushed", token)
    if not isinstance(repos, list):
        print("Failed to fetch repos list", file=sys.stderr)
        sys.exit(1)

    try:
        previous = json.loads(OUT_PATH.read_text(encoding="utf-8")).get("apps", [])
    except (OSError, ValueError):
        previous = []
    published = {}

    apps = []
    for repo in repos:
        name = repo["name"]
        if repo.get("fork") or repo.get("archived") or repo.get("private"):
            continue
        if name in hidden:
            continue

        ov = overrides.get(name, {})
        if ov.get("hidden"):
            continue

        rel = api_get(f"https://api.github.com/repos/{owner}/{name}/releases/latest", token)
        # 測試版（prerelease）不會出現在 latest，只有 catalog 標明 allowPrerelease 的才採用
        if not rel and ov.get("allowPrerelease"):
            rels = api_get(f"https://api.github.com/repos/{owner}/{name}/releases?per_page=5", token) or []
            rel = next((r for r in rels if not r.get("draft")), None)
        version = None
        release_url = None
        published_at = None
        downloads = []

        if rel and isinstance(rel, dict) and rel.get("tag_name"):
            version = rel["tag_name"]
            release_url = rel.get("html_url")
            published_at = rel.get("published_at")
            published[name] = published_at
            downloads = pick_downloads(rel.get("assets") or [], name, ov.get("platforms"))

        # 最新版沒有某個平台的檔案時，補上 catalog 指定的舊版；之後新版有了就自動不用
        have = {d["os"] for d in downloads}
        downloads += [d for d in ov.get("fallbackDownloads", []) if d["os"] not in have]

        tagline = ov.get("tagline") or (repo.get("description") or "").strip()
        if not tagline:
            tagline = extract_readme_summary(owner, name, token) or "由 Matt 開發的實用免費工具。"

        website_url = ov.get("websiteUrl") or (repo.get("homepage") or "").strip() or None
        if not website_url and repo.get("has_pages"):
            website_url = f"https://{owner}.github.io/{name}/"

        category = ov.get("category") or guess_category(repo, bool(downloads))

        platforms = ov.get("platforms")
        if not platforms:
            platforms = []
            if any(d["os"] == "mac" for d in downloads):
                platforms.append("macOS")
            if any(d["os"] == "win" for d in downloads):
                platforms.append("Windows")
            if not platforms and website_url:
                platforms.append("網頁遊戲" if category == "game" else "網頁工具")

        updated_date = (published_at or repo.get("pushed_at") or "")[:10]

        apps.append({
            "repo": name,
            "name": ov.get("displayName", name),
            "emoji": ov.get("emoji", "📦" if category == "desktop" else ("🎮" if category == "game" else "🌐")),
            "icon": ov.get("icon"),
            "category": category,
            "featured": bool(ov.get("featured", False)),
            "order": ov.get("order", 100),
            "tagline": tagline,
            "short": ov.get("short", ""),
            "audience": ov.get("audience", ""),
            "highlights": ov.get("highlights", []),
            "platforms": platforms,
            "minOS": ov.get("minOS", {}),
            "version": version,
            "updatedAt": updated_date,
            "downloads": downloads,
            "websiteUrl": website_url,
            "releaseUrl": release_url,
            "repoUrl": repo["html_url"],
            "isNew": name not in overrides,
            "demo": bool(ov.get("demo")),
            "liveUrl": ov.get("liveUrl"),
            "liveLabel": ov.get("liveLabel", ""),
            "liveNote": ov.get("liveNote", ""),
            "story": ov.get("story"),
            "shot": ov.get("shot"),
            **plain_fields(ov),
        })

    # 沒有公開 repo 的雲端 / GAS 系統：直接用 catalog.json 的 extras
    # 私人 repo 先用 extras 放介紹卡；之後改公開、已自動同步的，就不再重複放
    synced = {a["repo"] for a in apps}
    apps.extend(x for x in extra_apps(catalog) if x["repo"] not in synced)

    apps.sort(key=lambda a: (a["order"], a["updatedAt"] == "", a["name"].lower()))

    add_news(apps, catalog, previous, published, datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))

    payload = {
        "owner": owner,
        "syncedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": len(apps),
        "apps": apps,
    }

    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(apps)} apps to {OUT_PATH}")


if __name__ == "__main__":
    main()
