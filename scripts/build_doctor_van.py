# 產生「IT 醫生巡迴車」圖。需要 pip install playwright 和 Chromium、Noto Sans TC 字型
import base64,math
from playwright.sync_api import sync_playwright
I='apps/icons/'  # 在專案最外層執行，會產生 van.png，裁掉空白後存成 apps/icons/doctor-van.webp
b=lambda n:'data:image/jpeg;base64,'+base64.b64encode(open(I+n,'rb').read()).decode()
def wheel(x,y):
    sp=''.join(f'<path d="M{x+6*math.cos(a-.25):.1f} {y+6*math.sin(a-.25):.1f}L{x+20*math.cos(a-.16):.1f} {y+20*math.sin(a-.16):.1f}L{x+20*math.cos(a+.16):.1f} {y+20*math.sin(a+.16):.1f}L{x+6*math.cos(a+.25):.1f} {y+6*math.sin(a+.25):.1f}z" fill="url(#rim)"/>' for a in [i*math.pi/3+.3 for i in range(6)])
    return f'<circle cx="{x}" cy="{y}" r="35" fill="url(#tire)"/><circle cx="{x}" cy="{y}" r="33" fill="none" stroke="#4a4f59" stroke-width="1"/><circle cx="{x}" cy="{y}" r="23" fill="#14181f"/><circle cx="{x}" cy="{y}" r="22" fill="none" stroke="url(#rim)" stroke-width="3.5"/>{sp}<circle cx="{x}" cy="{y}" r="6.5" fill="url(#rim)" stroke="#6b7584" stroke-width=".8"/>'
BODY="M36 126q0-42 40-42H366q36 0 58 30l42 58 46 15q25 9 27 38v53q0 15-15 15H50q-14 0-14-14z"
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 580 400" width="580" height="400">
<defs>
<linearGradient id="body" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#fafcff"/><stop offset=".62" stop-color="#e3eaf4"/><stop offset=".68" stop-color="#f7faff"/><stop offset="1" stop-color="#c3cfdf"/></linearGradient>
<linearGradient id="navy" x2="0" y2="1"><stop offset="0" stop-color="#2f6fd0"/><stop offset=".3" stop-color="#1b4fa6"/><stop offset="1" stop-color="#0c2766"/></linearGradient>
<linearGradient id="glass" x1="0" x2="1" y2="1"><stop offset="0" stop-color="#8db4d6"/><stop offset=".4" stop-color="#3f5f82"/><stop offset="1" stop-color="#16263d"/></linearGradient>
<linearGradient id="flap" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfd9e7"/></linearGradient>
<linearGradient id="rim" x1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfcfe"/><stop offset=".5" stop-color="#b4bfcd"/><stop offset="1" stop-color="#7d899a"/></linearGradient>
<radialGradient id="tire"><stop offset=".6" stop-color="#14171c"/><stop offset=".85" stop-color="#2d3138"/><stop offset="1" stop-color="#0f1115"/></radialGradient>
<radialGradient id="lamp" cx=".6" cy=".4"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#e8f1fb"/><stop offset="1" stop-color="#8fa5bf"/></radialGradient>
<filter id="blur" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="soft"><feGaussianBlur stdDeviation="2.5"/></filter>
<filter id="drop" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#0c2766" flood-opacity=".28"/></filter>
<clipPath id="b"><path d="{BODY}"/></clipPath><clipPath id="hatch"><rect x="76" y="118" width="222" height="104" rx="5"/></clipPath>
</defs>
<ellipse cx="290" cy="338" rx="258" ry="13" fill="#0a1a3a" opacity=".42" filter="url(#blur)"/>
<!-- 車頂設備 -->
<rect x="96" y="70" width="92" height="16" rx="6" fill="url(#flap)" stroke="#a9b7ca"/><path d="M106 75h72M106 80h72" stroke="#a9b7ca" stroke-width="1.5"/>
<path d="M330 84V60" stroke="#6b7a90" stroke-width="3"/><path d="M314 58a18 12 0 0 1 32-8l-8 16a22 14 0 0 1-24-8z" fill="url(#flap)" stroke="#8fa0b7"/>
<path d="{BODY}" fill="url(#body)" stroke="#8495ad" stroke-width="1.5"/>
<g clip-path="url(#b)">
 <path d="M30 248C160 256 300 254 400 242S520 222 545 222v94H30z" fill="url(#navy)"/>
 <path d="M30 245C160 253 300 251 400 239S520 219 545 219" fill="none" stroke="#f0a63a" stroke-width="4"/>
 <path d="M44 96Q60 90 90 90H366q30 0 50 26" fill="none" stroke="#fff" stroke-width="5" opacity=".9" filter="url(#soft)"/>
 <path d="M36 288H545" stroke="#fff" stroke-width="3" opacity=".18"/><path d="M36 294h510v20H36z" fill="#1c2430"/>
