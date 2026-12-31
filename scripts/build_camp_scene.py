# 產生「IT 醫生露營維修站」場景圖。在專案最外層執行；matt.png、bobi.png 是頭像去背後的圖（scripts/van/）
import base64,re,sys,os
from playwright.sync_api import sync_playwright
H=os.environ.get('HEADS','scripts/van/'); OUT=os.environ.get('OUT','camp.png')
b=lambda f:'data:image/png;base64,'+base64.b64encode(open(f,'rb').read()).decode()
src=open(os.environ.get('VAN','scripts/build_doctor_van.py'),encoding='utf-8').read()
g={}; exec(src[src.index('import base64'):src.index("html=f'")],g); van=g['svg']
defs=van[van.index('<defs>')+6:van.index('</defs>')]
body=van[van.index('</defs>')+7:van.index('<!-- 對話框 -->')]
# 他們下車了：窗口裡換成工具架
i=body.index('<image href');j=body.index('<path d="M76 118h222v16',i)
shelf='<rect x="76" y="118" width="222" height="104" fill="#ffe9bd"/><path d="M76 158h222M76 198h222" stroke="#a9794a" stroke-width="5"/>'+''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="2" fill="{c}"/>' for x,y,w,h,c in((86,134,26,22,'#40557d'),(116,140,18,16,'#e5735c'),(140,130,34,26,'#dfe6ef'),(182,138,14,18,'#f0a63a'),(200,134,14,22,'#5f9c86'),(222,142,40,14,'#8fa0b7'),(268,136,18,20,'#2f74c9'),(88,176,40,20,'#2f74c9'),(134,172,22,24,'#f7faff'),(162,180,30,16,'#40557d'),(200,174,18,22,'#e5735c'),(224,178,30,18,'#f0a63a'),(262,172,22,24,'#8fa0b7')))+'<rect x="76" y="201" width="222" height="21" fill="#d9b98a"/>'
body=body[:i]+shelf+body[j:]
def chair(x,y,c,d,flip=1):  # 露營椅
    return f'''<g transform="translate({x} {y}) scale({flip} 1)"><path d="M12 44L70 112M66 44L8 112" stroke="#2a3447" stroke-width="5"/><path d="M4 -34L14 48M72 50v-22" stroke="#2a3447" stroke-width="5"/>
<path d="M0 -36q22 8 48 2l6 72q-24 8-42 4z" fill="{c}"/><path d="M12 40q22 8 60 2l4 14q-32 10-62 2z" fill="{d}"/><path d="M6 -22q20 6 42 1" stroke="{d}" stroke-width="3" fill="none"/><path d="M24 22h54" stroke="#8b5e3c" stroke-width="7"/><circle cx="70" cy="22" r="8" fill="none" stroke="#2a3447" stroke-width="3"/></g>'''
COAT='fill="url(#coat)" stroke="#2b3a55" stroke-width="2.6"'
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 590" width="960" height="590" stroke-linecap="round" stroke-linejoin="round" fill="none">
<defs>{defs}
<linearGradient id="coat" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d5dfec"/></linearGradient>
<linearGradient id="wood" x2="0" y2="1"><stop offset="0" stop-color="#e3b885"/><stop offset="1" stop-color="#b98652"/></linearGradient>
<linearGradient id="metal" x2="1" y2="1"><stop offset="0" stop-color="#f4f6f9"/><stop offset=".5" stop-color="#c5cdd8"/><stop offset="1" stop-color="#97a3b3"/></linearGradient>
<linearGradient id="grass" x2="0" y2="1"><stop offset="0" stop-color="#b5d8b9"/><stop offset="1" stop-color="#93c39d"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
<pattern id="st" width="60" height="10" patternUnits="userSpaceOnUse"><path d="M0 0h30v10H0z" fill="#1b4fa6"/><path d="M30 0h30v10H30z" fill="#fdfefe"/></pattern>
</defs>
<ellipse cx="480" cy="494" rx="470" ry="92" fill="url(#grass)"/>
<!-- 樹 -->
<g><path d="M66 420V300" stroke="#7a5a40" stroke-width="12"/><path d="M66 176l44 78H88l36 62H8l36-62H22z" fill="#5f9c86"/><path d="M66 176l44 78H88l36 62H66z" fill="#4c8570"/></g>
<!-- 車 -->
<g transform="translate(400 104) scale(.94)">{body}</g>
<!-- 車邊帳 -->
<path d="M74 172L456 160 446 118 128 128z" fill="url(#st)" stroke="#16397c" stroke-width="2"/><path d="M128 128L446 118l3 12L118 141z" fill="#0c2766" opacity=".18"/>
<path d="M74 172L456 160v14q-19 12-38 1-19 13-38 2-19 13-38 1-19 13-38 2-19 13-38 1-19 13-38 2-19 13-39 1-19 13-38 2-19 13-38 1-19 12-39-2z" fill="#f7fafd" stroke="#16397c" stroke-width="2"/>
<path d="M86 184V452M434 182v232" stroke="#5b6b82" stroke-width="5"/><path d="M86 200L30 470" stroke="#8fa0b7" stroke-width="2"/>
<path d="M88 202q86 40 172 8t172-12" stroke="#40557d" stroke-width="2"/>{''.join(f'<circle cx="{x}" cy="{y}" r="17" fill="url(#glow)"/><circle cx="{x}" cy="{y}" r="6" fill="#ffdf7e" stroke="#e39a2d" stroke-width="1.5"/>' for x,y in((122,220),(170,230),(222,226),(274,214),(326,204),(384,204)))}
<!-- Matt：身體 -->
<g transform="translate(26 0)"><path d="M122 398q0-62 34-74 34-10 68 2 32 12 34 72z" {COAT}/><path d="M170 324l20 34 22-34z" fill="#1d3f7d"/><path d="M168 322l-8 24 28 40M214 322l8 24-30 40" stroke="#2b3a55" stroke-width="2.4"/><path d="M160 326q-8 34 8 48M220 326q8 26-2 42" stroke="#23272f" stroke-width="4"/><circle cx="218" cy="372" r="6" fill="url(#metal)" stroke="#23272f" stroke-width="2"/>
<path d="M176 312h30v18q-15 12-30 0z" fill="#f3b98c"/>
<image href="{b(H+'matt.png')}" x="122" y="198" width="134" height="134"/><path d="M160 330q26 14 60 0l2 8q-32 14-64 0z" {COAT}/>
</g>
<!-- 波比：身體 -->
<image href="{b(H+'bobi.png')}" x="286" y="214" width="144" height="144"/><path d="M302 400l0-46h114l4 46z" fill="url(#coat)"/><path d="M302 354q-6 20-4 46M416 354q8 20 6 46" stroke="#2b3a55" stroke-width="2.6"/>
<!-- 工作桌 -->
<path d="M112 412l-14 92M430 412l14 92M150 412l-6 78M396 412l6 78" stroke="#4a5568" stroke-width="7"/><path d="M112 462h320" stroke="#7b8798" stroke-width="4"/>
<path d="M92 392h360l12 18H80z" fill="url(#wood)" stroke="#7a5432" stroke-width="2.5"/><path d="M80 410h384v9H80z" fill="#96683d" stroke="#7a5432" stroke-width="2"/>
<!-- 打開的 PC 主機 -->
<g transform="translate(94 308) scale(.84)"><path d="M0 0h74l12-9H14z" fill="#59657a"/><path d="M74 0l12-9v100l-12 9z" fill="#2a3240"/><rect width="74" height="100" rx="3" fill="#39445a" stroke="#1a2130" stroke-width="2.5"/><rect x="6" y="6" width="62" height="88" fill="#10212b"/><rect x="10" y="10" width="42" height="56" fill="#1f6b55"/><circle cx="29" cy="28" r="13" fill="#0e1622" stroke="#6fd0ff" stroke-width="2.5"/><path d="M29 18v20M19 28h20M22 21l14 14M36 21L22 35" stroke="#9fb3c8" stroke-width="2"/><path d="M46 14v26M50 14v26" stroke="#ffcf5b" stroke-width="2.5"/><rect x="10" y="50" width="48" height="12" rx="2" fill="#c7485a"/><circle cx="22" cy="56" r="4" fill="#23272f"/><circle cx="42" cy="56" r="4" fill="#23272f"/><rect x="10" y="72" width="34" height="18" rx="2" fill="#8d99ab"/><path d="M52 44q14 10 4 26t-10 14" stroke="#f0a63a" stroke-width="3"/><path d="M56 40q14 14 6 32" stroke="#e5735c" stroke-width="2.5"/></g>
<!-- Matt 的手和螺絲起子 -->
<g transform="translate(26 0)"><path d="M242 352q22 34-10 42-26 4-44-6" {COAT}/><circle cx="188" cy="384" r="10" fill="#f6c49a" stroke="#7a4a2c" stroke-width="2"/>
<path d="M136 350q-2 26 10 30l22-10-2-24" {COAT}/><circle cx="160" cy="366" r="10.5" fill="#f6c49a" stroke="#7a4a2c" stroke-width="2"/><path d="M166 362l14-9" stroke="#e5735c" stroke-width="10"/><path d="M154 369l-24 14" stroke="#aeb8c6" stroke-width="4"/>
</g>
<!-- MacBook 和波比的手 -->
<g><path d="M306 386h104l8 10H298z" fill="url(#metal)" stroke="#6b7584" stroke-width="2"/><path d="M314 386l-7-50q0-5 5-5h92q5 0 5 5l-7 50z" fill="url(#metal)" stroke="#6b7584" stroke-width="2.4"/><g transform="rotate(-24 358 358)"><rect x="340" y="352" width="36" height="13" rx="6.5" fill="#f3c69b" stroke="#c58e5c" stroke-width="1.5"/><rect x="352" y="353" width="12" height="11" fill="#fbe3c8"/></g></g>
<ellipse cx="304" cy="378" rx="17" ry="13" fill="#fff" stroke="#8b7a70" stroke-width="2.4"/><path d="M297 386v-6M304 388v-7M311 386v-6" stroke="#8b7a70" stroke-width="2"/>
<path d="M418 352l-8 22" stroke="#aeb8c6" stroke-width="4"/><path d="M424 334l-6 18" stroke="#2f74c9" stroke-width="10"/><ellipse cx="418" cy="352" rx="16" ry="13" fill="#fff" stroke="#8b7a70" stroke-width="2.4"/><path d="M409 347q5 5 0 10" stroke="#8b7a70" stroke-width="2"/>
<g><ellipse cx="258" cy="398" rx="20" ry="6" fill="#40557d"/><ellipse cx="258" cy="396" rx="17" ry="4.5" fill="#22304a"/><circle cx="250" cy="396" r="2.4" fill="#dfe6ef"/><circle cx="259" cy="397" r="2.4" fill="#dfe6ef"/><circle cx="267" cy="395" r="2.4" fill="#dfe6ef"/></g>
<!-- 排隊等修的設備 -->
<g transform="translate(20 470)"><path d="M10 14l8-24h62l8 24z" fill="#fff" stroke="#6b7584" stroke-width="2"/><path d="M0 14h98q6 0 6 6v32H-6V20q0-6 6-6z" fill="url(#metal)" stroke="#59657a" stroke-width="2.4"/><path d="M12 38h74v8H12z" fill="#2a3240"/><path d="M18 42h62l6 24H12z" fill="#fff" stroke="#9dabc0" stroke-width="2"/><path d="M24 50h40M23 57h32" stroke="#9dabc0" stroke-width="2.5"/><circle cx="88" cy="25" r="4" fill="#e0455e"/></g>
<g transform="translate(146 478)"><path d="M46 66h30M61 52v14" stroke="#39445a" stroke-width="7"/><rect width="122" height="56" rx="5" fill="#2a3240"/><rect x="5" y="5" width="112" height="46" rx="2" fill="#1f6fd1"/><text x="16" y="31" font-size="24" font-weight="700" fill="#fff">:(</text><path d="M46 20h58M46 29h44M46 38h30" stroke="#a9cdf7" stroke-width="3.5"/></g>
<g transform="translate(290 494) rotate(-5)"><rect width="74" height="32" rx="6" fill="#59657a"/><rect x="5" y="-7" width="10" height="9" fill="#59657a"/><path d="M12 -8V-26M60 0V-26" stroke="#2a3240" stroke-width="4"/><circle cx="16" cy="18" r="3" fill="#7fe08b"/><circle cx="28" cy="18" r="3" fill="#7fe08b"/><circle cx="40" cy="18" r="3" fill="#ffcf5b"/></g>
<g transform="translate(268 446) rotate(7)"><rect width="56" height="24" rx="4" fill="#fff6dc" stroke="#c99b4a" stroke-width="2"/><text x="28" y="17.5" text-anchor="middle" font-size="15" font-weight="800" fill="#a1352f">待修</text></g>
<!-- 客人椅子和手沖咖啡 -->
<g transform="translate(0 14)">{chair(470,448,'#e5735c','#bf5743')}{chair(856,448,'#2f74c9','#1b4fa6',-1)}
<g><path d="M588 482l-16 76M738 482l16 76M612 482l22 70M714 482l-22 70" stroke="#4a5568" stroke-width="6"/><path d="M574 466h178l8 12H566z" fill="url(#wood)" stroke="#7a5432" stroke-width="2.4"/><path d="M566 478h194v7H566z" fill="#96683d" stroke="#7a5432" stroke-width="1.8"/></g>
<!-- 手沖壺 -->
<g><path d="M592 468l5-42h34l5 42z" fill="url(#metal)" stroke="#59657a" stroke-width="2.4"/><path d="M599 426q15-14 30 0z" fill="#59657a"/><circle cx="614" cy="416" r="4" fill="#2a3240"/><path d="M596 434q-24 0-20 28 2 6 18 2" stroke="#2a3240" stroke-width="5"/><path d="M634 458q18-4 16-28t14-22" stroke="#aeb8c6" stroke-width="6"/></g>
<!-- 濾杯和咖啡壺 -->
<g><path d="M650 404h50l-17 28h-16z" fill="#fffdf7" stroke="#59657a" stroke-width="2.4"/><path d="M656 408h38l-4 7h-30z" fill="#6b4226"/><path d="M646 433h58" stroke="#59657a" stroke-width="4"/><path d="M660 436h30l12 24q0 8-8 8h-38q-8 0-8-8z" fill="#e9f3fa" stroke="#59657a" stroke-width="2.4" fill-opacity=".85"/><path d="M653 450h44l5 11q0 6-7 6h-40q-7 0-7-6z" fill="#6b3f22"/><path d="M675 434v15" stroke="#6b3f22" stroke-width="2.5"/><path d="M700 442q14 2 8 18" stroke="#59657a" stroke-width="4"/><path d="M667 397q-6-6 0-12t0-10M684 397q-6-6 0-12t0-10" stroke="#fff" stroke-width="4" opacity=".95"/></g>
<g><path d="M722 450h22l-3 17h-16z" fill="#fff" stroke="#0c2766" stroke-width="2.4"/><path d="M743 453q9 0 6 9h-7" stroke="#0c2766" stroke-width="2.4"/><path d="M724 453h18" stroke="#6b3f22" stroke-width="3"/></g>
</g>
<!-- 對話框 -->
<g filter="url(#drop)"><path d="M622 14h314q18 0 18 18v44q0 18-18 18H646l-26 18 4-20q-20-4-20-20V32q0-18 18-18z" fill="#fff"/></g>
<text x="779" y="66" text-anchor="middle" font-size="35" font-weight="800" fill="#0c2766">歡迎大家來坐 ^^</text>
</svg>'''
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_page(viewport={'width':960,'height':590},device_scale_factor=2)
    pg.set_content(f'<body style="margin:0;background:transparent;font-family:Inter,\'Noto Sans TC\',\'Noto Sans CJK TC\',sans-serif">{svg}'); pg.wait_for_timeout(500); pg.screenshot(path=OUT,omit_background=True); br.close()
