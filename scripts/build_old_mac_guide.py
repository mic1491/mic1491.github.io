#!/usr/bin/env python3
"""產生「舊 Mac 升級 macOS」教學：python3 scripts/build_old_mac_guide.py
共通步驟只寫一份，機型不同的地方放在 MODELS，避免改了這頁忘了那頁。"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "apps" / "guides" / "old-mac"
CHECKED = "2026-12-25"
D = "https://dortania.github.io/OpenCore-Legacy-Patcher/"
REL = "https://github.com/dortania/OpenCore-Legacy-Patcher/releases"


def a(url, text):
    return f'<a href="{url}" target="_blank" rel="noopener">{text}</a>'


def ol(*items):
    return "<ol>" + "".join(f"<li>{i}</li>" for i in items) + "</ol>"


def checks(*items):
    return '<ul class="todo">' + "".join(f"<li><label><input type=\"checkbox\"><span>{i}</span></label></li>" for i in items) + "</ul>"


def note(text, kind=""):
    return f'<p class="note {kind}">{text}</p>'


def figs(*items):
    body = "".join(f'<figure><a href="../img/{f}.jpg"><img src="../img/{f}.jpg" alt="{alt}" loading="lazy"></a><figcaption>{cap}</figcaption></figure>' for f, alt, cap in items)
    return f'<div class="figs">{body}</div>'


def qa(*items):
    return "".join(f"<details><summary>{q}</summary><p>{t}</p></details>" for q, t in items)


def table(head, rows):
    th = "".join(f"<th>{h}</th>" for h in head)
    tr = "".join("<tr>" + "".join(f'<td data-h="{head[i]}">{c}</td>' for i, c in enumerate(r)) + "</tr>" for r in rows)
    return f'<table><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'


FLOW = '<p class="flow"><b>按住 Option 開機</b><i>→</i><b>USB 的 EFI Boot</b><i>→</i><b>Install macOS</b></p>'
TAHOE = ("<strong>不要升級到 macOS Tahoe 26。</strong>看到「升級到 macOS Tahoe」或「Upgrade Now」都不要按。"
         f"查證日期 {CHECKED}：{a(REL, 'OCLP 正式版')}是 2.5.1，支援 Tahoe 的 3.0 還在測試版。升上去可能沒有顯示加速或無線網路。")

def video(vid, tag, title, text):
    return (f'<article class="video"><iframe src="https://www.youtube-nocookie.com/embed/{vid}" title="{title}" loading="lazy" '
            'referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>'
            f'<h3><small>{tag}</small>{title}</h3><p>{text}</p><p>{a("https://youtu.be/" + vid, "播不出來？到 YouTube 看 ↗")}</p></article>')


V_FULL = ("Lnr0bWswBdo", "建議先看", "完整安裝流程（一刀未剪版）")
V_DISK = ("iPASE9KPjD4", "進桌面後看", "把開機檔安裝到內部硬碟")
V_BOOT = ("cfpvIxjr-6w", "1 分鐘快速版", "把開機檔安裝到硬碟（新手流程）")


def videos(m, full="", disk=""):
    return (video(*V_FULL, full or "從 OCLP 開機、進入安裝程式、選磁碟，到安裝期間多次重新啟動，整個流程看一次。選單名稱可能因 Mac 型號和 macOS 版本略有不同。")
            + video(*V_DISK, disk or "Mac 還進得了 macOS 時用。把 OpenCore 安裝到內部磁碟的 EFI，做完才能拔掉安裝 USB 正常開機。")
            + video(*V_BOOT, "同一個步驟的短版，忘記要按哪裡時看這支。原本的系統還能開機，也可以在安裝前先做；官方文件是裝完 macOS 再做。不管哪一種，都要選內建硬碟，不要選到 USB 安裝碟。"))


def ch_video(m):
    return ("<p>先看「完整安裝流程」了解全貌；進入桌面後，再看「把開機檔安裝到內部硬碟」完成收尾。可以暫停、倒回重看，不用跟著影片搶速度。</p>"
            + videos(m, m.get("v_full", ""), m.get("v_disk", ""))
            + note(f"<strong>影片是通用示範。</strong>機型（Target Model）、系統版本和 Root Patch 要照這份 {m['name']} 的說明。USB 已經做好的話，不用跟著影片重做或格式化，從按 Option 開機那段開始看。畫面和你的電腦不一樣時，先不要亂選，回來看「安裝 macOS」和「問題與救援」。"))


def see_video(text):
    return f'<p><a class="see" href="#video">▶ {text}</a></p>'


PICK = table(["畫面階段", "要選哪一個"], [
    ["第一次開始安裝", "Install macOS（USB 安裝程式）"],
    ["安裝中重新啟動", "macOS Installer，或有安裝標記的內部磁碟"],
    ["已經看過歡迎設定畫面", "Macintosh HD，或你的內部系統磁碟"]])

AUTO_OFF = (note("<strong>剛進桌面時很卡、Wi-Fi 或藍牙不能用，都可能發生。</strong>先不要重灌，做完 Root Patch 再判斷。") + "<h3>先關閉自動更新</h3>" + ol(
    "剛進桌面先不要連 Wi-Fi。Root Patch 需要下載時，優先接網路線，或用手機的 USB 分享網路；都沒有，就先做完下面兩步再暫時開 Wi-Fi。",
    "打開「系統設定 → 一般 → 軟體更新」，按「自動更新」旁的 ⓘ。Monterey 在「系統偏好設定 → 軟體更新 → 進階」。",
    "把檢查更新、下載更新、安裝 macOS 更新、安全性回應與系統檔案全部關閉，Beta 版更新也設為關閉。")
    + figs(("wifi-off", "關閉 Wi-Fi 示意圖", "步驟 1：先關 Wi-Fi"), ("update-path", "自動更新設定的位置", "步驟 2：找到自動更新"), ("update-off", "所有自動更新開關都關閉", "步驟 3：全部關掉，按「完成」"))
    + note("關閉安全性回應會讓安全修補變慢，所以要記得定期自己檢查更新。Sequoia 15.4 之後，每次更新完可能又會提示開啟，要再確認一次。"))


def ch_prepare(m):
    items = ["重要資料已備份，而且確認打得開。不要拿唯一的備份碟來做安裝 USB。",
             f"安裝 USB 已做好，OpenCore 的 Target Model 是 <strong>{m['id']}</strong>，macOS 版本也是你要裝的版本。還沒做的話，看{a(D + 'INSTALLER.html', '官方製作步驟')}。",
             f"從{a(REL, '官方 Releases')}下載 OpenCore-Patcher.pkg，先存一份在沒有網路也打得開的地方。",
             "記下目標磁碟的名稱和容量，拔掉用不到的外接硬碟。"] + m["prepare"]
    return "<p>都打勾再開始，會順很多。</p>" + checks(*items) + m.get("prepare_note", "")


def ch_install(m):
    return (see_video("邊看影片邊做：完整安裝流程") + FLOW + m.get("install_note", "") + ol(
        f"{m.get('plug', '關機，插上安裝 USB。')}按下電源鍵後立刻按住 Option（⌥），看到磁碟圖示再放開，選 USB 的 <strong>EFI Boot</strong>。",
        "進入 OpenCore 選單後，選 <strong>Install macOS</strong>。第一次載入可能要幾分鐘。",
        "<strong>保留資料升級（建議）：</strong>不要開磁碟工具、不要按清除，直接選「安裝 macOS」和原本的系統磁碟。",
        "<strong>全新安裝（會刪除資料）：</strong>只有備份好、確定要清除時才做。磁碟工具 →「顯示所有裝置」→ 依名稱和容量選目標磁碟最上層 → 清除為 APFS、GUID 分割區配置表。" + m.get("erase", ""),
        "開始安裝，大約 45–120 分鐘，會重新開機好幾次。進度條停住、短暫黑畫面多半正常，不要斷電、闔上筆電或強制關機。",
        "看到國家、鍵盤、帳號的設定畫面，就快完成了。先不要開 FileVault，也不要馬上更新系統。")
        + note("沒辦法百分之百確認是哪顆磁碟時，不要按「清除」。", "bad")
        + figs(("efi-boot", "Mac 開機磁碟選單，選取 EFI Boot", "① 按住 Option，選有 OpenCore 圖示的 EFI Boot"),
               ("opencore", "OpenCore 選單，選取安裝程式", "② OpenCore 選單，第一次選 Install macOS"))
        + "<h3>重新開機後要選哪一個？</h3><p>最容易卡在這裡。每次都先進 <strong>EFI Boot</strong>，再看現在到哪個階段：</p>" + PICK
        + figs(("installer", "OpenCore 選單，選取 macOS Installer", "安裝途中改選 macOS Installer"))
        + note("又回到選語言的畫面，代表選回 USB 的安裝程式了。重新開機 → EFI Boot → 改選 macOS Installer。"))


def ch_patch(m):
    return (AUTO_OFF + "<h3>再做 Root Patch</h3><p>Root Patch 會補回 Apple 拿掉的顯示和無線驅動。</p>" + ol(
        "跳出 OCLP 修補提示，就照提示做。沒跳出來，到「應用程式」打開 OpenCore-Patcher；找不到就用先前存好的 OpenCore-Patcher.pkg 安裝。",
        "選 <strong>Post-Install Root Patch</strong>，看它列出哪些項目。",
        "需要修補就按 <strong>Start Root Patching</strong>，輸入管理員密碼，完成後重新開機。顯示已經修補好就不用重做。",
        "如果第一次只修好 Wi-Fi，連上網路後再做一次，把剩下的補完。")
        + figs(("patch-ask", "OCLP 詢問是否安裝 Root Patch", "有跳出提示，照畫面做"),
               ("patch-list", "OCLP 列出可用的修補項目", "沒跳出，就看列出的項目"),
               ("patch-done", "OCLP 修補完成畫面", "看到完成後重新開機"))
        + f"<h3>{m['name']} 要注意</h3><ul>" + "".join(f"<li>{x}</li>" for x in m["patch"]) + "</ul>"
        + note("安全設定（SIP）照 OCLP 決定的就好，修補後不要自己強制全部打開。修補失敗先記下錯誤訊息和系統版本，不要一直重試。"))


def ch_internal(m):
    return (see_video("看影片：把開機檔安裝到內部硬碟") + f"<p>這一步做完，拔掉 USB 才能開機。它和 Root Patch 是兩件事，都要做。</p>" + ol(
        f"打開 OCLP，確認機型是 <strong>{m['id']}</strong>，選 <strong>Build and Install OpenCore</strong>。",
        "依名稱和容量選<strong>內部磁碟</strong>，再選它的 <strong>EFI</strong>。不要選到 USB，也不要只看 disk 編號。",
        "重新開機按住 Option，選內部的 EFI Boot，再選 macOS。",
        "關機、拔掉 USB，再開一次。進得去就完成了。USB 貼好標籤留著，以後救援用。")
        + figs(("main-menu", "OCLP 主畫面", "① 選 Build and Install OpenCore"), ("disk", "OCLP 選擇磁碟", "② 選內部磁碟（圖中是範例）"), ("efi", "OCLP 選擇 EFI 分割區", "③ 選 EFI")))


def ch_verify(m):
    return "<p>不要只看 OCLP 說「已完成」，實際用一次才算數。</p>" + checks(*m["verify"], "拔掉 USB，關機再開機，仍然進得去。", "備份和救援 USB 都還在。") + m.get("verify_note", "")


def ch_update(m):
    return note(TAHOE, "bad") + "<p>OCLP 官方也建議停用自動更新。之後要更新時，照這個順序：</p>" + ol(
        "先備份，救援 USB 放手邊。",
        f"到{a(REL, 'OCLP 官方 Releases')}確認支援你要裝的那個小版本。不裝 Beta。",
        "先更新 OCLP，再重新把 OpenCore 裝到內部磁碟，重新開機確認正常。",
        "手動安裝同一個大版本的小更新。" + m.get("update_note", ""),
        "更新可能會移除 Root Patch。重新修補、重新開機，再驗收一次。",
        "回去確認自動更新還是關閉的。") + note("更新 OCLP App、更新內部磁碟的 OpenCore、重做 Root Patch 是三件事，只更新 App 不算完成。") + f"<p>官方說明：{a(D + 'UPDATE.html', '更新流程')}、{a(D + 'FAQ.html', '常見問題')}</p>"


def ch_rescue(m):
    base = [
        ("拔掉 USB 就不能開機", "插回 USB → EFI Boot → 進入 macOS → 重做「內部磁碟開機」，這次確認選的是內部磁碟的 EFI。不用清除磁碟，也不用重裝。"),
        ("看不到 EFI Boot", "關機，重插 USB、換一個插孔，用有線鍵盤按 Option。還是沒有，可能是 USB 只有安裝程式、沒裝 OpenCore，要用能開機的 Mac 重做。"),
        ("選了 EFI Boot 之後黑畫面", "先等 3–5 分鐘，檢查螢幕的輸入來源。仍然沒畫面就關機，不要在看不到的情況下亂按。"),
        ("出現禁止符號，或一直重開機", f"確認是從 EFI Boot 進去，而且 USB 是用 {m['id']} 做的。都對的話，換一支 USB 重做。"),
        ("安裝一直回到第一頁", "代表又選到 USB 的 Install macOS。重新開機 → EFI Boot → 改選 macOS Installer 或內部磁碟。"),
        ("鍵盤或滑鼠突然沒反應", "改用有線的，換另一個內建 USB 孔，等 10 秒再試。"),
        ("藍牙怪怪的", "先重新開機，確認 Root Patch 和內部 OpenCore 都已更新，再把那個裝置移除、重新配對。不要照抄其他機型重置 NVRAM 的做法，重置後可能要重新選 EFI Boot。"),
        ("OCLP 顯示 Root Volume Dirty", f"先照{a(D + 'TROUBLESHOOT-MISC.html', '官方說明')}清除待處理的更新，或還原修補，不要強制覆寫。"),
        ("進桌面後畫面很卡", "通常是 Root Patch 還沒做完。接上網路 → OCLP → Post-Install Root Patch → 重新開機。"),
        ("Root Patch 失敗，或沒有網路", "接網路線，確認日期時間正確，也確認這個 macOS 小版本 OCLP 有支援。記下完整錯誤訊息，不要套用別台 Mac 的設定。"),
        ("怎麼進入正確的 Recovery", "先從 EFI Boot 進 OpenCore，按空白鍵顯示更多選項，再選對應的 Recovery。直接按 Command-R 可能會進到 Apple 原廠的復原環境，不適用這裡。"),
        ("Root Patch 後卡住，進不了桌面", f"還進得了桌面，就用 OCLP 的 Revert Root Patches。進不去，就經 OpenCore 進 Recovery，照{a(D + 'TROUBLESHOOT-MISC.html', '官方步驟')}還原。磁碟名稱每台不同，不要照抄別人的刪除指令。"),
    ]
    return qa(*(m.get("rescue", []) + base)) + note("聞到焦味、看到火花、硬碟發出規律撞擊聲，或無法確認要清除哪顆磁碟：立刻停下來，不要繼續。", "bad")


def ch_sources(m):
    return "<ul>" + "".join(f"<li>{a(u, t)}</li>" for t, u in m["sources"] + [
        ("OCLP：支援機型", D + "MODELS.html"), ("OCLP：開機與安裝", D + "BOOT.html"), ("OCLP：安裝後設定與 Root Patch", D + "POST-INSTALL.html"),
        ("OCLP：硬體問題", D + "TROUBLESHOOT-HARDWARE.html"), ("OCLP：正式版本", REL)]) + "</ul>" + (
        f"<p>機型資料核對：{m['date']}。OCLP 版本查證：{CHECKED}。這份教學依官方文件整理，沒有逐一用實機測過每個版本。</p>"
        f"<p>畫面圖片取自 OCLP 官方文件，© Dhinak G、Mykola Grymalyuk 與貢獻者，{a('https://github.com/dortania/OpenCore-Legacy-Patcher/blob/main/LICENSE.txt', '授權條款')}。OCLP 是社群專案，不是 Apple 官方支援。</p>")


VERIFY_LAPTOP = ["Wi-Fi 連得上，網頁真的打得開。", "藍牙能配對滑鼠或耳機，聲音正常。", "視窗動畫順、亮度可調，外接螢幕正常。", "鍵盤、觸控板、喇叭、相機、USB 正常。", "闔上螢幕睡眠後，叫得醒。"]
VERIFY_IMAC = ["視窗動畫順、影片能播、亮度可調。", "網路線和 Wi-Fi 都連得上，睡眠後會自動連回來。", "藍牙鍵盤、滑鼠和聲音正常。", "睡眠後叫得醒。", "工作要用的軟體都打開試過。"]
LEGACY = "可以安裝，不代表所有 App 和圖形功能都跟新 Mac 一樣。這台如果是主要工作機，先用備用磁碟試。"
HASWELL_ROWS = lambda gpu: [
    ["Big Sur 11", "Apple 原生支援，不需要 OCLP。"],
    ["Monterey 12", f"需要 OCLP。{gpu} 在這版不用顯示修補，其他以 OCLP 偵測為準。"],
    ["Ventura 13", "需要 OCLP，顯示要 Root Patch。"],
    ["Sonoma 14", "需要 OCLP，顯示要修補，無線也要檢查。"],
    ["Sequoia 15", "需要 OCLP，顯示要修補，還要下載對應的 MetallibSupportPkg，先準備好網路。"],
    ["Tahoe 26／Beta", "不在這份教學範圍，不要升級。"]]
HASWELL_PATCH = ["Ventura 起，顯示一定要修補；Sonoma 起，無線也要一起檢查。",
                 "Sequoia 還需要跟系統版本相符的 MetallibSupportPkg，讓 OCLP 自己下載，不要拿別版檔案代替。",
                 "看得到 Wi-Fi 圖示不代表驅動正常，要真的連上網才算。"]
IMAC_STORAGE = ("<p>先在磁碟工具按「顯示所有裝置」，看清楚是單一磁碟、完整的 Fusion Drive，還是已經拆開的兩顆。</p>"
                "<ul><li>完整的 Fusion Drive 要保留資料：選原本的系統磁碟，<strong>不要</strong>分別清除 SSD 和硬碟。</li>"
                "<li>已經拆開、報錯或讀不到：先備份，處理好磁碟再安裝。</li>"
                "<li>重建 Fusion Drive 會刪除資料，也修不好顯示或 Wi-Fi，不要當成排錯方法。</li>"
                "<li>外接 SSD 測試，也要用同一台機型的 OpenCore 開機。</li></ul>")
IMAC_SRC = [("Apple：辨識 iMac 機型", "https://support.apple.com/en-gb/108054"), ("OCLP：Sequoia 支援與限制", D + "SEQUOIA-DROP.html")]
IMAC_FAQ = [("需要看 MacPro5,1 的顯示卡或 BootROM 說明嗎？", "不用。iMac 用 Apple 原生系統更新韌體就好，OCLP 會依正確的機型建立設定。")]
IMAC_AI = "Apple Intelligence 和 iPhone 鏡像輸出需要的硬體，這台沒有，裝了 OCLP 也不能用。"
IMAC_WIFI = "Sonoma 起舊的 Broadcom 無線驅動被移除，要有心理準備需要無線修補。"

MODELS = [
    dict(slug="macbookair62", q_plug="筆電要一直接著充電器。", q_warn="修補要下載檔案。裝 Sequoia 15 的話，網路先準備好，Wi-Fi 可能要修補後才能用。", id="MacBookAir6,2", name="MacBook Air 13 吋", year="2013 年中／2014 年初", native="Big Sur 11", date="2026-09-09",
         check="<p>機型識別碼必須是 <strong>MacBookAir6,2</strong>，也就是 13 吋的 2013 年中與 2014 年初款。11 吋的 MacBookAir6,1 不能混用。</p><p>這份以原廠 Intel HD Graphics 5000 為準。換過零件的話，以 OCLP 偵測到的為準。</p>",
         version=table(["系統", "這台要注意"], HASWELL_ROWS("HD 5000")) + note(LEGACY),
         prepare=["接上充電器。", "準備 USB 或 Thunderbolt 網路轉接器，修補前 Wi-Fi 可能不能用。"], patch=HASWELL_PATCH, verify=VERIFY_LAPTOP,
         sources=[("Apple：辨識 MacBook Air", "https://support.apple.com/en-ie/102869"), ("OCLP：Sequoia 注意事項", D + "SEQUOIA-DROP.html"), ("OCLP：Sonoma 注意事項", D + "SONOMA-DROP.html")]),
    dict(slug="macbook91", q_plug="要用能同時充電的 USB-C 轉接器。", q_warn="只有一個 USB-C 孔，轉接器要能一邊充電、一邊接 USB。想要最穩，就留在 Monterey 12，不用裝 OCLP。", id="MacBook9,1", name="MacBook 12 吋", year="2016 年初", native="Monterey 12", date="2026-10-13",
         check="<p>機型識別碼必須是 <strong>MacBook9,1</strong>（Retina 12 吋，2016 年初）。2015 年的 MacBook8,1、2017 年的 MacBook10,1、MacBookAir9,1 都是不同機型。</p><p>這台只有<strong>一個 USB-C 孔</strong>，充電、USB、螢幕都靠它，也沒有網路孔。轉接器是安裝前一定要準備的東西。</p>"
               "<h3>現在就開不了機？先不要清除磁碟</h3><p>只要通得了電、按 Option 看得到選單，就可以先用 USB 的 EFI Boot 進去。能進原本的系統，先備份；確定要重裝，再選 Install macOS。完全沒電、沒畫面，要先檢查充電器、USB-C 孔和電池。</p>",
         version=table(["系統", "這台要注意"], [["Monterey 12", "Apple 原生支援。想要最穩，就留在這版。"], ["Ventura 13", "需要 OCLP，Intel HD 515 要顯示修補。"], ["Sonoma 14", "需要 OCLP，顯示和無線都要修補。"], ["Sequoia 15", "同樣要顯示和無線修補。記憶體只有 8 GB，先在備用磁碟試速度。"], ["Tahoe 26／Beta", "不在這份教學範圍，不要升級。"]]) + note(LEGACY),
         prepare=["USB-C 多埠轉接器能<strong>一邊充電、一邊接 USB</strong>，而且在目前的系統試過很穩。", "準備相容的 USB-C 網路轉接器，修補前 Wi-Fi 可能不能用。", "電池狀況正常。", "有開 FileVault 的話，先確認復原金鑰還在。"],
         prepare_note=note("不要用不能充電的普通轉接頭。安裝要很久，中途沒電會很麻煩。", "bad"),
         plug="接好充電、轉接器和安裝 USB，過程中都不要動。", install_note=note("內建鍵盤或觸控板沒反應時，先檢查 USB 是不是用 MacBook9,1 做的。不要套用 2008–2010 年 Mac 接 USB Hub 的解法。"),
         patch=["Ventura 起，應該會看到 Intel Skylake 顯示修補。", "Sonoma 起，還會有 Modern Wireless 無線修補。", "動畫很慢、半透明效果怪怪的、亮度不能調，都是顯示修補還沒完成的樣子。"],
         verify=VERIFY_LAPTOP + ["接電和用電池各測一次。"], update_note="更新時要一直接著電源。",
         v_full="從 OCLP 開機、進入安裝程式、選磁碟，到安裝期間多次重新啟動的順序。這台安裝時，USB-C 多埠轉接器要一直接著電源。", v_disk="把 OpenCore 安裝到內部 SSD 的 EFI，做完才能拔掉安裝 USB 開機。選磁碟時，一定要確認是這台的內部 SSD。",
         rescue=[("Wi-Fi 壞了，Root Patch 又需要網路", "用 USB-C 網路轉接器，或先在另一台電腦下載官方 OCLP 套件。不要從來路不明的網站抓驅動。"), ("看不到 USB 裡的安裝程式", "關機後重插轉接器和 USB，確認轉接器在開機前就有供電。")],
         sources=[("Apple：辨識 MacBook", "https://support.apple.com/en-gb/103257"), ("Apple：2016 年初技術規格", "https://support.apple.com/en-gb/112033"), ("OCLP：Ventura 注意事項", D + "VENTURA-DROP.html")]),
    dict(slug="macbookpro111", q_plug="筆電要一直接著充電器。", q_warn="修補要下載檔案。裝 Sequoia 15 的話，網路先準備好，Wi-Fi 可能要修補後才能用。", id="MacBookPro11,1", name="MacBook Pro 13 吋", year="2013 年底／2014 年中", native="Big Sur 11", date="2026-09-20",
         check="<p>機型識別碼必須是 <strong>MacBookPro11,1</strong>，也就是 Retina 13 吋的 2013 年底與 2014 年中款。15 吋的 MacBookPro11,2／11,3，還有 2015 年 13 吋的 MacBookPro12,1，都不能混用。</p><p>這份以原廠 Intel Iris 顯示為準。換過零件的話，以 OCLP 偵測到的為準。</p>",
         version=table(["系統", "這台要注意"], HASWELL_ROWS("Intel Iris")) + note(LEGACY),
         prepare=["接上充電器。", "準備 USB 或 Thunderbolt 網路轉接器，修補前 Wi-Fi 可能不能用。"], patch=HASWELL_PATCH, verify=VERIFY_LAPTOP,
         sources=[("Apple：辨識 MacBook Pro", "https://support.apple.com/en-us/108052"), ("OCLP：Sequoia 注意事項", D + "SEQUOIA-DROP.html"), ("OCLP：Sonoma 注意事項", D + "SONOMA-DROP.html")]),
    dict(slug="imac131", q_plug="準備有線鍵盤、滑鼠和網路線。", q_warn="建議先裝 Sonoma 14。有 Fusion Drive 的話，先看「磁碟注意」，不要分開清除兩顆磁碟。", id="iMac13,1", name="iMac 21.5 吋", year="2012 年底", native="Catalina 10.15", date="2026-09-03",
         check="<p>機型識別碼必須是 <strong>iMac13,1</strong>。不要只看年份或外型。</p>" + table(["項目", "原廠規格"], [["螢幕", "21.5 吋，1920 × 1080"], ["處理器", "四核心 Core i5 2.7／2.9 GHz，可選 i7 3.1 GHz"], ["顯示卡", "NVIDIA GT 640M／650M，512 MB"], ["記憶體", "8 GB，可選 16 GB"], ["無線", "802.11n Wi-Fi、藍牙 4.0"], ["磁碟", "1 TB 硬碟，部分是 Fusion Drive"]]),
         version="<p><strong>建議先從 Sonoma 14 試起。</strong>真的有 App 需要 Sequoia 15，再往上測。顯示記憶體只有 512 MB，不適合太重的圖形工作。</p>" + note("這是這份教學的建議，不是官方指定的最佳版本。Ventura 13 起這台屬於 Legacy Metal，部分 App 可能不相容。" + IMAC_AI) + note("<strong>Monterey 12 也要做顯示修補。</strong>NVIDIA Kepler 從 Monterey 起就沒有原生加速，不能因為版本低於 13 就跳過。"),
         prepare=["先把 Catalina 10.15 的更新全部裝完，順便更新韌體。", "準備有線鍵盤、滑鼠和網路線。"], erase=" Fusion Drive 先看「磁碟注意」。",
         patch=["Monterey 12 起就需要 NVIDIA Kepler 顯示修補。", IMAC_WIFI, "AirDrop、接力不保證全部能用。藍牙有問題，不等於一定要換網卡。"],
         storage="<p>原廠 5400 轉硬碟很慢，常常是卡頓的主因。先用外接 USB 3 SSD 試；要換內部 SSD，請找熟悉薄型 iMac 的人，螢幕是黏住的，不要自己硬拆。</p>" + IMAC_STORAGE,
         verify=VERIFY_IMAC, rescue=IMAC_FAQ, sources=[("Apple：iMac 2012 年底技術規格", "https://support.apple.com/en-ie/112435"), ("OCLP：Monterey 顯示支援", D + "MONTEREY-DROP.html")] + IMAC_SRC),
    dict(slug="imac171", q_plug="準備有線鍵盤、滑鼠和網路線。", q_warn="有 SSD、記憶體夠，可以裝 Sequoia 15。有 Fusion Drive 的話，先看「磁碟注意」，不要分開清除兩顆磁碟。", id="iMac17,1", name="iMac 5K 27 吋", year="2015 年底", native="Monterey 12", date="2026-09-03",
         check="<p>機型識別碼必須是 <strong>iMac17,1</strong>。不要只看年份或外型。</p>" + table(["項目", "原廠規格"], [["螢幕", "27 吋 5K，5120 × 2880"], ["處理器", "四核心 Core i5 3.2／3.3 GHz，可選 i7 4.0 GHz"], ["顯示卡", "AMD R9 M380／M390／M395，可選 M395X"], ["記憶體", "8 GB，四個插槽可自己換"], ["無線", "802.11ac Wi-Fi、藍牙 4.0"], ["磁碟", "硬碟、Fusion Drive 或 SSD"]]),
         version="<p><strong>有 SSD、記憶體夠，可以評估 Sequoia 15。</strong>遇到影響工作的問題，改試 Sonoma 14。想要最少修補，就留在原生的 Monterey 12。</p>" + note("這是這份教學的建議，不是官方指定的最佳版本。Ventura 13 起這台屬於 Legacy Metal，部分 App 可能不相容。" + IMAC_AI),
         prepare=["先把 Monterey 12 的更新全部裝完，順便更新韌體。", "準備有線鍵盤、滑鼠和網路線。"], erase=" Fusion Drive 先看「磁碟注意」。",
         patch=["Ventura 起需要 AMD 顯示修補。5K 畫面有出來，不代表加速已經恢復。", IMAC_WIFI, "AirDrop、接力不保證全部能用。藍牙有問題，不等於一定要換網卡。"],
         storage="<p>Fusion Drive 是 SSD 加硬碟，不能看到有 SSD 就當成全 SSD。還是很慢的話，先檢查硬碟健康和剩餘空間。</p>" + IMAC_STORAGE,
         verify=["5K 解析度正確。"] + VERIFY_IMAC, rescue=[("5K 畫面有出來，動畫還是卡", "確認是從 OpenCore 開機、Root Patch 已完成而且重開過機。不要套用其他年份 5K iMac 的特殊修正。")] + IMAC_FAQ,
         sources=[("Apple：iMac 2015 年底技術規格", "https://support.apple.com/en-ug/112035")] + IMAC_SRC),
    dict(slug="general", q_plug="筆電要一直接著充電器。", q_warn="每台能裝的版本和限制不同，先到「確認機型」查官方清單。", id="你的 Mac 機型", name="其他機型", year="通用流程", native="查官方清單", date=CHECKED,
         check=f"<p>這份是通用流程。先到{a(D + 'MODELS.html', 'OCLP 支援清單')}找到你的機型識別碼，看它原生最高到哪一版、有哪些限制。</p>" + note("步驟大致通用，但 <strong>OpenCore 設定不通用</strong>。USB 上的機型和你的 Mac 不同，就不要繼續，可能會開不了機。", "bad"),
         version=f"<p>先看{a(D + 'MODELS.html', '支援清單')}裡這台有沒有標註限制，再決定版本。主要工作機以穩定為先，不用追最新。</p>" + note(LEGACY),
         prepare=["筆電接上充電器；桌機避開可能停電的時候。", "先把 Apple 原生支援的更新裝完，順便更新韌體。", "準備網路線或網路轉接器，修補時可能要下載檔案。"],
         patch=["需要哪些修補，由機型、硬體和 macOS 版本決定，看 OCLP 列出的項目。", "顯示「No patches required」就可以直接做下一步。"], verify=VERIFY_LAPTOP,
         sources=[("OCLP：製作安裝 USB", D + "INSTALLER.html"), ("Apple：軟體更新設定", "https://support.apple.com/guide/mac-help/software-update-settings-on-mac-mchla7037245/mac")]),
]


def quick(steps, warn):
    """新手版：每步一句話，右邊可以點進去看細節。"""
    items = "".join(f'<li><div><b>{t}</b><span>{d}</span></div><a href="#{ch}" aria-label="{t}，看細節">細節</a></li>' for t, d, ch in steps)
    return ('<p>照順序做就好。哪一步看不懂，再按右邊的「細節」。</p>'
            f'<ol class="quick">{items}</ol>' + note("<strong>這台特別注意：</strong>" + warn) + note("不確定是哪顆磁碟，就<strong>不要按「清除」</strong>，資料會不見。", "bad"))


def ch_quick(m):
    model = "USB 上的機型和你的 Mac 要一樣" if m["slug"] == "general" else f"要是 {m['id']}，USB 也要是這個機型的"
    return quick([
        ("確認機型", f"蘋果 → 關於這台 Mac → 系統報告。{model}。", "check"),
        ("備份，接好電源", "重要資料先存到別的地方。" + m.get("q_plug", ""), "prepare"),
        ("用 USB 開機", "插上 USB，開機馬上按住 Option，選 <strong>EFI Boot</strong>，再選 <strong>Install macOS</strong>。", "install"),
        ("開始安裝", "選「安裝 macOS」和原本的磁碟。要保留資料，就不要按清除。", "install"),
        ("重開機時", "會重開好幾次。每次都選 <strong>EFI Boot</strong> → <strong>macOS Installer</strong>。", "install"),
        ("進桌面後修補", "先關自動更新，再打開 OCLP → <strong>Post-Install Root Patch</strong>，做完重開機。", "patch"),
        ("讓內部磁碟能開機", "OCLP → <strong>Build and Install OpenCore</strong>，選內部磁碟的 EFI，不要選到 USB。", "internal"),
        ("拔掉 USB 試開機", "開得起來就完成了。USB 留著，以後救援用。", "verify"),
    ], m["q_warn"])


def chapters(m):
    out = [("quick", "快速流程", ch_quick(m)), ("check", "確認機型", m["check"]), ("version", "選系統版本", m["version"]), ("video", "教學影片", ch_video(m)), ("prepare", "開始前準備", ch_prepare(m)), ("install", "安裝 macOS", ch_install(m))]
    if m.get("storage"):
        out.insert(5, ("storage", "磁碟注意", m["storage"]))
    return out + [("patch", "進桌面後修補", ch_patch(m)), ("internal", "內部磁碟開機", ch_internal(m)), ("verify", "完成檢查", ch_verify(m)),
                  ("update", "以後怎麼更新", ch_update(m)), ("rescue", "問題與救援", ch_rescue(m)), ("sources", "資料來源", ch_sources(m))]


def macpro():
    """MacPro5,1 流程差很多，內容獨立放在 macpro51.html。"""
    src = (Path(__file__).resolve().parent / "macpro51.html").read_text(encoding="utf-8")
    parts = re.findall(r'<section data-id="(\w+)" data-title="([^"]+)">(.*?)</section>', src, re.S)
    out = [("quick", "快速流程", quick([
        ("確認機型和顯示卡", "要是 MacPro5,1。裝的是 RX 6600，就要先換卡，例如 RX 580。", "warning"),
        ("備份，接好鍵盤滑鼠", "有線鍵盤、滑鼠先接 USB Hub，再接 Mac Pro。網路線也接上。", "prepare"),
        ("檢查 BootROM", "系統報告裡要是 <strong>144.0.0.0.0</strong>，不是就先更新。", "rom"),
        ("用 USB 開機", "開機馬上按住 Option，選 <strong>EFI Boot</strong>，再選 <strong>Install macOS Sequoia</strong>。", "install"),
        ("安裝，中途會重開機", "要保留資料就不要按清除。每次重開都選 <strong>EFI Boot</strong> → <strong>macOS Installer</strong>。", "install"),
        ("進桌面後修補", "先關自動更新，再打開 OCLP → <strong>Post-Install Root Patch</strong>，做完重開機。", "update"),
        ("讓內部磁碟能開機", "OCLP → <strong>Build and Install OpenCore</strong>，選內部磁碟的 EFI，不要選到 USB。", "install"),
        ("拔掉 USB 試開機", "開得起來就完成了。USB 留著，以後救援用。", "done"),
    ], "按 Option 要看得到開機選單才能裝。看不到，多半是顯示卡沒有 Mac 開機畫面，先不要繼續。"))]
    for i, t, b in parts:
        if i == "video":
            b = b.replace("{{VIDEO}}", video("DyhlQjaJi2k", "這台專用", "Prepping for Sequoia, 2010 Mac Pro", "Borderline Obsolete 的英文影片，14:46，沒有中文字幕。下面整理了中文準備重點。"))
            b += "<h3>安裝流程示範</h3>" + videos(None) + note("這三支是通用示範。顯示卡、BootROM 和 USB Hub 的接法，要照這份 Mac Pro 的說明。")
        if i == "install":
            b = see_video("邊看影片邊做") + b
        if i == "trouble":
            out.append(("update", "關閉自動更新", note(TAHOE, "bad") + AUTO_OFF))
        out.append((i, t, b))
    return out


PRO = dict(slug="macpro51", id="MacPro5,1", name="Mac Pro 直立式", year="2010～2012 年", native="Mojave 10.14")
ORDER = [PRO] + MODELS


def tree(cur, chaps, base):
    out = [f'<a class="home{"" if cur else " on"}" href="{base}">選擇機型</a>']
    for m in ORDER:
        title = f'<b>{m["name"]}</b><small>{m["id"] if m["slug"] != "general" else m["year"]}</small>'
        if m is cur:
            items = "".join(f'<li><a href="#{i}" data-ch="{i}">{n}. {t}</a></li>' for n, (i, t, _) in enumerate(chaps, 1))
            out.append(f'<details open><summary>{title}</summary><ol>{items}</ol></details>')
        else:
            out.append(f'<a class="model" href="{base}{m["slug"]}/">{title}</a>')
    return "".join(out)


def ver(name):
    return hashlib.md5((ROOT / name).read_bytes()).hexdigest()[:8]


def page(title, desc, cur, chaps, main, base):
    where = f'{cur["name"]}<span id="where"></span>' if cur else "選擇機型"
    return f'''<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0c2766">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://mic1491.github.io/apps/og.jpg">
<link rel="stylesheet" href="{base}style.css?v={ver("style.css")}">
</head>
<body>
<header><div class="wrap"><a class="back" href="{base}../../">← Matt 的作品</a><strong>舊 Mac 升級 macOS 教學</strong></div></header>
<button class="menu" id="menu" type="button" aria-expanded="false" aria-controls="tree"><span>☰ 目錄</span><em>{where}</em></button>
<div class="wrap layout">
<nav class="tree" id="tree" aria-label="教學目錄">{tree(cur, chaps, base)}</nav>
<main>{main}</main>
</div>
<footer>文件整理：Matt · 非 Apple 或 Dortania 官方網站 · <a href="https://line.me/R/ti/p/@542azjxw" target="_blank" rel="noopener">卡住了？LINE 問我</a></footer>
<script src="{base}script.js?v={ver("script.js")}"></script>
</body>
</html>
'''


def build():
    for m in ORDER:
        ch = macpro() if m is PRO else chapters(m)
        body = f'<div class="title"><h1>{m["name"]}{"" if m["slug"] == "general" else " 升級 macOS"}</h1><p>{m["id"] + "，" if m["slug"] != "general" else ""}{m["year"]}{"" if m["slug"] == "general" else "，原生最高 " + m["native"]}</p></div>'
        body += '<p class="strip">不要升級到 macOS Tahoe 26。<a href="#%s">看原因</a></p><p class="tools"><a class="see" href="#video">▶ 看教學影片</a><button type="button" onclick="print()">列印整份</button></p>' % ("update")
        for n, (i, t, b) in enumerate(ch, 1):
            prev = f'<a href="#{ch[n-2][0]}" rel="prev">← {ch[n-2][1]}</a>' if n > 1 else "<span></span>"
            nxt = f'<a class="next" href="#{ch[n][0]}" rel="next">下一步：{ch[n][1]} →</a>' if n < len(ch) else '<a class="next" href="../">看其他機型 →</a>'
            body += f'<section id="{i}" data-title="{t}"><p class="step-no">{n} / {len(ch)}</p><h2 tabindex="-1">{t}</h2>{b}<div class="pager">{prev}{nxt}</div></section>'
        d = ROOT / m["slug"]
        d.mkdir(exist_ok=True)
        label = m["name"] if m["slug"] == "general" else f'{m["name"]}（{m["id"]}）'
        (d / "index.html").write_text(page(f"{label} 升級 macOS 教學｜OCLP", f"{label} 用 OpenCore Legacy Patcher 升級 macOS 的中文步驟：選版本、安裝、Root Patch、內部開機、更新與救援。", m, ch, body, "../"), encoding="utf-8")
    cards = "".join(f'<a class="card" href="{m["slug"]}/"><b>{m["name"]}</b><span>{m["id"] if m["slug"] != "general" else "通用流程"}</span><small>{m["year"] + "，原生最高 " + m["native"] if m["slug"] != "general" else "清單上沒有你的 Mac，看這份"}</small></a>' for m in ORDER)
    home = ('<div class="title"><h1>先選你的 Mac</h1><p>舊 Mac 想裝新系統，用 OpenCore Legacy Patcher（OCLP）一步一步做。</p></div>'
            + '<p class="note">不知道是哪一台？左上角蘋果 →「關於這台 Mac」→「系統報告」→「硬體」，看<strong>機型識別碼</strong>，例如 iMac17,1。</p>'
            + f'<div class="cards">{cards}</div>' + '<p><a class="see" href="general/#video">▶ 先看影片，了解整個流程</a></p>'
            + "<h2>開始前先知道</h2><ul><li>這是社群工具，不是 Apple 官方支援。動手前一定要備份。</li><li>每台的設定不通用，不要拿別台的 USB 或步驟來用。</li></ul>" + note(TAHOE, "bad"))
    (ROOT / "index.html").write_text(page("舊 Mac 升級 macOS 教學｜OCLP 中文圖解", "Mac Pro、MacBook、MacBook Air、MacBook Pro、iMac 用 OCLP 升級 macOS 的中文教學，依機型分開，一步一頁。", None, [], home, "./"), encoding="utf-8")


if __name__ == "__main__":
    build()