</g>
<!-- 車門線、把手 -->
<path d="M372 116v174M372 226h98q6 30-6 64" fill="none" stroke="#8fa0b7" stroke-width="1.5"/><path d="M312 100v190" stroke="#b4c1d3" stroke-width="1.2"/>
<rect x="380" y="232" width="24" height="6" rx="3" fill="#3a475b"/><rect x="380" y="231" width="24" height="3" rx="1.5" fill="#dfe6ef"/>
<!-- 前窗 -->
<path d="M382 124q0-9 9-9h14q10 0 17 9l39 53q6 9-4 9H391q-9 0-9-9z" fill="url(#glass)" stroke="#202c3e" stroke-width="3"/>
<path d="M392 120h12l-12 58h-6v-46zM412 124l8 10-9 46h-9z" fill="#fff" opacity=".28"/>
<path d="M432 118l42 56" stroke="#202c3e" stroke-width="4"/>
<path d="M452 184q-2-20 8-20h7q8 0 8 9v13q0 6-6 6h-11q-6 0-6-8z" fill="#26303f"/><path d="M456 170h8" stroke="#8294ac" stroke-width="2"/>
<!-- 服務窗口：Matt 和波比 -->
<rect x="70" y="112" width="234" height="116" rx="8" fill="#5d6b80"/><rect x="73" y="115" width="228" height="110" rx="6" fill="#e9eff7"/>
<g clip-path="url(#hatch)"><rect x="76" y="118" width="222" height="104" fill="#2f86d8"/>
<image href="{b('doctor-matt.jpg')}" x="74" y="114" width="113" height="113"/><image href="{b('doctor-bobi.jpg')}" x="186" y="114" width="113" height="113"/>
<path d="M76 118h222v16q-110 8-222 0z" fill="#0a1a3a" opacity=".22" filter="url(#soft)"/></g>
<path d="M187 118v104" stroke="#e9eff7" stroke-width="3"/>
<!-- 掀起的遮陽板 -->
<path d="M72 114L54 82q-2-5 4-5H316q6 0 4 5l-18 32z" fill="#0a1a3a" opacity=".14" transform="translate(0 7)" filter="url(#soft)"/>
<path d="M70 113L52 80q-2-6 5-6H317q7 0 5 6l-18 33z" fill="url(#navy)"/><path d="M52 80q-2-6 5-6H317q7 0 5 6z" fill="#5a93e6"/>
<text x="187" y="103" text-anchor="middle" font-size="17" letter-spacing="3" fill="#fff" font-weight="700">電腦門診</text>
<path d="M76 114l6 20M298 114l-6 20" stroke="#8fa0b7" stroke-width="3"/>
<!-- 檯面 -->
<path d="M60 224h254l6 9H54z" fill="#f6f8fb"/><path d="M54 233h266v5H54z" fill="#9dabc0"/>
<!-- 車身字 -->

<!-- 燈、保險桿 -->
<path d="M500 206q26 6 32 32l-20 2q-14-10-12-34z" fill="url(#lamp)" stroke="#5d6b80" stroke-width="1.5"/><path d="M508 214q12 6 16 20" fill="none" stroke="#fff" stroke-width="3"/>
<path d="M520 262h20v18q0 8-9 8h-20z" fill="#222b38"/><rect x="36" y="238" width="9" height="34" rx="3" fill="#d6324a"/><rect x="38" y="241" width="3" height="28" rx="1.5" fill="#ff9aa8"/>
<g clip-path="url(#b)"><path d="M76 302a45 45 0 0 1 90 0zM408 302a45 45 0 0 1 90 0z" fill="#0e131b"/></g>
{wheel(121,302)}{wheel(453,302)}
<text x="287" y="283" text-anchor="middle" font-size="32" font-weight="900" fill="#fff" letter-spacing="1.5">IT 醫生巡迴車</text>
<!-- 對話框 -->
<g filter="url(#drop)"><path d="M394 10h160q16 0 16 16v32q0 16-16 16H408l-26 20 6-24q-10-4-10-14V26q0-16 16-16z" fill="#fff"/></g>
<text x="474" y="51" text-anchor="middle" font-size="25" font-weight="800" fill="#0c2766">歡迎大家來 ^^</text>
</svg>'''
html=f'<body style="margin:0;background:transparent;font-family:Inter,\'Noto Sans TC\',\'Noto Sans CJK TC\',sans-serif">{svg}'
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_page(viewport={'width':580,'height':352},device_scale_factor=2); pg.set_content(html); pg.wait_for_timeout(400)
    pg.screenshot(path='van.png',omit_background=True); br.close()
