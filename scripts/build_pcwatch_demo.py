"""把 PCWatch 看板做成作品集的線上展示版（全部假資料，不連任何伺服器）。

用法：python3 scripts/build_pcwatch_demo.py <PCWatch 專案資料夾>
輸入：<PCWatch>/server/public/index.html、scripts/pcwatch_demo_data.js（假資料）
輸出：apps/demo/pcwatch/index.html
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1])
ver, date = (src / 'server/agent-dist/version.txt').read_text(encoding='utf-8').split()[:2]
s = (src / 'server/public/index.html').read_text(encoding='utf-8')
fake = (ROOT / 'scripts/pcwatch_demo_data.js').read_text(encoding='utf-8').replace('__VER__', ver).replace('__DATE__', date)


def rep(pattern, new, count=1):
    """每個替換點都必須剛好出現 count 次；看板改版後對不上就直接報錯。"""
    global s
    s, n = re.subn(pattern, lambda m: new, s)
    if n != count:
        sys.exit(f'替換點對不上（{n} 次，應為 {count}）：{pattern}')


rep(r'<head>', '<head><meta name="robots" content="noindex">')
rep(r'href="/api/events\.csv"', '''href="#" onclick="toast('展示版不提供下載');return false"''')
rep(r"window\.open\('/remote\.html[^;]*;", "toast('展示版沒有真的電腦可以連線；正式版會在這裡開啟遠端畫面');")
rep(r"'/api/shot\?id=' \+ encodeURIComponent\(cur\) \+ '&t=' \+ at", 'demoShot(cur)')
rep(r"'/api/shot\?id=' \+ encodeURIComponent\(m\.id\) \+ '&t=' \+ m\.shotAt", 'demoShot(m.id)', 2)
rep(r"location\.href = '/api/setup/(?:package|config)[^;]*;", "toast('展示版不提供安裝檔');", 2)
# 展示版先看卡片，訪客可自己切條列；不和其他頁面共用記憶
rep(r"machines\.length > 24 \? 'list' : 'card'", "'card'")
s = s.replace("'pcwView'", "'pcwDemoView'")
i = s.index('<script>')
s = s[:i] + '<script>\n' + fake + '</script>\n' + s[i:]
bar = ('<div id="demoBar" style="position:fixed;left:10px;bottom:10px;z-index:7;background:#1f2937;color:#fff;font:600 13px/1.5 system-ui,sans-serif;'
       'padding:7px 12px;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:calc(100vw - 20px)">🧪 展示版・電腦、學生、畫面全是假的，指令只是模擬 '
       '<button onclick="this.parentNode.remove()" aria-label="關閉" style="all:unset;cursor:pointer;padding:0 6px;margin-left:4px">✕</button></div>')
# 勾選電腦時底部會出現批次按鈕，提示條要讓開
rep(r'</style>', 'body:has(#batch.show) #demoBar{display:none}\n</style>')
rep(r'</body>', bar + '</body>')
(ROOT / 'apps/demo/pcwatch/index.html').write_text(s, encoding='utf-8')
print('完成', ver)
